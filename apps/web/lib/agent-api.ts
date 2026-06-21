import type { Receipt } from "@agent-receipts/sdk";
import { API_KEY } from "./api";

export const AGENT_URL =
  process.env.NEXT_PUBLIC_AGENT_URL ?? "http://127.0.0.1:4100";

export interface AgentRunResult {
  answer: string;
  sessionId: string;
  model: string;
  receipts: Receipt[];
}

export async function runAgent(
  prompt: string,
  sessionId: string,
): Promise<AgentRunResult> {
  const response = await fetch(`${AGENT_URL}/v1/run`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(API_KEY ? { authorization: `Bearer ${API_KEY}` } : {}),
    },
    body: JSON.stringify({ prompt, sessionId }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Agent service returned ${response.status}`);
  }
  return (await response.json()) as AgentRunResult;
}
