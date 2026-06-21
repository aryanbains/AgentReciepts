"use client";

import { useQuery } from "@tanstack/react-query";
import { Activity, Bot, ShieldCheck, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { AlertPanel } from "../components/alert-panel";
import { EmptyState, ErrorState, LoadingState } from "../components/page-state";
import { RiskChart } from "../components/risk-chart";
import { StatusBadge } from "../components/status-badge";
import { ThresholdManager } from "../components/threshold-manager";
import { VirtualReceiptList } from "../components/virtual-receipt-list";
import { api, pollingInterval } from "../lib/api";
import { useLiveStore } from "../lib/store";

export default function LivePage() {
  const connected = useLiveStore((state) => state.connected);
  const refetchInterval = pollingInterval(connected);
  const receiptQuery = useQuery({
    queryKey: ["receipts"],
    queryFn: () => api.receipts(),
    refetchInterval,
  });
  const statusQuery = useQuery({
    queryKey: ["status"],
    queryFn: api.status,
    refetchInterval,
  });
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: api.stats,
    refetchInterval,
  });
  const alertsQuery = useQuery({
    queryKey: ["alerts"],
    queryFn: api.alerts,
    refetchInterval,
  });
  const hydrate = useLiveStore((state) => state.hydrateReceipts);
  const setStatus = useLiveStore((state) => state.setStatus);
  const setAlerts = useLiveStore((state) => state.setAlerts);
  const receipts = useLiveStore((state) => state.receipts);
  const liveStatus = useLiveStore((state) => state.status);

  useEffect(() => {
    if (receiptQuery.data) hydrate(receiptQuery.data.receipts);
  }, [hydrate, receiptQuery.data]);
  useEffect(() => {
    if (statusQuery.data) setStatus(statusQuery.data);
  }, [setStatus, statusQuery.data]);
  useEffect(() => {
    if (alertsQuery.data) setAlerts(alertsQuery.data.alerts);
  }, [alertsQuery.data, setAlerts]);

  const risk = receipts.reduce(
    (counts, receipt) => {
      counts[receipt.riskLevel] += 1;
      return counts;
    },
    { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
  );

  if (receiptQuery.isError) return <Page><ErrorState message={receiptQuery.error.message} /></Page>;

  return (
    <Page>
      <header className="page-header">
        <div><span className="eyebrow">CONTROL ROOM</span><h1>Live execution trail</h1>
          <p>Signed agent actions, verified as they happen.</p></div>
        <div className="header-actions">
          <span className={connected ? "stream-pill online" : "stream-pill"}>
            <span className="live-dot" /> {connected ? "LIVE" : "RECONNECTING"}
          </span>
          <StatusBadge status={liveStatus?.status ?? "UNVERIFIED"} />
        </div>
      </header>
      <section className="metric-grid">
        <Metric icon={Activity} label="Total receipts" value={receipts.length} />
        <Metric icon={Bot} label="Active agents" value={Object.keys(statsQuery.data?.agents ?? {}).length} />
        <Metric icon={TriangleAlert} label="High + critical" value={risk.HIGH + risk.CRITICAL} tone="danger" />
        <Metric icon={ShieldCheck} label="Chain head" value={liveStatus?.headHash.slice(7, 19) ?? "—"} mono />
      </section>
      <div className="dashboard-grid">
        <section className="panel chain-panel">
          <div className="panel-header"><div><h2>Receipt chain</h2><p>Newest verified actions appear automatically.</p></div><span>{receipts.length} blocks</span></div>
          {receiptQuery.isLoading ? <LoadingState /> : receipts.length === 0 ? (
            <EmptyState message="No receipts yet. Run the sample agent to begin the chain." />
          ) : (
            <VirtualReceiptList
              receipts={receipts}
              reverse
              brokenReceiptId={liveStatus?.brokenAt?.receiptId}
            />
          )}
        </section>
        <aside className="panel insights-panel">
          <div className="panel-header"><div><h2>Risk distribution</h2><p>Current chain profile</p></div></div>
          <RiskChart risk={risk} />
          <AlertPanel />
          <ThresholdManager />
          <div className="agent-activity">
            <h3>Agent activity</h3>
            {Object.entries(statsQuery.data?.agents ?? {}).map(([agent, count]) => (
              <div key={agent}><span><Bot size={14} /> {agent}</span><strong>{count}</strong></div>
            ))}
          </div>
        </aside>
      </div>
    </Page>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return <div className="page">{children}</div>;
}

function Metric({
  icon: Icon,
  label,
  value,
  tone,
  mono,
}: {
  icon: typeof Activity;
  label: string;
  value: string | number;
  tone?: string;
  mono?: boolean;
}) {
  return <div className={`metric ${tone ?? ""}`}><Icon size={17} /><span>{label}</span><strong className={mono ? "mono" : ""}>{value}</strong></div>;
}
