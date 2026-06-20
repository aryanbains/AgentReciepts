import { AgentReceipts, HttpTransport, generateKeyPair } from "@agent-receipts/sdk";
import { afterEach, describe, expect, it } from "vitest";
import { buildServer } from "./app.js";

describe("HTTP SDK integration", () => {
  let close: (() => Promise<void>) | undefined;

  afterEach(async () => {
    await close?.();
    close = undefined;
  });

  it("logs concurrent actions in strict order through the real HTTP transport", async () => {
    const server = await buildServer({ apiKey: "integration-key" });
    const address = await server.app.listen({ host: "127.0.0.1", port: 0 });
    close = () => server.app.close();
    const keys = generateKeyPair();
    const sdk = new AgentReceipts({
      agentId: "http-agent",
      agentName: "HTTP Agent",
      privateKey: keys.privateKey,
      transport: new HttpTransport(address, "integration-key"),
    });

    const receipts = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        sdk.log({
          action: index % 2 ? "API_CALL" : "DB_READ",
          resource: index % 2 ? "inventory.api" : "orders.table",
          input: { index },
          output: { ok: true },
          sessionId: "concurrency-session",
        }),
      ),
    );

    expect(receipts.map((receipt) => receipt.chainIndex)).toEqual(
      Array.from({ length: 20 }, (_, index) => index),
    );
    expect(await sdk.verifyChain()).toMatchObject({ valid: true, count: 20 });
    expect(await sdk.localReceipts()).toHaveLength(20);
  });
});
