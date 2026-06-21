"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { shortHash } from "../lib/format";

export function CopyValue({
  value,
  full = false,
}: {
  value: string;
  full?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }
  return (
    <button className="copy-value mono" onClick={copy} title={value}>
      {full ? value : shortHash(value)}
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}
