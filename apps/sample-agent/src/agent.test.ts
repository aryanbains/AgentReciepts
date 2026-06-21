import type { Receipt } from "@agent-receipts/sdk";
import { describe, expect, it, vi } from "vitest";
import { SupportAgent } from "./agent.js";
import { ScriptedClient } from "./scripted.js";

describe("sample support agent", () => {
  it("emits exactly one receipt per tool and covers all risk-relevant actions", async () => {
    const receipts: Receipt[] = [];
    const log = vi.fn(async (action) => {
      const receipt = {
        ...action,
        version: "1.0",
        id: crypto.randomUUID(),
        chainIndex: receipts.length,
        agentId: "test",
        agentName: "Test",
        inputHash: "sha256:" + "1".repeat(64),
        outputHash: "sha256:" + "2".repeat(64),
        riskLevel:
          action.resource === "billing.refund"
            ? "CRITICAL"
            : action.action === "EMAIL_SEND" || action.resource.includes("pii")
              ? "HIGH"
              : "MEDIUM",
        timestamp: new Date().toISOString(),
        prevHash: "sha256:" + "0".repeat(64),
        metadata: {
          durationMs: action.durationMs,
          humanApproved: action.humanApproved ?? false,
          policyVersion: "risk-v1",
        },
        hash: "sha256:" + "3".repeat(64),
        signature: "ed25519:" + "4".repeat(128),
      } as Receipt;
      receipts.push(receipt);
      return receipt;
    });
    const agent = new SupportAgent(new ScriptedClient(), { log });
    const result = await agent.run("Issue an approved refund for the damaged item.");
    expect(log).toHaveBeenCalledTimes(4);
    expect(result.receipts.map((receipt) => receipt.action)).toEqual([
      "DB_READ",
      "API_CALL",
      "EMAIL_SEND",
      "MEMORY_WRITE",
    ]);
    expect(result.receipts.map((receipt) => receipt.riskLevel)).toEqual([
      "HIGH",
      "CRITICAL",
      "HIGH",
      "MEDIUM",
    ]);
  });

  it("escalates risky ambiguous tickets to a human", async () => {
    const log = vi.fn(async (action) => ({ ...action } as Receipt));
    const agent = new SupportAgent(new ScriptedClient(), { log });
    await agent.run("Possible fraud; this needs human approval.");
    expect(log).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: "HUMAN_ESCALATION" }),
    );
  });
});
