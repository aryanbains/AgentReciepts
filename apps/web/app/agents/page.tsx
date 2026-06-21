"use client";

import { useQuery } from "@tanstack/react-query";
import { Bot, KeyRound } from "lucide-react";
import { ErrorState, LoadingState } from "../../components/page-state";
import { RiskChart } from "../../components/risk-chart";
import { api } from "../../lib/api";
import { shortHash } from "../../lib/format";

export default function AgentsPage() {
  const query = useQuery({ queryKey: ["agents"], queryFn: api.agents });
  return (
    <div className="page">
      <header className="page-header"><div><span className="eyebrow">IDENTITY</span><h1>Registered agents</h1><p>Signing identities, activity volume, and risk posture.</p></div></header>
      {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState message={query.error.message} /> : (
        <div className="agent-grid">
          {(query.data?.agents ?? []).map((agent) => {
            const elevated = agent.risk.HIGH + agent.risk.CRITICAL;
            return <article className="agent-card" key={agent.id}>
              <header><span className="agent-icon"><Bot /></span><div><h2>{agent.name}</h2><p>{agent.id}</p></div><strong>{agent.actionCount} actions</strong></header>
              <RiskChart risk={agent.risk} />
              <div className="agent-key"><KeyRound size={14} /><code title={agent.publicKey}>{shortHash(agent.publicKey, 16)}</code></div>
              {elevated > Math.max(5, agent.actionCount * 0.5) && <div className="anomaly">Elevated high-risk activity detected</div>}
            </article>;
          })}
        </div>
      )}
    </div>
  );
}
