import type { Receipt, VerificationResult } from "@agent-receipts/sdk";
import type { AgentSummary, Alert, ChainStatus, Stats } from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:4000";
const API_KEY = process.env.NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(API_KEY ? { authorization: `Bearer ${API_KEY}` } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(await response.text());
  const type = response.headers.get("content-type") ?? "";
  return (type.includes("application/json")
    ? await response.json()
    : await response.text()) as T;
}

export const api = {
  receipts: (query = "") =>
    request<{ receipts: Receipt[]; total: number }>(
      `/v1/receipts?limit=10000${query ? `&${query}` : ""}`,
    ),
  receipt: (id: string) => request<Receipt>(`/v1/receipts/${id}`),
  status: () => request<ChainStatus>("/v1/chain/status"),
  stats: () => request<Stats>("/v1/stats"),
  agents: () => request<{ agents: AgentSummary[] }>("/v1/agents"),
  alerts: () => request<{ alerts: Alert[] }>("/v1/alerts"),
  verify: () =>
    request<VerificationResult>("/v1/chain/verify", { method: "POST" }),
  exportUrl: (format: "json" | "csv", query = "") =>
    `${API_URL}/v1/audit/export?format=${format}${query ? `&${query}` : ""}`,
};

export function authHeaders(): HeadersInit {
  return API_KEY ? { authorization: `Bearer ${API_KEY}` } : {};
}
