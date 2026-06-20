import type { ActionType, RiskLevel } from "./types.js";

const CRITICAL_PATTERNS = [/refund/i, /payment/i, /wire/i, /bank/i, /delete.*prod/i];
const HIGH_PATTERNS = [/pii/i, /ssn/i, /health/i, /patient/i, /external.*email/i, /credentials/i];
const MEDIUM_PATTERNS = [/customer/i, /user/i, /memory/i, /internal.*email/i];

export function classifyRisk(action: ActionType, resource: string): RiskLevel {
  const subject = `${action}:${resource}`;
  if (CRITICAL_PATTERNS.some((pattern) => pattern.test(subject))) return "CRITICAL";
  if (action === "EMAIL_SEND" || HIGH_PATTERNS.some((pattern) => pattern.test(subject))) return "HIGH";
  if (
    action === "DB_WRITE" ||
    action === "FILE_WRITE" ||
    action === "HUMAN_ESCALATION" ||
    MEDIUM_PATTERNS.some((pattern) => pattern.test(subject))
  ) {
    return "MEDIUM";
  }
  return "LOW";
}
