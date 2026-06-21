import { config } from "dotenv";
import { resolve } from "node:path";
import { createAgentRuntime } from "./runtime.js";

config({ path: resolve(import.meta.dirname, "../../../.env") });

const runtime = createAgentRuntime();
if (runtime.generatedPrivateKey) {
  console.warn(
    `Generated ephemeral signing key. Persist this for reuse:\n${runtime.generatedPrivateKey}`,
  );
}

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
  const result = await runtime.agent.run(ticket);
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

console.log(JSON.stringify(await runtime.sdk.verifyChain(), null, 2));
