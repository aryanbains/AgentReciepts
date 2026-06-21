import { describe, expect, it } from "vitest";
import {
  GENESIS_HASH,
  canonicalize,
  generateKeyPair,
  hashReceipt,
  hashValue,
  signReceipt,
  verifyChain,
  verifyReceipt,
} from "./index.js";
import type { UnsignedReceipt } from "./types.js";
import golden from "../../../spec/golden-receipt.json";

function fixture(overrides: Partial<UnsignedReceipt> = {}): UnsignedReceipt {
  return {
    version: "1.0",
    id: "018f0f4e-7b5f-7b56-8c79-4fefdeadc001",
    chainIndex: 0,
    agentId: "support-agent",
    agentName: "Support Agent",
    action: "DB_READ",
    resource: "orders.table",
    inputHash: "sha256:" + "1".repeat(64),
    outputHash: "sha256:" + "2".repeat(64),
    riskLevel: "LOW",
    timestamp: "2026-06-21T00:00:00.000Z",
    prevHash: GENESIS_HASH,
    sessionId: "ticket-001",
    metadata: {
      durationMs: 12,
      confidence: 0.95,
      humanApproved: false,
      policyVersion: "risk-v1",
    },
    ...overrides,
  };
}

describe("canonical JSON and crypto", () => {
  it("sorts object keys recursively", () => {
    expect(canonicalize({ z: 1, a: { y: true, b: null } })).toBe(
      '{"a":{"b":null,"y":true},"z":1}',
    );
  });

  it("preserves explicit null while omitting undefined object fields", () => {
    expect(canonicalize({ absent: undefined, present: null })).toBe(
      '{"present":null}',
    );
  });

  it("matches the SHA-256 known answer for a canonical empty string", async () => {
    expect(await hashValue("")).toBe(
      "sha256:12ae32cb1ec02d01eda3581b127c1fee3b0dc53572ed6baf239721a03d82e126",
    );
  });

  it("signs and verifies, rejecting mutation and wrong keys", async () => {
    const first = generateKeyPair();
    const second = generateKeyPair();
    const receipt = await signReceipt(fixture(), first.privateKey);
    expect((await verifyReceipt(receipt, first.publicKey)).valid).toBe(true);
    expect((await verifyReceipt({ ...receipt, resource: "changed" }, first.publicKey)).reason).toBe(
      "INVALID_HASH",
    );
    expect((await verifyReceipt(receipt, second.publicKey)).reason).toBe("INVALID_SIGNATURE");
    expect(
      (await verifyReceipt({ ...receipt, signature: receipt.signature.toUpperCase() }, first.publicKey))
        .reason,
    ).toBe("INVALID_SIGNATURE");
  });
});

describe("chain verification", () => {
  it("accepts a valid chain and pinpoints tampering", async () => {
    const keys = generateKeyPair();
    const first = await signReceipt(fixture(), keys.privateKey);
    const second = await signReceipt(
      fixture({
        id: "018f0f4e-7b5f-7b56-8c79-4fefdeadc002",
        chainIndex: 1,
        prevHash: first.hash,
      }),
      keys.privateKey,
    );
    expect(await verifyChain([first, second], { "support-agent": keys.publicKey })).toMatchObject({
      valid: true,
      count: 2,
      headHash: second.hash,
    });
    const tampered = { ...first, resource: "users_pii.table" };
    expect(await verifyChain([tampered, second], { "support-agent": keys.publicKey })).toMatchObject({
      valid: false,
      brokenAt: { chainIndex: 0, reason: "INVALID_HASH" },
    });
  });

  it("hashes the fixture deterministically", async () => {
    expect(await hashReceipt(fixture())).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it("matches the cross-language golden receipt", async () => {
    expect(canonicalize(golden.unsigned)).toBe(golden.expectedCanonical);
    expect(await hashReceipt(golden.unsigned as UnsignedReceipt)).toBe(golden.expectedHash);
    expect(
      (await signReceipt(golden.unsigned as UnsignedReceipt, golden.privateKey)).signature,
    ).toBe(golden.expectedSignature);
  });
});
