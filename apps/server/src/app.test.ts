import {
  AgentReceipts,
  HttpTransport,
  generateKeyPair,
  signReceipt,
  type UnsignedReceipt,
} from "@agent-receipts/sdk";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildServer } from "./app.js";
import { MemoryReceiptStore } from "./store.js";

describe("AgentReceipts server", () => {
  let store: MemoryReceiptStore;
  let server: Awaited<ReturnType<typeof buildServer>>;

  beforeEach(async () => {
    store = new MemoryReceiptStore();
    server = await buildServer({ store, apiKey: "test-key", enableChaos: true });
  });

  afterEach(async () => {
    await server.app.close();
  });

  async function register(agentId = "agent-1") {
    const keys = generateKeyPair();
    const response = await server.app.inject({
      method: "POST",
      url: "/v1/agents",
      headers: { authorization: "Bearer test-key" },
      payload: { agentId, agentName: "Test Agent", publicKey: keys.publicKey },
    });
    expect(response.statusCode).toBe(201);
    return keys;
  }

  async function receipt(
    keys: ReturnType<typeof generateKeyPair>,
    overrides: Partial<UnsignedReceipt> = {},
  ) {
    return signReceipt(
      {
        version: "1.0",
        id: crypto.randomUUID(),
        chainIndex: 0,
        agentId: "agent-1",
        agentName: "Test Agent",
        action: "DB_READ",
        resource: "orders.table",
        inputHash: "sha256:" + "1".repeat(64),
        outputHash: "sha256:" + "2".repeat(64),
        riskLevel: "LOW",
        timestamp: new Date().toISOString(),
        prevHash: "sha256:" + "0".repeat(64),
        sessionId: "session-1",
        metadata: {
          durationMs: 10,
          humanApproved: false,
          policyVersion: "risk-v1",
        },
        ...overrides,
      },
      keys.privateKey,
    );
  }

  it("requires authentication", async () => {
    const response = await server.app.inject({ method: "GET", url: "/v1/chain/head" });
    expect(response.statusCode).toBe(401);
  });

  it("ingests and verifies a valid chain", async () => {
    const keys = await register();
    const first = await receipt(keys);
    const ingest = await server.app.inject({
      method: "POST",
      url: "/v1/receipts",
      headers: { authorization: "Bearer test-key" },
      payload: first,
    });
    expect(ingest.statusCode).toBe(201);
    const verification = await server.app.inject({
      method: "POST",
      url: "/v1/chain/verify",
      headers: { authorization: "Bearer test-key" },
    });
    expect(verification.json()).toMatchObject({ valid: true, count: 1, headHash: first.hash });
  });

  it("rejects invalid signatures and broken links", async () => {
    const keys = await register();
    const wrong = generateKeyPair();
    const invalid = await receipt(wrong);
    expect(
      (
        await server.app.inject({
          method: "POST",
          url: "/v1/receipts",
          headers: { authorization: "Bearer test-key" },
          payload: invalid,
        })
      ).json(),
    ).toMatchObject({ error: "INVALID_SIGNATURE" });

    const broken = await receipt(keys, { prevHash: "sha256:" + "f".repeat(64) });
    expect(
      (
        await server.app.inject({
          method: "POST",
          url: "/v1/receipts",
          headers: { authorization: "Bearer test-key" },
          payload: broken,
        })
      ).json(),
    ).toMatchObject({ error: "HASH_CHAIN_BROKEN" });
  });

  it("rejects a client-supplied risk level that disagrees with risk-v1", async () => {
    const keys = await register();
    const misclassified = await receipt(keys, {
      resource: "billing.refund",
      riskLevel: "LOW",
    });
    const response = await server.app.inject({
      method: "POST",
      url: "/v1/receipts",
      headers: { authorization: "Bearer test-key" },
      payload: misclassified,
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      error: "RISK_MISMATCH",
      expectedRiskLevel: "CRITICAL",
    });
  });

  it("detects exact tampering and blocks compromised audit exports", async () => {
    const keys = await register();
    const first = await receipt(keys);
    await server.app.inject({
      method: "POST",
      url: "/v1/receipts",
      headers: { authorization: "Bearer test-key" },
      payload: first,
    });
    await store.unsafeMutateReceipt(0, { resource: "users_pii.table" });
    const verification = await server.app.inject({
      method: "POST",
      url: "/v1/chain/verify",
      headers: { authorization: "Bearer test-key" },
    });
    expect(verification.json()).toMatchObject({
      valid: false,
      brokenAt: { receiptId: first.id, chainIndex: 0, reason: "INVALID_HASH" },
    });
    const audit = await server.app.inject({
      method: "GET",
      url: "/v1/audit/export?format=json",
      headers: { authorization: "Bearer test-key" },
    });
    expect(audit.statusCode).toBe(409);
  });

  it("serializes concurrent ingestion so only one fork wins", async () => {
    const keys = await register();
    const [first, fork] = await Promise.all([receipt(keys), receipt(keys)]);
    const results = await Promise.all(
      [first, fork].map((payload) =>
        server.app.inject({
          method: "POST",
          url: "/v1/receipts",
          headers: { authorization: "Bearer test-key" },
          payload,
        }),
      ),
    );
    expect(results.map((result) => result.statusCode).sort()).toEqual([201, 409]);
    expect((await store.listReceipts()).length).toBe(1);
  });

  it("fires threshold alerts and exports matching JSON/CSV sets", async () => {
    const keys = await register();
    await server.app.inject({
      method: "PUT",
      url: "/v1/thresholds/pii",
      headers: { authorization: "Bearer test-key" },
      payload: { resourcePattern: "pii", threshold: 1, windowMs: 60_000 },
    });
    const first = await receipt(keys, { resource: "users_pii.table", riskLevel: "HIGH" });
    await server.app.inject({
      method: "POST",
      url: "/v1/receipts",
      headers: { authorization: "Bearer test-key" },
      payload: first,
    });
    const alerts = await server.app.inject({
      method: "GET",
      url: "/v1/alerts",
      headers: { authorization: "Bearer test-key" },
    });
    expect(alerts.json().alerts).toHaveLength(1);

    const json = await server.app.inject({
      method: "GET",
      url: "/v1/audit/export?format=json",
      headers: { authorization: "Bearer test-key" },
    });
    const csv = await server.app.inject({
      method: "GET",
      url: "/v1/audit/export?format=csv",
      headers: { authorization: "Bearer test-key" },
    });
    expect(json.json().receipts).toHaveLength(1);
    expect(csv.body.split("\n")).toHaveLength(2);
    expect(csv.body).toContain(first.id);
  });

  it("alerts at or above a threshold without re-firing during cooldown", async () => {
    const keys = await register();
    await server.app.inject({
      method: "PUT",
      url: "/v1/thresholds/pii-burst",
      headers: { authorization: "Bearer test-key" },
      payload: {
        resourcePattern: "pii",
        threshold: 2,
        windowMs: 60_000,
        cooldownMs: 60_000,
      },
    });

    let previousHash = "sha256:" + "0".repeat(64);
    for (let index = 0; index < 3; index += 1) {
      const item = await receipt(keys, {
        id: crypto.randomUUID(),
        chainIndex: index,
        prevHash: previousHash,
        resource: "users_pii.table",
        riskLevel: "HIGH",
      });
      previousHash = item.hash;
      const response = await server.app.inject({
        method: "POST",
        url: "/v1/receipts",
        headers: { authorization: "Bearer test-key" },
        payload: item,
      });
      expect(response.statusCode).toBe(201);
    }

    const alerts = await store.listAlerts();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      type: "THRESHOLD",
      observed: 2,
      threshold: 2,
    });
  });

  it("verifies the full chain before exporting a filtered segment", async () => {
    const keys = await register();
    const first = await receipt(keys);
    const second = await receipt(keys, {
      id: crypto.randomUUID(),
      chainIndex: 1,
      prevHash: first.hash,
      resource: "users_pii.table",
      riskLevel: "HIGH",
    });
    for (const payload of [first, second]) {
      const response = await server.app.inject({
        method: "POST",
        url: "/v1/receipts",
        headers: { authorization: "Bearer test-key" },
        payload,
      });
      expect(response.statusCode).toBe(201);
    }
    const audit = await server.app.inject({
      method: "GET",
      url: "/v1/audit/export?format=json&riskLevel=HIGH",
      headers: { authorization: "Bearer test-key" },
    });
    expect(audit.statusCode).toBe(200);
    expect(audit.json()).toMatchObject({
      verification: { valid: true, count: 2 },
      segment: { startIndex: 1, endIndex: 1, anchorPrevHash: first.hash },
      receipts: [{ id: second.id }],
    });
  });
});
