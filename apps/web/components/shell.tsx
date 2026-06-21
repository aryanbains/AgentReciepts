"use client";

import {
  Activity,
  Bot,
  Download,
  GitBranch,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useLiveStore } from "../lib/store";

const links = [
  { href: "/", label: "Live", icon: Activity },
  { href: "/agent", label: "Agent Console", icon: MessageSquareText },
  { href: "/chain", label: "Chain", icon: GitBranch },
  { href: "/agents", label: "Agents", icon: Bot },
  { href: "/audit", label: "Audit", icon: Download },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const connected = useLiveStore((state) => state.connected);
  const status = useLiveStore((state) => state.status);
  const alerts = useLiveStore((state) => state.alerts);
  const compromised = status?.status === "COMPROMISED";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="AgentReceipts home">
          <span className="brand-mark"><ShieldCheck size={22} /></span>
          <span><strong>AgentReceipts</strong><small>Live</small></span>
        </Link>
        <nav aria-label="Primary navigation">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? "nav-link active" : "nav-link"}
            >
              <Icon size={17} /> {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className={connected ? "live-dot online" : "live-dot"} />
          {connected ? "Live stream connected" : "Reconnecting…"}
        </div>
      </aside>
      <main className="main">
        {compromised && (
          <div className="tamper-banner" role="alert">
            <strong>Chain integrity compromised.</strong>{" "}
            {alerts[0]?.message ?? `Failure at receipt #${status.brokenAt?.chainIndex}.`}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
