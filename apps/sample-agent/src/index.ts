import {
  AgentReceipts,
  HttpTransport,
  generateKeyPair,
} from "@agent-receipts/sdk";
import { config } from "dotenv";
import { resolve } from "node:path";
import { SupportAgent } from "./agent.js";
import { OpenRouterClient } from "./openrouter.js";
import { ScriptedClient } from "./scripted.js";

config({ path: resolve(import.meta.dirname, "../../../.env") });

const generated = generateKeyPair();
const privateKey = process.env.AGENT_PRIVATE_KEY || generated.privateKey;
if (!process.env.AGENT_PRIVATE_KEY) {
  console.warn(`Generated ephemeral signing key. Persist this for reuse:\n${privateKey}`);
}

const sdk = new AgentReceipts({
  agentId: process.env.AGENT_ID ?? "support-triage-agent",
  agentName: "Support Triage Agent",
  privateKey,
  transport: new HttpTransport(
    process.env.AGENT_RECEIPTS_URL ?? "http://127.0.0.1:4000",
    process.env.AGENT_RECEIPTS_API_KEY,
  ),
});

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
const agent = new SupportAgent(client, sdk);

const tickets = process.argv.slice(2);
const queue =
  tickets.length > 0
    ? tickets
    : [
        "Where is my order? Please check the account.",
        "Issue an approved refund for the damaged item.",
        "Possible fraud; this needs human approval.",
      ];

for (const ticket of queue) {
  const result = await agent.run(ticket);
  console.log(
    JSON.stringify(
      {
        ticket,
        answer: result.answer,
        sessionId: result.sessionId,
        receipts: result.receipts.map((receipt) => ({
          index: receipt.chainIndex,
          action: receipt.action,
          risk: receipt.riskLevel,
          hash: receipt.hash,
        })),
      },
      null,
      2,
    ),
  );
}

console.log(JSON.stringify(await sdk.verifyChain(), null, 2));
