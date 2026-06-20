import type { Receipt } from "@agent-receipts/sdk";

function cell(value: unknown): string {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function receiptsToCsv(receipts: Receipt[]): string {
  const columns: (keyof Receipt)[] = [
    "version",
    "id",
    "chainIndex",
    "agentId",
    "agentName",
    "action",
    "resource",
    "inputHash",
    "outputHash",
    "riskLevel",
    "timestamp",
    "prevHash",
    "sessionId",
    "metadata",
    "hash",
    "signature",
  ];
  return [
    columns.join(","),
    ...receipts.map((receipt) => columns.map((column) => cell(receipt[column])).join(",")),
  ].join("\n");
}
