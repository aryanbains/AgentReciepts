import type {
  ChainIntegrity,
  Receipt,
  VerificationFailure,
} from "@agent-receipts/sdk";

export interface ChainStatus {
  status: ChainIntegrity;
  headHash: string;
  count: number;
  lastVerifiedAt?: string;
  brokenAt?: VerificationFailure;
}

export interface Alert {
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

export interface AgentSummary {
  id: string;
  name: string;
  publicKey: string;
  createdAt: string;
  actionCount: number;
  risk: Record<Receipt["riskLevel"], number>;
}

export interface Stats {
  total: number;
  risk: Record<Receipt["riskLevel"], number>;
  actions: Record<string, number>;
  agents: Record<string, number>;
  recent: Receipt[];
}
