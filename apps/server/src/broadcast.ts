import type { RedisClientType } from "redis";
import type { Server as SocketServer } from "socket.io";

export interface Broadcaster {
  publish(event: string, payload: unknown): Promise<void>;
  close(): Promise<void>;
}

export class SocketBroadcaster implements Broadcaster {
  constructor(private readonly io: SocketServer) {}

  async publish(event: string, payload: unknown): Promise<void> {
    this.io.emit(event, payload);
  }

  async close(): Promise<void> {}
}

export class RedisSocketBroadcaster implements Broadcaster {
  private constructor(
    private readonly io: SocketServer,
    private readonly publisher: RedisClientType,
    private readonly subscriber: RedisClientType,
    private readonly channel: string,
  ) {}

  static async create(
    io: SocketServer,
    publisher: RedisClientType,
    subscriber: RedisClientType,
    channel = "agent-receipts:events",
  ): Promise<RedisSocketBroadcaster> {
    const instance = new RedisSocketBroadcaster(io, publisher, subscriber, channel);
    await Promise.all([publisher.connect(), subscriber.connect()]);
    await subscriber.subscribe(channel, (message) => {
      const envelope = JSON.parse(message) as { event: string; payload: unknown };
      io.emit(envelope.event, envelope.payload);
    });
    return instance;
  }

  async publish(event: string, payload: unknown): Promise<void> {
    await this.publisher.publish(this.channel, JSON.stringify({ event, payload }));
  }

  async close(): Promise<void> {
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }
}
