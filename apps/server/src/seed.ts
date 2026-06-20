import { AgentReceipts, HttpTransport, generateKeyPair } from "@agent-receipts/sdk";

const count = Number(process.argv[2] ?? 100);
const serverUrl = process.env.AGENT_RECEIPTS_URL ?? "http://127.0.0.1:4000";
const privateKey = process.env.AGENT_PRIVATE_KEY ?? generateKeyPair().privateKey;
const sdk = new AgentReceipts({
  agentId: process.env.AGENT_ID ?? "seed-agent",
  agentName: "Seed Replay Agent",
  privateKey,
  transport: new HttpTransport(serverUrl, process.env.AGENT_RECEIPTS_API_KEY),
});

const resources = [
  ["DB_READ", "orders.table"],
  ["DB_READ", "users_pii.table"],
  ["API_CALL", "billing.refund"],
  ["EMAIL_SEND", "external.customer.email"],
] as const;

for (let index = 0; index < count; index += 1) {
  const [action, resource] = resources[index % resources.length]!;
  await sdk.log({
    action,
    resource,
    input: { seed: index },
    output: { ok: true },
    sessionId: `seed-${Math.floor(index / 10)}`,
    durationMs: index % 250,
  });
}

const verification = await sdk.verifyChain();
console.log(JSON.stringify({ generated: count, verification }, null, 2));
