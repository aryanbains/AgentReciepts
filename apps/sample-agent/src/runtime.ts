import {
  AgentReceipts,
  HttpTransport,
  generateKeyPair,
} from "@agent-receipts/sdk";
import { SupportAgent } from "./agent.js";
import { OpenRouterClient } from "./openrouter.js";
import { ScriptedClient } from "./scripted.js";

export function createAgentRuntime(agentId?: string) {
  const generated = generateKeyPair();
  const privateKey = process.env.AGENT_PRIVATE_KEY || generated.privateKey;
  const mode = process.env.AGENT_MODE ?? "auto";
  if (mode === "openrouter" && !process.env.OPENROUTER_API_KEY) {
    throw new Error("AGENT_MODE=openrouter requires OPENROUTER_API_KEY");
  }
  const useOpenRouter =
    mode === "openrouter" ||
    (mode === "auto" && Boolean(process.env.OPENROUTER_API_KEY));
  const client = useOpenRouter
    ? new OpenRouterClient(
        process.env.OPENROUTER_API_KEY!,
        process.env.OPENROUTER_MODEL ?? "deepseek/deepseek-v4-flash",
      )
    : new ScriptedClient();
  const sdk = new AgentReceipts({
    agentId: agentId ?? process.env.AGENT_ID ?? "support-triage-agent",
    agentName: "Support Triage Agent",
    privateKey,
    transport: new HttpTransport(
      process.env.AGENT_RECEIPTS_URL ?? "http://127.0.0.1:4000",
      process.env.AGENT_RECEIPTS_API_KEY,
    ),
  });
  return {
    agent: new SupportAgent(client, sdk),
    sdk,
    mode: useOpenRouter ? "openrouter" : "scripted",
    model: useOpenRouter
      ? process.env.OPENROUTER_MODEL ?? "deepseek/deepseek-v4-flash"
      : "scripted",
    generatedPrivateKey: process.env.AGENT_PRIVATE_KEY ? undefined : privateKey,
  };
}
