import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { AgentReceipts, HttpTransport, generateKeyPair } from "@agent-receipts/sdk";
import { afterEach, describe, expect, it } from "vitest";
import { buildServer } from "./app.js";

const enabled = process.env.RUN_PYTHON_INTEROP === "1";

describe.skipIf(!enabled)("live TypeScript/Python interoperability", () => {
  let close: (() => Promise<void>) | undefined;

  afterEach(async () => {
    await close?.();
  });

  it("accepts a chain written by both SDKs", async () => {
    const server = await buildServer({ apiKey: "interop-key" });
    const address = await server.app.listen({ host: "127.0.0.1", port: 0 });
    close = () => server.app.close();
    const keys = generateKeyPair();
    const sdk = new AgentReceipts({
      agentId: "shared-agent",
      agentName: "Shared Agent",
      privateKey: keys.privateKey,
      transport: new HttpTransport(address, "interop-key"),
    });
    await sdk.log({
      action: "DB_READ",
      resource: "orders.table",
      input: { orderId: "ord-1" },
      output: { status: "shipped" },
      sessionId: "interop",
    });

    const script = resolve(
      process.cwd(),
      "../../packages/python-sdk/tests/live_client.py",
    );
    const command = process.platform === "win32" ? "py" : "python3";
    const args = process.platform === "win32" ? ["-3.14", script] : [script];
    const result = await runChild(command, args, {
      ...process.env,
      AGENT_RECEIPTS_URL: address,
      AGENT_RECEIPTS_API_KEY: "interop-key",
      AGENT_PRIVATE_KEY: keys.privateKey,
    });
    expect(result.code, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ chainIndex: 1 });
    expect(await sdk.verifyChain()).toMatchObject({ valid: true, count: 2 });
  });
});

function runChild(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolveResult, reject) => {
    const child = spawn(command, args, { env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk) => (stderr += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolveResult({ code, stdout, stderr }));
  });
}
