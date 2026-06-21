import { Prisma, PrismaClient } from "@prisma/client";
import type { Receipt } from "@agent-receipts/sdk";
import type {
  AgentRecord,
  AlertRecord,
  ChainStatusRecord,
  ReceiptFilters,
  ReceiptStore,
} from "./store.js";

export class PrismaReceiptStore implements ReceiptStore {
  constructor(private readonly prisma = new PrismaClient()) {}

  async upsertAgent(agent: Omit<AgentRecord, "createdAt">): Promise<AgentRecord> {
    const existing = await this.prisma.agent.findUnique({ where: { id: agent.id } });
    if (existing && existing.publicKey !== agent.publicKey) throw new Error("AGENT_KEY_CONFLICT");
    const result = await this.prisma.agent.upsert({
      where: { id: agent.id },
      create: agent,
      update: { name: agent.name },
    });
    return { ...result, createdAt: result.createdAt.toISOString() };
  }

  async getAgent(id: string): Promise<AgentRecord | undefined> {
    const result = await this.prisma.agent.findUnique({ where: { id } });
    return result ? { ...result, createdAt: result.createdAt.toISOString() } : undefined;
  }

  async listAgents(): Promise<AgentRecord[]> {
    return (await this.prisma.agent.findMany()).map((agent) => ({
      ...agent,
      createdAt: agent.createdAt.toISOString(),
    }));
  }

  async appendReceipt(receipt: Receipt): Promise<void> {
    try {
      await this.prisma.receipt.create({
        data: {
          ...receipt,
          timestamp: new Date(receipt.timestamp),
          metadata: receipt.metadata as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      throw normalizePrismaWriteError(error);
    }
  }

  async getReceipt(id: string): Promise<Receipt | undefined> {
    const result = await this.prisma.receipt.findUnique({ where: { id } });
    return result ? this.toReceipt(result) : undefined;
  }

  async listReceipts(filters: ReceiptFilters = {}): Promise<Receipt[]> {
    const results = await this.prisma.receipt.findMany({
      where: {
        agentId: filters.agentId,
        action: filters.action,
        riskLevel: filters.riskLevel as never,
        sessionId: filters.sessionId,
        timestamp:
          filters.from || filters.to
            ? {
                ...(filters.from ? { gte: new Date(filters.from) } : {}),
                ...(filters.to ? { lte: new Date(filters.to) } : {}),
              }
            : undefined,
      },
      orderBy: { chainIndex: "asc" },
    });
    return results.map((result) => this.toReceipt(result));
  }

  async setChainStatus(status: ChainStatusRecord): Promise<void> {
    await this.prisma.chainStatus.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        integrity: status.status,
        headHash: status.headHash,
        count: status.count,
        lastVerifiedAt: status.lastVerifiedAt ? new Date(status.lastVerifiedAt) : undefined,
        brokenAt: status.brokenAt as unknown as Prisma.InputJsonValue,
      },
      update: {
        integrity: status.status,
        headHash: status.headHash,
        count: status.count,
        lastVerifiedAt: status.lastVerifiedAt ? new Date(status.lastVerifiedAt) : undefined,
        brokenAt: status.brokenAt as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async getChainStatus(): Promise<ChainStatusRecord> {
    const status = await this.prisma.chainStatus.findUnique({ where: { id: 1 } });
    return status
      ? {
          status: status.integrity,
          headHash: status.headHash,
          count: status.count,
          ...(status.lastVerifiedAt
            ? { lastVerifiedAt: status.lastVerifiedAt.toISOString() }
            : {}),
          ...(status.brokenAt ? { brokenAt: status.brokenAt as never } : {}),
        }
      : { status: "UNVERIFIED", headHash: `sha256:${"0".repeat(64)}`, count: 0 };
  }

  async addAlert(alert: AlertRecord): Promise<void> {
    await this.prisma.alert.create({
      data: {
        id: alert.id,
        type: alert.type,
        receiptId: alert.receiptId,
        chainIndex: alert.chainIndex,
        reason: alert.reason,
        ruleId: alert.ruleId,
        message: alert.message,
        observed: alert.observed,
        threshold: alert.threshold,
        createdAt: new Date(alert.createdAt),
      },
    });
  }

  async listAlerts(): Promise<AlertRecord[]> {
    return (await this.prisma.alert.findMany({ orderBy: { createdAt: "desc" } })).map(
      (alert) => ({
        ...alert,
        type: alert.type as "TAMPER" | "THRESHOLD",
        createdAt: alert.createdAt.toISOString(),
        receiptId: alert.receiptId ?? undefined,
        chainIndex: alert.chainIndex ?? undefined,
        reason: alert.reason ?? undefined,
        ruleId: alert.ruleId ?? undefined,
        observed: alert.observed ?? undefined,
        threshold: alert.threshold ?? undefined,
      }),
    );
  }

  private toReceipt(result: Awaited<ReturnType<PrismaClient["receipt"]["findUnique"]>> & {}): Receipt {
    return {
      version: "1.0",
      id: result.id,
      chainIndex: result.chainIndex,
      agentId: result.agentId,
      agentName: result.agentName,
      action: result.action as Receipt["action"],
      resource: result.resource,
      inputHash: result.inputHash,
      outputHash: result.outputHash,
      riskLevel: result.riskLevel,
      timestamp: result.timestamp.toISOString(),
      prevHash: result.prevHash,
      sessionId: result.sessionId,
      metadata: result.metadata as unknown as Receipt["metadata"],
      hash: result.hash,
      signature: result.signature,
    };
  }
}

export function normalizePrismaWriteError(error: unknown): Error {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const target = Array.isArray(error.meta?.target)
      ? error.meta.target.map(String)
      : [String(error.meta?.target ?? "")];
    if (target.some((field) => field.includes("hash"))) {
      return new Error("DUPLICATE_HASH");
    }
    if (target.some((field) => field.includes("id"))) {
      return new Error("DUPLICATE_RECEIPT");
    }
    if (target.some((field) => field.includes("chainIndex"))) {
      return new Error("INDEX_CONFLICT");
    }
    return new Error("DUPLICATE_RECEIPT");
  }
  return error instanceof Error ? error : new Error("DATABASE_WRITE_FAILED");
}
