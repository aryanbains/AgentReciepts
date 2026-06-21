# AgentReceipts + AgentReceiptsLive

An open, cryptographically verifiable audit trail for AI-agent actions.

## Quick start

```sh
pnpm install
cp .env.example .env # PowerShell: Copy-Item .env.example .env
pnpm test:phase1
pnpm dev
```

The API starts on `http://127.0.0.1:4000` and the dashboard on
`http://localhost:3000`. Both REST and Socket.io use the development token in
`.env.example`; the dashboard receives the matching
`NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY`. Do not use a browser-exposed shared token
as production authentication.

## Demo

With the server running, generate a representative chain without credentials:

```sh
pnpm --filter @agent-receipts/sample-agent agent
```

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` to run the same tool loop with
a live model. Set `AGENT_MODE=scripted` for deterministic offline runs,
`AGENT_MODE=openrouter` to require a live key, or leave it at `auto`. Enable
`ENABLE_CHAOS=true` only in a demo environment, then call
`POST /v1/dev/tamper` to demonstrate continuous compromise detection.

The browser Agent Console is available at `http://localhost:3000/agent`.
`pnpm dev` starts the API, dashboard, and interactive agent service together.
Prompts entered in the console execute through the configured model and their
tool receipts stream into both the console and Live dashboard.

## Production adapters

Set `STORE_DRIVER=postgres`, provide `DATABASE_URL`, then run:

```sh
pnpm --filter @agent-receipts/server prisma:migrate
```

The repository includes the initial migration required by `migrate deploy`.
Providing `REDIS_URL` enables
cross-instance event fan-out; without it, Socket.io broadcasts within one
server process.

## Tests

`pnpm verify`, `pnpm test:python`, and `pnpm test:interop` are cross-platform.
The Python runner discovers `python3`, `python`, or the Windows `py` launcher.

## Workspace

- `packages/sdk`: protocol, crypto, TypeScript SDK, transports and adapters
- `packages/python-sdk`: interoperable Python SDK
- `apps/server`: Fastify ingestion, verification, alerts and audit exports
- `apps/web`: Next.js live dashboard
- `apps/sample-agent`: OpenRouter support-triage agent
- `spec`: normative protocol and event contracts

## Security model

Receipts use deterministic JSON, SHA-256, Ed25519 signatures and an append-only
hash chain. Sensitive action input/output are represented by hashes, not raw
values. See `spec/agent-receipts-v1.md`.
