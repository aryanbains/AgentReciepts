import { ACTION_TYPES, RISK_LEVELS } from "@agent-receipts/sdk";
import { z } from "zod";

const hash = z.string().regex(/^sha256:[0-9a-f]{64}$/);

export const agentSchema = z.object({
  agentId: z.string().min(1).max(200),
  agentName: z.string().min(1).max(200),
  publicKey: z.string().regex(/^ed25519-pub:[0-9a-f]{64}$/),
});

export const receiptSchema = z.object({
  version: z.literal("1.0"),
  id: z.string().uuid(),
  chainIndex: z.number().int().nonnegative(),
  agentId: z.string().min(1),
  agentName: z.string().min(1),
  action: z.enum(ACTION_TYPES),
  resource: z.string().min(1).max(2000),
  inputHash: hash,
  outputHash: hash,
  riskLevel: z.enum(RISK_LEVELS),
  timestamp: z.string().datetime({ offset: true }),
  prevHash: hash,
  sessionId: z.string().min(1).max(500),
  metadata: z.object({
    durationMs: z.number().int().nonnegative(),
    confidence: z.number().min(0).max(1).optional(),
    humanApproved: z.boolean(),
    policyVersion: z.string().min(1),
    labels: z.record(z.string()).optional(),
  }),
  hash,
  signature: z.string().regex(/^ed25519:[0-9a-f]{128}$/),
});

export const thresholdSchema = z.object({
  id: z.string().min(1),
  resourcePattern: z.string().min(1).refine(
    (value) => {
      try {
        new RegExp(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "resourcePattern must be a valid regular expression" },
  ),
  threshold: z.number().int().positive(),
  windowMs: z.number().int().positive(),
  cooldownMs: z.number().int().nonnegative().default(60_000),
});
