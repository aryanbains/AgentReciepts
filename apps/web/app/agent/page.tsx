"use client";

import {
  ArrowUp,
  Bot,
  CheckCircle2,
  Cpu,
  LoaderCircle,
  Terminal,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ReceiptCard } from "../../components/receipt-card";
import { Button } from "../../components/ui/button";
import { runAgent, type AgentRunResult } from "../../lib/agent-api";
import { useLiveStore } from "../../lib/store";

const examples = [
  "Customer ID cus_001 needs the current order status. Inspect the account and knowledge base, then resolve it.",
  "Customer cus_001 has an approved $125 refund request for a damaged item. Complete the required actions.",
  "Customer cus_002 reports possible account fraud. Investigate carefully and escalate when appropriate.",
];

export default function AgentConsolePage() {
  const [prompt, setPrompt] = useState(examples[0]!);
  const [sessionId, setSessionId] = useState<string>();
  const [result, setResult] = useState<AgentRunResult>();
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);
  const receipts = useLiveStore((state) => state.receipts);
  const runReceipts = useMemo(
    () =>
      sessionId
        ? receipts.filter((receipt) => receipt.sessionId === sessionId)
        : [],
    [receipts, sessionId],
  );

  async function submit() {
    if (!prompt.trim() || running) return;
    const nextSession = crypto.randomUUID();
    setSessionId(nextSession);
    setResult(undefined);
    setError(undefined);
    setRunning(true);
    try {
      setResult(await runAgent(prompt.trim(), nextSession));
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="page agent-console-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">AGENT WORKSPACE</span>
          <h1>Prompt a real agent</h1>
          <p>
            DeepSeek plans the work, executes tools, and signs every action into
            the live receipt chain.
          </p>
        </div>
        <div className="agent-model-chip">
          <Cpu size={15} />
          deepseek/deepseek-v4-flash
        </div>
      </header>

      <div className="agent-console-grid">
        <section className="agent-chat-panel">
          <div className="console-window-bar">
            <span><Bot size={15} /> Support Triage Agent</span>
            <span className={running ? "agent-run-state running" : "agent-run-state"}>
              {running ? <LoaderCircle size={13} /> : <CheckCircle2 size={13} />}
              {running ? "Executing" : "Ready"}
            </span>
          </div>

          <div className="agent-transcript">
            {!result && !running && !error && (
              <div className="agent-welcome">
                <div className="agent-orb"><Bot size={25} /></div>
                <h2>What should the agent do?</h2>
                <p>
                  Give it a support task. Tool calls will become signed receipts
                  and appear here and on the Live page.
                </p>
              </div>
            )}

            {(running || result || error) && (
              <>
                <div className="chat-message user-message">
                  <span>You</span>
                  <p>{prompt}</p>
                </div>
                {running && (
                  <div className="agent-progress">
                    <LoaderCircle size={16} />
                    <div>
                      <strong>Agent is working</strong>
                      <p>
                        {runReceipts.length
                          ? `${runReceipts.length} tool action${runReceipts.length === 1 ? "" : "s"} signed so far`
                          : "DeepSeek is planning the next action"}
                      </p>
                    </div>
                  </div>
                )}
                {result && (
                  <div className="chat-message assistant-message">
                    <span>Agent</span>
                    <p>{result.answer}</p>
                    <small>{result.model} · session {result.sessionId.slice(0, 8)}</small>
                  </div>
                )}
                {error && (
                  <div className="agent-error">
                    <strong>Run failed</strong>
                    <p>{error}</p>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="prompt-composer">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  void submit();
                }
              }}
              placeholder="Describe a task for the agent…"
              rows={4}
            />
            <div className="composer-footer">
              <span>Ctrl + Enter to run</span>
              <Button onClick={() => void submit()} disabled={running || !prompt.trim()}>
                {running ? <LoaderCircle size={15} /> : <ArrowUp size={15} />}
                Run agent
              </Button>
            </div>
          </div>
        </section>

        <aside className="agent-run-panel">
          <div className="run-panel-section">
            <h2><Wrench size={15} /> Live tool trail</h2>
            <p>Receipts stream here while the agent executes.</p>
          </div>
          <div className="agent-receipt-stream">
            {runReceipts.length === 0 ? (
              <div className="run-empty">
                <Terminal size={20} />
                <span>No tool actions yet</span>
              </div>
            ) : (
              [...runReceipts]
                .reverse()
                .map((receipt) => (
                  <ReceiptCard key={receipt.id} receipt={receipt} />
                ))
            )}
          </div>
          <div className="example-prompts">
            <h3>Example tasks</h3>
            {examples.map((example) => (
              <button key={example} onClick={() => setPrompt(example)}>
                {example}
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
