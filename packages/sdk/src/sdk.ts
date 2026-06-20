import { hashValue, publicKeyFromPrivate, signReceipt } from "./crypto.js";
import { classifyRisk } from "./risk.js";
import { MemoryStorageAdapter } from "./storage.js";
import type {
  LogAction,
  Receipt,
  ReceiptTransport,
  StorageAdapter,
  VerificationResult,
} from "./types.js";

export interface AgentReceiptsOptions {
  agentId: string;
  agentName: string;
  privateKey: string;
  transport: ReceiptTransport;
  storage?: StorageAdapter;
}

export class AgentReceipts {
  private readonly storage: StorageAdapter;
  private queue: Promise<unknown> = Promise.resolve();
  private registered = false;

  constructor(private readonly options: AgentReceiptsOptions) {
    this.storage = options.storage ?? new MemoryStorageAdapter();
  }

  async register(): Promise<void> {
    if (this.registered) return;
    await this.options.transport.registerAgent({
      agentId: this.options.agentId,
      agentName: this.options.agentName,
      publicKey: publicKeyFromPrivate(this.options.privateKey),
    });
    this.registered = true;
  }

  log(action: LogAction): Promise<Receipt> {
    const operation = this.queue.then(async () => {
      await this.register();
      const head = await this.options.transport.getChainHead();
      const unsigned = {
        version: "1.0" as const,
        id: crypto.randomUUID(),
        chainIndex: head.chainIndex + 1,
        agentId: this.options.agentId,
        agentName: this.options.agentName,
        action: action.action,
        resource: action.resource,
        inputHash: await hashValue(action.input ?? null),
        outputHash: await hashValue(action.output ?? null),
        riskLevel: action.riskLevel ?? classifyRisk(action.action, action.resource),
        timestamp: action.timestamp ?? new Date().toISOString(),
        prevHash: head.headHash,
        sessionId: action.sessionId,
        metadata: {
          durationMs: action.durationMs ?? 0,
          ...(action.confidence === undefined ? {} : { confidence: action.confidence }),
          humanApproved: action.humanApproved ?? false,
          policyVersion: action.policyVersion ?? "risk-v1",
          ...(action.labels ? { labels: action.labels } : {}),
        },
      };
      const receipt = await signReceipt(unsigned, this.options.privateKey);
      const accepted = await this.options.transport.ingest(receipt);
      await this.storage.append(accepted);
      return accepted;
    });
    this.queue = operation.catch(() => undefined);
    return operation;
  }

  verifyChain(): Promise<VerificationResult> {
    return this.options.transport.verifyChain();
  }

  exportAudit(format: "json" | "csv" = "json"): Promise<string> {
    return this.options.transport.exportAudit(format);
  }

  localReceipts(): Promise<Receipt[]> {
    return this.storage.list();
  }
}
