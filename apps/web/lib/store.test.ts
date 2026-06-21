import type { Receipt } from "@agent-receipts/sdk";
import { beforeEach, describe, expect, it } from "vitest";
import { pollingInterval } from "./api";
import { useLiveStore } from "./store";

function receipt(index: number): Receipt {
  return {
    version: "1.0",
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    chainIndex: index,
    agentId: "agent",
    agentName: "Agent",
    action: "DB_READ",
    resource: "orders.table",
    inputHash: "sha256:" + "1".repeat(64),
    outputHash: "sha256:" + "2".repeat(64),
    riskLevel: "LOW",
    timestamp: new Date().toISOString(),
    prevHash: "sha256:" + "0".repeat(64),
    sessionId: "session",
    metadata: { durationMs: 1, humanApproved: false, policyVersion: "risk-v1" },
    hash: "sha256:" + String(index).padStart(64, "3"),
    signature: "ed25519:" + "4".repeat(128),
  };
}

describe("live receipt ordering", () => {
  beforeEach(() => useLiveStore.setState({ receipts: [], alerts: [] }));

  it("sorts out-of-order delivery and deduplicates replayed events", () => {
    const store = useLiveStore.getState();
    store.addReceipt(receipt(2));
    store.addReceipt(receipt(0));
    store.addReceipt(receipt(1));
    store.addReceipt(receipt(1));
    expect(useLiveStore.getState().receipts.map((item) => item.chainIndex)).toEqual([0, 1, 2]);
  });

  it("uses fast polling only while realtime is disconnected", () => {
    expect(pollingInterval(false)).toBe(3_000);
    expect(pollingInterval(true)).toBe(30_000);
  });

  it("hydrates alerts newest-first", () => {
    useLiveStore.getState().setAlerts([
      {
        id: "old",
        type: "THRESHOLD",
        message: "old",
        createdAt: "2026-06-20T00:00:00.000Z",
      },
      {
        id: "new",
        type: "TAMPER",
        message: "new",
        createdAt: "2026-06-21T00:00:00.000Z",
      },
    ]);
    expect(useLiveStore.getState().alerts.map((alert) => alert.id)).toEqual([
      "new",
      "old",
    ]);
  });
});
