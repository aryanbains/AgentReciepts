"use client";

import { Download, FileCheck2, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { api, authHeaders } from "../../lib/api";

export default function AuditPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [risk, setRisk] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  function query() {
    return new URLSearchParams({
      ...(from ? { from: new Date(from).toISOString() } : {}),
      ...(to ? { to: new Date(to).toISOString() } : {}),
      ...(risk ? { riskLevel: risk } : {}),
    }).toString();
  }

  async function download(format: "json" | "csv") {
    setWorking(true);
    setMessage("Re-verifying selected receipts…");
    try {
      const response = await fetch(api.exportUrl(format, query()), { headers: authHeaders() });
      if (!response.ok) throw new Error(await response.text());
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = href;
      anchor.download = `agent-receipts-audit.${format}`;
      anchor.click();
      URL.revokeObjectURL(href);
      setMessage(`Verified ${format.toUpperCase()} audit report downloaded.`);
    } catch (error) {
      setMessage(`Export failed: ${(error as Error).message}`);
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="page audit-page">
      <header className="page-header"><div><span className="eyebrow">COMPLIANCE</span><h1>Audit export</h1><p>Generate an independently verifiable evidence package.</p></div></header>
      <div className="audit-grid">
        <section className="panel audit-form">
          <div className="audit-icon"><FileCheck2 size={26} /></div>
          <h2>Report scope</h2><p>The server verifies every signature and link before releasing an export.</p>
          <label>From<input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>To<input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} /></label>
          <label>Risk level<select value={risk} onChange={(event) => setRisk(event.target.value)}><option value="">All risk levels</option><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select></label>
          <div className="export-actions">
            <button className="primary-button" disabled={working} onClick={() => download("json")}><Download size={16} /> Download JSON</button>
            <button className="secondary-button" disabled={working} onClick={() => download("csv")}><Download size={16} /> Download CSV</button>
          </div>
          {message && <div className="verification-result">{message}</div>}
        </section>
        <aside className="panel audit-info">
          <ShieldCheck size={28} />
          <h2>What the report proves</h2>
          <ul><li>Every receipt hash matches its canonical payload.</li><li>Every Ed25519 signature matches its registered agent.</li><li>Every previous hash links to the preceding receipt.</li><li>JSON includes the public keys required for offline verification.</li></ul>
        </aside>
      </div>
    </div>
  );
}
