import type { Receipt, StorageAdapter } from "./types.js";

export class MemoryStorageAdapter implements StorageAdapter {
  private readonly receipts: Receipt[] = [];

  async append(receipt: Receipt): Promise<void> {
    this.receipts.push(structuredClone(receipt));
  }

  async list(): Promise<Receipt[]> {
    return structuredClone(this.receipts);
  }

  async clear(): Promise<void> {
    this.receipts.length = 0;
  }
}

export class RedisStorageAdapter implements StorageAdapter {
  constructor(
    private readonly client: {
      rPush(key: string, value: string): Promise<unknown>;
      lRange(key: string, start: number, stop: number): Promise<string[]>;
    },
    private readonly key = "agent-receipts:sdk",
  ) {}

  async append(receipt: Receipt): Promise<void> {
    await this.client.rPush(this.key, JSON.stringify(receipt));
  }

  async list(): Promise<Receipt[]> {
    return (await this.client.lRange(this.key, 0, -1)).map(
      (value) => JSON.parse(value) as Receipt,
    );
  }
}

export class PostgresStorageAdapter implements StorageAdapter {
  constructor(
    private readonly client: {
      receipt: {
        create(args: { data: object }): Promise<unknown>;
        findMany(args: { orderBy: { chainIndex: "asc" } }): Promise<unknown[]>;
      };
    },
  ) {}

  async append(receipt: Receipt): Promise<void> {
    await this.client.receipt.create({ data: receipt });
  }

  async list(): Promise<Receipt[]> {
    return (await this.client.receipt.findMany({
      orderBy: { chainIndex: "asc" },
    })) as unknown as Receipt[];
  }
}
