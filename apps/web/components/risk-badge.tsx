import type { RiskLevel } from "@agent-receipts/sdk";

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return <span className={`risk-badge ${risk.toLowerCase()}`}>{risk}</span>;
}
