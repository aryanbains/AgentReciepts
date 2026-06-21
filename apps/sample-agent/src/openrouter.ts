import type { CompletionClient, Message, ToolDefinition } from "./types.js";

export class OpenRouterClient implements CompletionClient {
  constructor(
    private readonly apiKey: string,
    private readonly model = "~openai/gpt-latest",
  ) {}

  async complete(messages: Message[], tools: ToolDefinition[]): Promise<Message> {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-OpenRouter-Title": "AgentReceipts Support Agent",
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        tools,
        tool_choice: "auto",
        temperature: 0,
      }),
    });
    if (!response.ok) {
      throw new Error(`OpenRouter ${response.status}: ${await response.text()}`);
    }
    const body = (await response.json()) as {
      choices?: Array<{ message: Message }>;
      error?: { message: string };
    };
    const message = body.choices?.[0]?.message;
    if (!message) throw new Error(body.error?.message ?? "OpenRouter returned no message");
    return message;
  }
}
