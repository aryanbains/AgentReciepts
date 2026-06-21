import { generateKeyPair, signReceipt } from "@agent-receipts/sdk";
import { io as connect, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { buildServer } from "./app.js";
import { MemoryReceiptStore } from "./store.js";

describe("realtime delivery and continuous verification", () => {
  const sockets: Socket[] = [];
  let close: (() => Promise<void>) | undefined;

  afterEach(async () => {
    sockets.forEach((socket) => socket.disconnect());
    sockets.length = 0;
    await close?.();
    close = undefined;
  });

  it("delivers an accepted receipt to multiple clients and emits an exact tamper alert", async () => {
    const store = new MemoryReceiptStore();
    const server = await buildServer({
      store,
      apiKey: "live-key",
      verificationIntervalMs: 30,
    });
    const address = await server.app.listen({ host: "127.0.0.1", port: 0 });
    close = () => server.app.close();

    const firstClient = connect(address, {
      transports: ["websocket"],
      auth: { token: "live-key" },
    });
    const secondClient = connect(address, {
      transports: ["websocket"],
      auth: { token: "live-key" },
    });
    sockets.push(firstClient, secondClient);
    await Promise.all([once(firstClient, "connect"), once(secondClient, "connect")]);

    const keys = generateKeyPair();
    await fetch(`${address}/v1/agents`, {
      method: "POST",
      headers: {
        authorization: "Bearer live-key",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        agentId: "live-agent",
        agentName: "Live Agent",
        publicKey: keys.publicKey,
      }),
    });
    const receipt = await signReceipt(
      {
        version: "1.0",
        id: crypto.randomUUID(),
        chainIndex: 0,
        agentId: "live-agent",
        agentName: "Live Agent",
        action: "DB_READ",
        resource: "orders.table",
        inputHash: "sha256:" + "1".repeat(64),
        outputHash: "sha256:" + "2".repeat(64),
        riskLevel: "LOW",
        timestamp: new Date().toISOString(),
        prevHash: "sha256:" + "0".repeat(64),
        sessionId: "live-session",
        metadata: {
          durationMs: 1,
          humanApproved: false,
          policyVersion: "risk-v1",
        },
      },
      keys.privateKey,
    );

    const delivered = Promise.all([
      once(firstClient, "receipt:new"),
      once(secondClient, "receipt:new"),
    ]);
    const started = performance.now();
    const response = await fetch(`${address}/v1/receipts`, {
      method: "POST",
      headers: {
        authorization: "Bearer live-key",
        "content-type": "application/json",
      },
      body: JSON.stringify(receipt),
    });
    expect(response.status).toBe(201);
    const events = await delivered;
    expect(performance.now() - started).toBeLessThan(500);
    expect(events.map((event) => event.receipt.id)).toEqual([receipt.id, receipt.id]);

    const tamper = once(firstClient, "alert:tamper");
    await store.unsafeMutateReceipt(0, { resource: "tampered.resource" });
    const alert = await tamper;
    expect(alert).toMatchObject({
      receiptId: receipt.id,
      chainIndex: 0,
      reason: "INVALID_HASH",
    });
  }, 10_000);

  it("rejects unauthenticated realtime clients when API auth is enabled", async () => {
    const server = await buildServer({ apiKey: "live-key" });
    const address = await server.app.listen({ host: "127.0.0.1", port: 0 });
    close = () => server.app.close();
    const socket = connect(address, {
      transports: ["websocket"],
      reconnection: false,
    });
    sockets.push(socket);
    const error = await once(socket, "connect_error");
    expect(error.message).toBe("UNAUTHORIZED");
  });
});

function once(socket: Socket, event: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 4_000);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}
