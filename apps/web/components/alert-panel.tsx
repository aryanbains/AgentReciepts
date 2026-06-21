"use client";

import { BellRing, ShieldAlert } from "lucide-react";
import { formatDate } from "../lib/format";
import { useLiveStore } from "../lib/store";

export function AlertPanel() {
  const alerts = useLiveStore((state) => state.alerts);
  return (
    <div className="alert-panel">
      <h3><BellRing size={15} /> Alerts</h3>
      {alerts.length === 0 ? (
        <p className="muted-copy">No active integrity or threshold alerts.</p>
      ) : (
        <div className="alert-list">
          {alerts.slice(0, 20).map((alert) => (
            <article key={alert.id} className={`alert-item ${alert.type.toLowerCase()}`}>
              <ShieldAlert size={15} />
              <div>
                <strong>{alert.type === "TAMPER" ? "Integrity alert" : "Threshold alert"}</strong>
                <p>{alert.message}</p>
                <time>{formatDate(alert.createdAt)}</time>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
