import { GENESIS_HASH, verifyReceipt } from "./crypto.js";
import type { Receipt, VerificationResult } from "./types.js";

export async function verifyChain(
  receipts: Receipt[],
  publicKeys: Map<string, string> | Record<string, string>,
): Promise<VerificationResult> {
  const keys =
    publicKeys instanceof Map ? publicKeys : new Map(Object.entries(publicKeys));
  let previous = GENESIS_HASH;
  for (let index = 0; index < receipts.length; index += 1) {
    const receipt = receipts[index]!;
    if (receipt.chainIndex !== index) {
      return {
        valid: false,
        count: receipts.length,
        headHash: previous,
        brokenAt: { receiptId: receipt.id, chainIndex: receipt.chainIndex, reason: "INDEX_GAP" },
      };
    }
    if (receipt.prevHash !== previous) {
      return {
        valid: false,
        count: receipts.length,
        headHash: previous,
        brokenAt: {
          receiptId: receipt.id,
          chainIndex: receipt.chainIndex,
          reason: "HASH_CHAIN_BROKEN",
        },
      };
    }
    const key = keys.get(receipt.agentId);
    if (!key) {
      return {
        valid: false,
        count: receipts.length,
        headHash: previous,
        brokenAt: {
          receiptId: receipt.id,
          chainIndex: receipt.chainIndex,
          reason: "UNKNOWN_AGENT",
        },
      };
    }
    const result = await verifyReceipt(receipt, key);
    if (!result.valid) {
      return {
        valid: false,
        count: receipts.length,
        headHash: previous,
        brokenAt: {
          receiptId: receipt.id,
          chainIndex: receipt.chainIndex,
          reason: result.reason!,
        },
      };
    }
    previous = receipt.hash;
  }
  return { valid: true, count: receipts.length, headHash: previous };
}
