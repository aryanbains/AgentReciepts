"use client";

import type { Receipt } from "@agent-receipts/sdk";
import { ChevronDown, Link2 } from "lucide-react";
import { useState } from "react";
import { formatTime } from "../lib/format";
import { CopyValue } from "./copy-value";
import { RiskBadge } from "./risk-badge";

export function ReceiptCard({
  receipt,
  compromised = false,
}: {
  receipt: Receipt;
  compromised?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <article
      className={`receipt-card ${compromised ? "receipt-compromised" : ""}`}
      data-testid={`receipt-${receipt.chainIndex}`}
    >
      <div className="chain-link"><Link2 size={14} /></div>
      <button className="receipt-summary" onClick={() => setOpen(!open)}>
        <span className="receipt-index">#{receipt.chainIndex}</span>
        <span className="receipt-action">
          <strong>{receipt.action.replaceAll("_", " ")}</strong>
          <small>{receipt.resource}</small>
        </span>
        <RiskBadge risk={receipt.riskLevel} />
        <span className="receipt-agent">{receipt.agentName}</span>
        <time>{formatTime(receipt.timestamp)}</time>
        <ChevronDown className={open ? "rotate" : ""} size={16} />
      </button>
      {open && (
        <div className="receipt-detail">
          <Detail label="Receipt ID"><CopyValue value={receipt.id} /></Detail>
          <Detail label="Hash"><CopyValue value={receipt.hash} full /></Detail>
          <Detail label="Previous hash"><CopyValue value={receipt.prevHash} full /></Detail>
          <Detail label="Signature"><CopyValue value={receipt.signature} /></Detail>
          <Detail label="Input hash"><CopyValue value={receipt.inputHash} /></Detail>
          <Detail label="Output hash"><CopyValue value={receipt.outputHash} /></Detail>
          <Detail label="Session"><CopyValue value={receipt.sessionId} /></Detail>
          <Detail label="Metadata">
            <code>{JSON.stringify(receipt.metadata)}</code>
          </Detail>
        </div>
      )}
    </article>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}
