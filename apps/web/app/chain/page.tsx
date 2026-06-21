"use client";

import type { ActionType, RiskLevel } from "@agent-receipts/sdk";
import { useQuery } from "@tanstack/react-query";
import { Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "../../components/page-state";
import { ReceiptCard } from "../../components/receipt-card";
import { api } from "../../lib/api";

export default function ChainPage() {
  const query = useQuery({ queryKey: ["receipts", "explorer"], queryFn: () => api.receipts() });
  const [search, setSearch] = useState("");
  const [risk, setRisk] = useState<RiskLevel | "">("");
  const [action, setAction] = useState<ActionType | "">("");
  const [verification, setVerification] = useState<string>();
  const filtered = useMemo(
    () =>
      (query.data?.receipts ?? []).filter((receipt) => {
        const text = `${receipt.id} ${receipt.agentId} ${receipt.resource} ${receipt.hash}`.toLowerCase();
        return (!search || text.includes(search.toLowerCase())) &&
          (!risk || receipt.riskLevel === risk) &&
          (!action || receipt.action === action);
      }),
    [action, query.data, risk, search],
  );

  async function verify() {
    const result = await api.verify();
    setVerification(result.valid ? `Verified ${result.count} receipts` : `Broken at #${result.brokenAt?.chainIndex}`);
  }

  return (
    <div className="page">
      <header className="page-header"><div><span className="eyebrow">FORENSICS</span><h1>Chain explorer</h1><p>Search every signed action and inspect its cryptographic proof.</p></div>
        <button className="primary-button" onClick={verify}><ShieldCheck size={16} /> Verify chain</button></header>
      {verification && <div className="verification-result">{verification}</div>}
      <div className="filter-bar">
        <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, agent, resource, hash…" /></label>
        <select value={risk} onChange={(event) => setRisk(event.target.value as RiskLevel | "")}><option value="">All risks</option><option>LOW</option><option>MEDIUM</option><option>HIGH</option><option>CRITICAL</option></select>
        <select value={action} onChange={(event) => setAction(event.target.value as ActionType | "")}><option value="">All actions</option><option>DB_READ</option><option>DB_WRITE</option><option>API_CALL</option><option>EMAIL_SEND</option><option>MEMORY_WRITE</option><option>HUMAN_ESCALATION</option></select>
        <span>{filtered.length} results</span>
      </div>
      <section className="panel">
        {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState message={query.error.message} /> : filtered.length === 0 ? <EmptyState message="No receipts match these filters." /> :
          <div className="receipt-list explorer-list">{filtered.map((receipt) => <ReceiptCard key={receipt.id} receipt={receipt} />)}</div>}
      </section>
    </div>
  );
}
