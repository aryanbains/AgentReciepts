import type {
  CompletionClient,
  Message,
  ToolCall,
  ToolDefinition,
} from "./types.js";

export class ScriptedClient implements CompletionClient {
  async complete(messages: Message[], _tools: ToolDefinition[]): Promise<Message> {
    const ticket = messages.find((message) => message.role === "user")?.content ?? "";
    const completed = messages.filter((message) => message.role === "tool").length;
    const sequence = chooseSequence(ticket);
    const next = sequence[completed];
    if (!next) {
      return { role: "assistant", content: "Ticket resolved and fully audited." };
    }
    return {
      role: "assistant",
      content: null,
      tool_calls: [call(next.name, next.args)],
    };
  }
}

function chooseSequence(ticket: string) {
  const lower = ticket.toLowerCase();
  if (lower.includes("refund")) {
    return [
      { name: "read_customer_record", args: { customerId: "cus_001" } },
      {
        name: "call_billing_api",
        args: { customerId: "cus_001", amount: 125, approved: true },
      },
      {
        name: "send_email",
        args: { to: "customer@example.com", subject: "Refund issued", body: "Your refund is on the way." },
      },
      { name: "write_memory", args: { note: "Refund completed." } },
    ];
  }
  if (lower.includes("approval") || lower.includes("fraud")) {
    return [
      { name: "read_customer_record", args: { customerId: "cus_002" } },
      { name: "escalate_to_human", args: { reason: "Manual review required" } },
    ];
  }
  return [
    { name: "search_knowledge_base", args: { query: ticket } },
    { name: "read_customer_record", args: { customerId: "cus_003" } },
  ];
}

function call(name: string, args: Record<string, unknown>): ToolCall {
  return {
    id: crypto.randomUUID(),
    type: "function",
    function: { name, arguments: JSON.stringify(args) },
  };
}
