import { GENESIS_HASH, type Receipt, type VerificationFailure } from "@agent-receipts/sdk";

export interface AgentRecord {
  id: string;
  name: string;
  publicKey: string;
  createdAt: string;
}

export interface ChainStatusRecord {
  status: "INTACT" | "COMPROMISED" | "UNVERIFIED";
  headHash: string;
  count: number;
  lastVerifiedAt?: string;
  brokenAt?: VerificationFailure;
}

export interface AlertRecord {
  id: string;
  type: "TAMPER" | "THRESHOLD";
  createdAt: string;
  message: string;
  receiptId?: string;
  chainIndex?: number;
  reason?: string;
  ruleId?: string;
  observed?: number;
  threshold?: number;
}

export interface ReceiptFilters {
  agentId?: string;
  action?: string;
  riskLevel?: string;
  sessionId?: string;
  from?: string;
  to?: string;
}

export interface ReceiptStore {
  upsertAgent(agent: Omit<AgentRecord, "createdAt">): Promise<AgentRecord>;
  getAgent(id: string): Promise<AgentRecord | undefined>;
  listAgents(): Promise<AgentRecord[]>;
  appendReceipt(receipt: Receipt): Promise<void>;
  getReceipt(id: string): Promise<Receipt | undefined>;
  listReceipts(filters?: ReceiptFilters): Promise<Receipt[]>;
  setChainStatus(status: ChainStatusRecord): Promise<void>;
  getChainStatus(): Promise<ChainStatusRecord>;
  addAlert(alert: AlertRecord): Promise<void>;
  listAlerts(): Promise<AlertRecord[]>;
}

export class MemoryReceiptStore implements ReceiptStore {
  private readonly agents = new Map<string, AgentRecord>();
  private readonly receipts: Receipt[] = [];
  private readonly alerts: AlertRecord[] = [];
  private status: ChainStatusRecord = {
    status: "UNVERIFIED",
    headHash: GENESIS_HASH,
    count: 0,
  };

  async upsertAgent(agent: Omit<AgentRecord, "createdAt">): Promise<AgentRecord> {
    const existing = this.agents.get(agent.id);
    if (existing && existing.publicKey !== agent.publicKey) {
      throw new Error("AGENT_KEY_CONFLICT");
    }
    const record = existing ?? { ...agent, createdAt: new Date().toISOString() };
    this.agents.set(agent.id, record);
    return structuredClone(record);
  }

  async getAgent(id: string): Promise<AgentRecord | undefined> {
    const agent = this.agents.get(id);
    return agent ? structuredClone(agent) : undefined;
  }

  async listAgents(): Promise<AgentRecord[]> {
    return structuredClone([...this.agents.values()]);
  }

  async appendReceipt(receipt: Receipt): Promise<void> {
    if (this.receipts.some((candidate) => candidate.id === receipt.id)) {
      throw new Error("DUPLICATE_RECEIPT");
    }
    if (this.receipts.some((candidate) => candidate.hash === receipt.hash)) {
      throw new Error("DUPLICATE_HASH");
    }
    this.receipts.push(structuredClone(receipt));
  }

  async getReceipt(id: string): Promise<Receipt | undefined> {
    const receipt = this.receipts.find((candidate) => candidate.id === id);
    return receipt ? structuredClone(receipt) : undefined;
  }

  async listReceipts(filters: ReceiptFilters = {}): Promise<Receipt[]> {
    return structuredClone(
      this.receipts.filter((receipt) => {
        if (filters.agentId && receipt.agentId !== filters.agentId) return false;
        if (filters.action && receipt.action !== filters.action) return false;
        if (filters.riskLevel && receipt.riskLevel !== filters.riskLevel) return false;
        if (filters.sessionId && receipt.sessionId !== filters.sessionId) return false;
        if (filters.from && receipt.timestamp < filters.from) return false;
        if (filters.to && receipt.timestamp > filters.to) return false;
        return true;
      }),
    );
  }

  async setChainStatus(status: ChainStatusRecord): Promise<void> {
    this.status = structuredClone(status);
  }

  async getChainStatus(): Promise<ChainStatusRecord> {
    return structuredClone(this.status);
  }

  async addAlert(alert: AlertRecord): Promise<void> {
    this.alerts.unshift(structuredClone(alert));
  }

  async listAlerts(): Promise<AlertRecord[]> {
    return structuredClone(this.alerts);
  }

  async unsafeMutateReceipt(index: number, patch: Partial<Receipt>): Promise<void> {
    const receipt = this.receipts[index];
    if (!receipt) throw new Error("Receipt not found");
    this.receipts[index] = { ...receipt, ...structuredClone(patch) };
  }
}
