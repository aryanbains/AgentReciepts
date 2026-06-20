export const ACTION_TYPES = [
  "DB_READ",
  "DB_WRITE",
  "API_CALL",
  "EMAIL_SEND",
  "MEMORY_WRITE",
  "HUMAN_ESCALATION",
  "FILE_READ",
  "FILE_WRITE",
  "CUSTOM",
] as const;

export const RISK_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export type ActionType = (typeof ACTION_TYPES)[number];
export type RiskLevel = (typeof RISK_LEVELS)[number];
export type ChainIntegrity = "INTACT" | "COMPROMISED" | "UNVERIFIED";

export interface ReceiptMetadata {
  durationMs: number;
  confidence?: number;
  humanApproved: boolean;
  policyVersion: string;
  labels?: Record<string, string>;
}

export interface UnsignedReceipt {
  version: "1.0";
  id: string;
  chainIndex: number;
  agentId: string;
  agentName: string;
  action: ActionType;
  resource: string;
  inputHash: string;
  outputHash: string;
  riskLevel: RiskLevel;
  timestamp: string;
  prevHash: string;
  sessionId: string;
  metadata: ReceiptMetadata;
}

export interface Receipt extends UnsignedReceipt {
  hash: string;
  signature: string;
}

export interface LogAction {
  action: ActionType;
  resource: string;
  input?: unknown;
  output?: unknown;
  riskLevel?: RiskLevel;
  sessionId: string;
  durationMs?: number;
  confidence?: number;
  humanApproved?: boolean;
  policyVersion?: string;
  labels?: Record<string, string>;
  timestamp?: string;
}

export interface ChainHead {
  chainIndex: number;
  headHash: string;
  count: number;
}

export interface VerificationFailure {
  receiptId: string;
  chainIndex: number;
  reason:
    | "INVALID_HASH"
    | "INVALID_SIGNATURE"
    | "HASH_CHAIN_BROKEN"
    | "INDEX_GAP"
    | "UNKNOWN_AGENT";
}

export interface VerificationResult {
  valid: boolean;
  count: number;
  headHash: string;
  brokenAt?: VerificationFailure;
}

export interface AgentRegistration {
  agentId: string;
  agentName: string;
  publicKey: string;
}

export interface ReceiptTransport {
  registerAgent(registration: AgentRegistration): Promise<void>;
  getChainHead(): Promise<ChainHead>;
  ingest(receipt: Receipt): Promise<Receipt>;
  listReceipts(): Promise<Receipt[]>;
  verifyChain(): Promise<VerificationResult>;
  exportAudit(format: "json" | "csv"): Promise<string>;
}

export interface StorageAdapter {
  append(receipt: Receipt): Promise<void>;
  list(): Promise<Receipt[]>;
  clear?(): Promise<void>;
}
