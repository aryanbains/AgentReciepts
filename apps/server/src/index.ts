import { config } from "dotenv";
import { resolve } from "node:path";
import { createClient } from "redis";
import { buildServer } from "./app.js";
import { RedisSocketBroadcaster } from "./broadcast.js";
import { PrismaReceiptStore } from "./prisma-store.js";
import { MemoryReceiptStore } from "./store.js";

config({ path: resolve(import.meta.dirname, "../../../.env") });

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? "127.0.0.1";
const store =
  process.env.STORE_DRIVER === "postgres"
    ? new PrismaReceiptStore()
    : new MemoryReceiptStore();

const server = await buildServer({
  store,
  apiKey: process.env.AGENT_RECEIPTS_API_KEY,
  enableChaos: process.env.ENABLE_CHAOS === "true",
  verificationIntervalMs: Number(process.env.VERIFICATION_INTERVAL_MS ?? 30_000),
  ...(process.env.REDIS_URL
    ? {
        broadcasterFactory: async (io) =>
          RedisSocketBroadcaster.create(
            io,
            createClient({ url: process.env.REDIS_URL }),
            createClient({ url: process.env.REDIS_URL }),
          ),
      }
    : {}),
});

await server.app.listen({ port, host });
console.log(`AgentReceipts server listening on http://${host}:${port}`);
