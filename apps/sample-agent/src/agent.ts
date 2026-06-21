import type { AgentReceipts, Receipt } from "@agent-receipts/sdk";
import { executeTool, toolDefinitions } from "./tools.js";
import type { CompletionClient, Message } from "./types.js";

const SYSTEM_PROMPT = `You are a careful customer-support triage agent.
Use tools to investigate and resolve the ticket. Never issue a refund without
explicit approval. Minimize personal-data access and escalate uncertain cases.`;

export type AgentRunEvent =
  | { type: "thinking"; turn: number }
  | { type: "tool_start"; tool: string; arguments: Record<string, unknown> }
  | {
      type: "tool_complete";
      tool: string;
      receipt: Receipt;
      output: unknown;
    }
  | { type: "complete"; answer: string };

export class SupportAgent {
  constructor(
    private readonly client: CompletionClient,
    private readonly receipts: Pick<AgentReceipts, "log">,
  ) {}

  async run(
    ticket: string,
    sessionId: string = crypto.randomUUID(),
    onEvent?: (event: AgentRunEvent) => void | Promise<void>,
  ) {
    const messages: Message[] = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: ticket },
    ];
    const emitted: Receipt[] = [];

    for (let turn = 0; turn < 12; turn += 1) {
      await onEvent?.({ type: "thinking", turn });
      const response = await this.client.complete(messages, toolDefinitions);
      messages.push(response);
      if (!response.tool_calls?.length) {
        await onEvent?.({ type: "complete", answer: response.content ?? "" });
        return { answer: response.content ?? "", sessionId, receipts: emitted };
      }
      for (const call of response.tool_calls) {
        const args = JSON.parse(call.function.arguments) as Record<string, unknown>;
        await onEvent?.({
          type: "tool_start",
          tool: call.function.name,
          arguments: args,
        });
        const started = performance.now();
        const execution = await executeTool(call.function.name, args);
        const receipt = await this.receipts.log({
          action: execution.action,
          resource: execution.resource,
          input: args,
          output: execution.output,
          sessionId,
          durationMs: Math.round(performance.now() - started),
          confidence: 0.93,
          humanApproved: execution.humanApproved,
          labels: { tool: call.function.name },
        });
        emitted.push(receipt);
        await onEvent?.({
          type: "tool_complete",
          tool: call.function.name,
          receipt,
          output: execution.output,
        });
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(execution.output),
        });
      }
    }
    throw new Error("Agent exceeded the 12-turn safety limit");
  }
}
