import cors from "@fastify/cors";
import { config } from "dotenv";
import Fastify from "fastify";
import { resolve } from "node:path";
import { createAgentRuntime } from "./runtime.js";

config({ path: resolve(import.meta.dirname, "../../../.env") });

const app = Fastify({ logger: false });
await app.register(cors, { origin: true });
const runtime = createAgentRuntime("dashboard-support-agent");
let queue = Promise.resolve();

app.addHook("onRequest", async (request, reply) => {
  if (request.url === "/health") return;
  const expected = process.env.AGENT_RECEIPTS_API_KEY;
  if (
    expected &&
    request.headers.authorization !== `Bearer ${expected}`
  ) {
    await reply.code(401).send({ error: "UNAUTHORIZED" });
  }
});

app.get("/health", async () => ({
  ok: true,
  service: "agent-receipts-agent",
  mode: runtime.mode,
  model: runtime.model,
}));

app.post("/v1/run", async (request, reply) => {
  const body = request.body as { prompt?: string; sessionId?: string };
  const prompt = body.prompt?.trim();
  if (!prompt) return reply.code(400).send({ error: "PROMPT_REQUIRED" });
  if (prompt.length > 10_000) {
    return reply.code(400).send({ error: "PROMPT_TOO_LONG" });
  }
  const operation = queue.then(() =>
    runtime.agent.run(prompt, body.sessionId ?? crypto.randomUUID()),
  );
  queue = operation.then(() => undefined, () => undefined);
  try {
    const result = await operation;
    return {
      answer: result.answer,
      sessionId: result.sessionId,
      model: runtime.model,
      receipts: result.receipts,
    };
  } catch (error) {
    request.log.error(error);
    return reply.code(502).send({
      error: "AGENT_RUN_FAILED",
      message: (error as Error).message,
    });
  }
});

const port = Number(process.env.AGENT_SERVICE_PORT ?? 4100);
await app.listen({ port, host: "127.0.0.1" });
console.log(`Agent console service listening on http://127.0.0.1:${port}`);
