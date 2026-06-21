import { createServer } from "node:http";
import cors from "@fastify/cors";
import {
  classifyRisk,
  GENESIS_HASH,
  verifyChain,
  verifyReceipt,
  type Receipt,
  type VerificationResult,
} from "@agent-receipts/sdk";
import Fastify from "fastify";
import { Server as SocketServer } from "socket.io";
import { SocketBroadcaster, type Broadcaster } from "./broadcast.js";
import { receiptsToCsv } from "./csv.js";
import { agentSchema, receiptSchema, thresholdSchema } from "./schema.js";
import {
  MemoryReceiptStore,
  type AlertRecord,
  type ReceiptFilters,
  type ReceiptStore,
} from "./store.js";

interface ThresholdRule {
  id: string;
  resourcePattern: string;
  threshold: number;
  windowMs: number;
  cooldownMs: number;
  lastTriggeredAt?: number;
}

export interface BuildServerOptions {
  store?: ReceiptStore;
  apiKey?: string;
  enableChaos?: boolean;
  verificationIntervalMs?: number;
  broadcasterFactory?: (io: SocketServer) => Promise<Broadcaster> | Broadcaster;
}

export async function buildServer(options: BuildServerOptions = {}) {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });
  const store = options.store ?? new MemoryReceiptStore();
  const io = new SocketServer(app.server, { cors: { origin: "*" } });
  if (options.apiKey) {
    io.use((socket, next) => {
      const token = socket.handshake.auth.token as string | undefined;
      if (token === options.apiKey) return next();
      next(new Error("UNAUTHORIZED"));
    });
  }
  const broadcaster =
    (await options.broadcasterFactory?.(io)) ?? new SocketBroadcaster(io);
  const thresholds = new Map<string, ThresholdRule>();
  let ingestQueue = Promise.resolve();
  let verifier: NodeJS.Timeout | undefined;

  app.addHook("onRequest", async (request, reply) => {
    if (!options.apiKey || request.url === "/health") return;
    if (request.headers.authorization !== `Bearer ${options.apiKey}`) {
      await reply.code(401).send({ error: "UNAUTHORIZED" });
    }
  });

  app.get("/health", async () => ({ ok: true, service: "agent-receipts-server" }));

  app.post("/v1/agents", async (request, reply) => {
    const parsed = agentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_AGENT" });
    try {
      const agent = await store.upsertAgent({
        id: parsed.data.agentId,
        name: parsed.data.agentName,
        publicKey: parsed.data.publicKey,
      });
      return reply.code(201).send(agent);
    } catch (error) {
      if ((error as Error).message === "AGENT_KEY_CONFLICT") {
        return reply.code(409).send({ error: "AGENT_KEY_CONFLICT" });
      }
      throw error;
    }
  });

  app.get("/v1/agents", async () => {
    const [agents, receipts] = await Promise.all([store.listAgents(), store.listReceipts()]);
    return {
      agents: agents.map((agent) => {
        const own = receipts.filter((receipt) => receipt.agentId === agent.id);
        return {
          ...agent,
          actionCount: own.length,
          risk: riskCounts(own),
        };
      }),
    };
  });

  app.get("/v1/chain/head", async () => {
    const receipts = await store.listReceipts();
    const head = receipts.at(-1);
    return {
      chainIndex: head?.chainIndex ?? -1,
      headHash: head?.hash ?? GENESIS_HASH,
      count: receipts.length,
    };
  });

  app.post("/v1/receipts", async (request, reply) => {
    const parsed = receiptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "INVALID_RECEIPT", issues: parsed.error.issues });
    }
    const receipt = parsed.data as Receipt;
    const task = ingestQueue.then(async () => {
      const agent = await store.getAgent(receipt.agentId);
      if (!agent) return { code: 422, body: { error: "UNKNOWN_AGENT" } };
      const signature = await verifyReceipt(receipt, agent.publicKey);
      if (!signature.valid) {
        return { code: 422, body: { error: signature.reason } };
      }
      const classifiedRisk = classifyRisk(receipt.action, receipt.resource);
      if (receipt.riskLevel !== classifiedRisk) {
        return {
          code: 422,
          body: { error: "RISK_MISMATCH", expectedRiskLevel: classifiedRisk },
        };
      }
      const receipts = await store.listReceipts();
      const head = receipts.at(-1);
      const expectedIndex = (head?.chainIndex ?? -1) + 1;
      const expectedPrevHash = head?.hash ?? GENESIS_HASH;
      if (receipt.chainIndex !== expectedIndex) {
        return { code: 409, body: { error: "INDEX_GAP", expectedIndex } };
      }
      if (receipt.prevHash !== expectedPrevHash) {
        return { code: 409, body: { error: "HASH_CHAIN_BROKEN", expectedPrevHash } };
      }
      try {
        await store.appendReceipt(receipt);
      } catch (error) {
        return { code: 409, body: { error: (error as Error).message } };
      }
      const status = {
        status: "INTACT" as const,
        headHash: receipt.hash,
        count: receipts.length + 1,
        lastVerifiedAt: new Date().toISOString(),
      };
      await store.setChainStatus(status);
      await broadcaster.publish("receipt:new", { receipt });
      await broadcaster.publish("chain:status", status);
      await evaluateThresholds(store, thresholds, receipt, broadcaster);
      return { code: 201, body: receipt };
    });
    ingestQueue = task.then(() => undefined, () => undefined);
    const result = await task;
    return reply.code(result.code).send(result.body);
  });

  app.get("/v1/receipts", async (request) => {
    const query = request.query as ReceiptFilters & {
      limit?: string;
      offset?: string;
    };
    const all = await store.listReceipts(query);
    const offset = Math.max(0, Number(query.offset ?? 0));
    const limit = Math.min(10_000, Math.max(1, Number(query.limit ?? 100)));
    return { receipts: all.slice(offset, offset + limit), total: all.length, offset, limit };
  });

  app.get("/v1/receipts/:id", async (request, reply) => {
    const receipt = await store.getReceipt((request.params as { id: string }).id);
    return receipt ?? reply.code(404).send({ error: "NOT_FOUND" });
  });

  const runVerification = async (): Promise<VerificationResult> => {
    const [receipts, agents] = await Promise.all([store.listReceipts(), store.listAgents()]);
    const result = await verifyChain(
      receipts,
      new Map(agents.map((agent) => [agent.id, agent.publicKey])),
    );
    const status = {
      status: result.valid ? ("INTACT" as const) : ("COMPROMISED" as const),
      headHash: result.headHash,
      count: result.count,
      lastVerifiedAt: new Date().toISOString(),
      ...(result.brokenAt ? { brokenAt: result.brokenAt } : {}),
    };
    const previous = await store.getChainStatus();
    await store.setChainStatus(status);
    await broadcaster.publish("chain:status", status);
    if (!result.valid && result.brokenAt && previous.status !== "COMPROMISED") {
      const alert: AlertRecord = {
        id: crypto.randomUUID(),
        type: "TAMPER",
        createdAt: new Date().toISOString(),
        receiptId: result.brokenAt.receiptId,
        chainIndex: result.brokenAt.chainIndex,
        reason: result.brokenAt.reason,
        message: `Chain compromised at #${result.brokenAt.chainIndex}: ${result.brokenAt.reason}`,
      };
      await store.addAlert(alert);
      await broadcaster.publish("alert:tamper", alert);
    }
    return result;
  };

  app.post("/v1/chain/verify", runVerification);
  app.get("/v1/chain/status", () => store.getChainStatus());
  app.get("/v1/alerts", async () => ({ alerts: await store.listAlerts() }));

  app.get("/v1/stats", async () => {
    const receipts = await store.listReceipts();
    return {
      total: receipts.length,
      risk: riskCounts(receipts),
      actions: countBy(receipts, (receipt) => receipt.action),
      agents: countBy(receipts, (receipt) => receipt.agentId),
      recent: receipts.slice(-20).reverse(),
    };
  });

  app.put("/v1/thresholds/:id", async (request, reply) => {
    const parsed = thresholdSchema.safeParse({
      ...(request.body as object),
      id: (request.params as { id: string }).id,
    });
    if (!parsed.success) return reply.code(400).send({ error: "INVALID_THRESHOLD" });
    const existing = thresholds.get(parsed.data.id);
    thresholds.set(parsed.data.id, {
      ...parsed.data,
      lastTriggeredAt: existing?.lastTriggeredAt,
    });
    return parsed.data;
  });

  app.get("/v1/thresholds", async () => ({
    thresholds: [...thresholds.values()].map(
      ({ lastTriggeredAt: _lastTriggeredAt, ...rule }) => rule,
    ),
  }));

  app.get("/v1/audit/export", async (request, reply) => {
    const query = request.query as ReceiptFilters & { format?: "json" | "csv" };
    const allReceipts = await store.listReceipts();
    const agents = await store.listAgents();
    const verification = await verifyChain(
      allReceipts,
      new Map(agents.map((agent) => [agent.id, agent.publicKey])),
    );
    if (!verification.valid) {
      return reply.code(409).send({ error: "CHAIN_COMPROMISED", verification });
    }
    const receipts = await store.listReceipts(query);
    if (query.format === "csv") {
      reply.type("text/csv; charset=utf-8");
      return receiptsToCsv(receipts);
    }
    return {
      protocol: "AgentReceipts/1.0",
      generatedAt: new Date().toISOString(),
      verification,
      segment: {
        startIndex: receipts.at(0)?.chainIndex ?? null,
        endIndex: receipts.at(-1)?.chainIndex ?? null,
        anchorPrevHash: receipts.at(0)?.prevHash ?? null,
      },
      agents,
      receipts,
    };
  });

  if (options.enableChaos && store instanceof MemoryReceiptStore) {
    app.post("/v1/dev/tamper", async (request) => {
      const body = request.body as { index?: number; resource?: string };
      await store.unsafeMutateReceipt(body.index ?? 0, {
        resource: body.resource ?? "tampered.resource",
      });
      return { tampered: true, index: body.index ?? 0 };
    });
  }

  if (options.verificationIntervalMs) {
    verifier = setInterval(() => void runVerification(), options.verificationIntervalMs);
    verifier.unref();
  }

  app.addHook("onClose", async () => {
    if (verifier) clearInterval(verifier);
    await broadcaster.close();
    io.close();
  });

  return { app, io, store, runVerification };
}

function countBy(
  receipts: Receipt[],
  key: (receipt: Receipt) => string,
): Record<string, number> {
  return receipts.reduce<Record<string, number>>((counts, receipt) => {
    const value = key(receipt);
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});
}

function riskCounts(receipts: Receipt[]): Record<Receipt["riskLevel"], number> {
  return {
    LOW: receipts.filter((receipt) => receipt.riskLevel === "LOW").length,
    MEDIUM: receipts.filter((receipt) => receipt.riskLevel === "MEDIUM").length,
    HIGH: receipts.filter((receipt) => receipt.riskLevel === "HIGH").length,
    CRITICAL: receipts.filter((receipt) => receipt.riskLevel === "CRITICAL").length,
  };
}

async function evaluateThresholds(
  store: ReceiptStore,
  thresholds: Map<string, ThresholdRule>,
  receipt: Receipt,
  broadcaster: Broadcaster,
) {
  for (const rule of thresholds.values()) {
    if (!new RegExp(rule.resourcePattern, "i").test(receipt.resource)) continue;
    const cutoff = new Date(Date.now() - rule.windowMs).toISOString();
    const observed = (await store.listReceipts({ from: cutoff })).filter((candidate) =>
      new RegExp(rule.resourcePattern, "i").test(candidate.resource),
    ).length;
    if (observed < rule.threshold) continue;
    const now = Date.now();
    if (
      rule.lastTriggeredAt !== undefined &&
      now - rule.lastTriggeredAt < rule.cooldownMs
    ) {
      continue;
    }
    rule.lastTriggeredAt = now;
    const alert: AlertRecord = {
      id: crypto.randomUUID(),
      type: "THRESHOLD",
      createdAt: new Date().toISOString(),
      ruleId: rule.id,
      message: `${rule.resourcePattern} reached ${observed} actions in ${rule.windowMs}ms`,
      observed,
      threshold: rule.threshold,
    };
    await store.addAlert(alert);
    await broadcaster.publish("alert:threshold", alert);
  }
}
