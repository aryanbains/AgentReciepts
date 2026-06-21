# AgentReceipts + AgentReceiptsLive

An open, cryptographically verifiable audit trail for AI-agent actions.

## Quick start

```powershell
pnpm install
Copy-Item .env.example .env
pnpm test:phase1
pnpm dev
```

The API starts on `http://127.0.0.1:4000` and the dashboard on
`http://localhost:3000`. The default development store is in-memory, so
PostgreSQL and Redis are optional locally. Copy `.env.example` to `.env` to
enable production adapters or the OpenRouter sample agent.

## Demo

With the server running, generate a representative chain without credentials:

```powershell
pnpm --filter @agent-receipts/sample-agent dev
```

Set `OPENROUTER_API_KEY` to run the same tool loop with a live model. Enable
`ENABLE_CHAOS=true` only in a demo environment, then call
`POST /v1/dev/tamper` to demonstrate continuous compromise detection.

## Production adapters

Set `STORE_DRIVER=postgres`, run `pnpm --filter @agent-receipts/server
prisma:migrate`, and provide `DATABASE_URL`. Providing `REDIS_URL` enables
cross-instance event fan-out; without it, Socket.io broadcasts within one
server process.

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
