import type {
  AgentRegistration,
  ChainHead,
  Receipt,
  ReceiptTransport,
  VerificationResult,
} from "./types.js";

export class HttpTransport implements ReceiptTransport {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey?: string,
  ) {}

  private async request(path: string, init?: RequestInit): Promise<Response> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "content-type": "application/json" } : {}),
        ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
        ...init?.headers,
      },
    });
    if (!response.ok) {
      throw new Error(`AgentReceipts server ${response.status}: ${await response.text()}`);
    }
    return response;
  }

  async registerAgent(registration: AgentRegistration): Promise<void> {
    await this.request("/v1/agents", {
      method: "POST",
      body: JSON.stringify(registration),
    });
  }

  async getChainHead(): Promise<ChainHead> {
    return (await (await this.request("/v1/chain/head")).json()) as ChainHead;
  }

  async ingest(receipt: Receipt): Promise<Receipt> {
    return (await (
      await this.request("/v1/receipts", {
        method: "POST",
        body: JSON.stringify(receipt),
      })
    ).json()) as Receipt;
  }

  async listReceipts(): Promise<Receipt[]> {
    const body = (await (await this.request("/v1/receipts?limit=10000")).json()) as {
      receipts: Receipt[];
    };
    return body.receipts;
  }

  async verifyChain(): Promise<VerificationResult> {
    return (await (
      await this.request("/v1/chain/verify", { method: "POST" })
    ).json()) as VerificationResult;
  }

  async exportAudit(format: "json" | "csv"): Promise<string> {
    return (await this.request(`/v1/audit/export?format=${format}`)).text();
  }
}
