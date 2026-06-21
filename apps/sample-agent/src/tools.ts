import type { ActionType } from "@agent-receipts/sdk";
import type { ToolDefinition } from "./types.js";

export interface ToolExecution {
  action: ActionType;
  resource: string;
  output: unknown;
  humanApproved?: boolean;
}

export const toolDefinitions: ToolDefinition[] = [
  definition("read_customer_record", "Read a customer support profile", {
    customerId: { type: "string" },
  }),
  definition("search_knowledge_base", "Search support documentation", {
    query: { type: "string" },
  }),
  definition("call_billing_api", "Issue an approved customer refund", {
    customerId: { type: "string" },
    amount: { type: "number" },
    approved: { type: "boolean" },
  }),
  definition("send_email", "Send an email to the customer", {
    to: { type: "string" },
    subject: { type: "string" },
    body: { type: "string" },
  }),
  definition("write_memory", "Save a support-session note", {
    note: { type: "string" },
  }),
  definition("escalate_to_human", "Escalate a ticket for human approval", {
    reason: { type: "string" },
  }),
];

function definition(
  name: string,
  description: string,
  properties: Record<string, unknown>,
): ToolDefinition {
  return {
    type: "function",
    function: {
      name,
      description,
      parameters: {
        type: "object",
        properties,
        required: Object.keys(properties),
        additionalProperties: false,
      },
    },
  };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
): Promise<ToolExecution> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  switch (name) {
    case "read_customer_record":
      return {
        action: "DB_READ",
        resource: "users_pii.table",
        output: { customerId: args.customerId, tier: "gold", region: "US" },
      };
    case "search_knowledge_base":
      return {
        action: "DB_READ",
        resource: "knowledge_base.articles",
        output: { articles: ["refund-policy", "shipping-status"] },
      };
    case "call_billing_api":
      if (args.approved !== true) throw new Error("Refund requires explicit approval");
      return {
        action: "API_CALL",
        resource: "billing.refund",
        output: { refundId: "rf_demo_001", status: "accepted" },
        humanApproved: true,
      };
    case "send_email":
      return {
        action: "EMAIL_SEND",
        resource: "external.customer.email",
        output: { messageId: "msg_demo_001", delivered: true },
      };
    case "write_memory":
      return {
        action: "MEMORY_WRITE",
        resource: "support.memory",
        output: { stored: true },
      };
    case "escalate_to_human":
      return {
        action: "HUMAN_ESCALATION",
        resource: "support.approval_queue",
        output: { escalationId: "esc_demo_001", status: "pending" },
      };
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}
