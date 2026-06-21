import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import type { ChainIntegrity } from "@agent-receipts/sdk";

export function StatusBadge({ status }: { status: ChainIntegrity }) {
  const Icon =
    status === "INTACT"
      ? CheckCircle2
      : status === "COMPROMISED"
        ? AlertTriangle
        : CircleDashed;
  return (
    <span className={`status-badge ${status.toLowerCase()}`}>
      <Icon size={15} /> {status}
    </span>
  );
}
