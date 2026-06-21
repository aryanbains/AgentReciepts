# AgentReceipts + AgentReceiptsLive

Cryptographically signed, hash-chained, real-time audit trails for AI-agent
actions.

AgentReceipts is an open receipt format and SDK for proving what an AI agent
did. AgentReceiptsLive is the monitoring product built on top of that format:
it ingests receipts, verifies the chain, streams activity to a dashboard,
detects tampering, raises risk alerts, and exports auditor-friendly evidence.

> The LLM integration, Ed25519 signatures, SHA-256 hashes, Neon/PostgreSQL
> persistence, chain verification, realtime events, alerts, and audit exports
> are implemented. The sample support agent's customer, knowledge-base,
> billing, email, memory, and escalation tools are currently simulated demo
> handlers. See [What is real and what is simulated?](#what-is-real-and-what-is-simulated).

## Contents

- [Why AgentReceipts exists](#why-agentreceipts-exists)
- [What the repository includes](#what-the-repository-includes)
- [What is real and what is simulated?](#what-is-real-and-what-is-simulated)
- [System architecture](#system-architecture)
- [How a prompt becomes an audit trail](#how-a-prompt-becomes-an-audit-trail)
- [Trust and cryptography](#trust-and-cryptography)
- [Quick start](#quick-start)
- [Using the browser Agent Console](#using-the-browser-agent-console)
- [Dashboard pages](#dashboard-pages)
- [Configuration](#configuration)
- [Development modes](#development-modes)
- [Receipt protocol](#receipt-protocol)
- [Risk classification](#risk-classification)
- [API reference](#api-reference)
- [Realtime event contract](#realtime-event-contract)
- [SDK integration](#sdk-integration)
- [Database and migrations](#database-and-migrations)
- [Alerts and tamper detection](#alerts-and-tamper-detection)
- [Audit exports](#audit-exports)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)
- [Repository structure](#repository-structure)
- [Current limitations and roadmap](#current-limitations-and-roadmap)

---

## Why AgentReceipts exists

AI agents increasingly perform actions with real consequences:

- read customer and employee data;
- call financial or operational APIs;
- send emails;
- write to long-term memory;
- change files and databases;
- trigger refunds;
- escalate decisions to humans.

Traditional application logs can describe these events, but they do not
natively prove:

1. which agent produced the record;
2. whether the record was changed later;
3. whether an event was removed from the middle of a sequence;
4. which policy and approval state governed the action;
5. whether another system can independently verify the evidence.

AgentReceipts addresses those gaps with three guarantees:

- **Signed:** every receipt is signed with the agent's Ed25519 private key.
- **Hash-chained:** every receipt references the hash of the previous receipt.
- **Structured:** actions, resources, risks, approvals, timestamps, and proof
  material use a deterministic schema.

AgentReceipts is not a blockchain. There are no tokens, miners, consensus
nodes, or distributed ledgers. It is an append-only, centrally stored log that
remains independently verifiable.

---

## What the repository includes

| Component | Purpose |
| --- | --- |
| TypeScript SDK | Builds, hashes, signs, transports, verifies, and exports receipts |
| Python SDK | Produces byte-compatible receipts and signatures |
| Fastify API | Registers agents, validates ingestion, stores receipts, verifies chains, and exports audits |
| PostgreSQL adapter | Durable receipt, agent, status, and alert storage through Prisma |
| In-memory adapter | Fast local development, tests, and tamper demonstrations |
| Redis broadcaster | Optional cross-instance event fan-out |
| Next.js dashboard | Live monitoring, chain exploration, agent analytics, alerts, and exports |
| Browser Agent Console | Prompts a real OpenRouter model and displays the resulting tool receipts |
| Sample support agent | Tool-calling DeepSeek/OpenRouter agent used as a real receipt producer |
| Protocol specification | Canonical JSON, hash, signature, chain, and privacy rules |
| Automated tests | Crypto, tamper, concurrency, realtime, cross-language, UI-state, and integration tests |

---

## What is real and what is simulated?

This distinction matters.

### Implemented with real infrastructure

- The browser Agent Console sends prompts to the agent service.
- The agent service calls the configured OpenRouter model.
- DeepSeek tool/function calling determines which tools to invoke.
- Every tool execution creates a receipt through the TypeScript SDK.
- Receipt input and output values are canonicalized and hashed.
- Receipts are signed with Ed25519.
- The ingestion API validates signatures, hashes, risk classification, chain
  index, and previous-hash linkage.
- Receipts can be persisted to a real Neon/PostgreSQL database.
- The dashboard receives realtime Socket.io events.
- The server continuously re-verifies the chain.
- JSON and CSV audit exports are generated from verified data.
- The Python and TypeScript SDKs interoperate on the same chain.

### Simulated in the sample support agent

The sample agent's business tools in
[`apps/sample-agent/src/tools.ts`](apps/sample-agent/src/tools.ts) return
deterministic demo data:

| Tool | Current behavior |
| --- | --- |
| `read_customer_record` | Returns a mock Gold-tier US customer |
| `search_knowledge_base` | Returns static article identifiers |
| `call_billing_api` | Returns a mock accepted refund |
| `send_email` | Returns a mock delivered message |
| `write_memory` | Returns a mock stored result |
| `escalate_to_human` | Returns a mock pending escalation |

The current Prisma schema stores the audit system itself. It does not yet
contain customer, order, knowledge article, or billing-domain tables.

To turn the sample into a real support application, replace these handlers with
database queries and production API clients. The receipt integration does not
need to change: wrap the real tool execution and pass its input/output to
`AgentReceipts.log()`.

---

## System architecture

```mermaid
flowchart LR
    U[User] -->|Prompt| WEB[Next.js Dashboard<br/>Agent Console]
    WEB -->|POST /v1/run| AGENT[Fastify Agent Service]
    AGENT -->|Tool-capable request| OR[OpenRouter<br/>DeepSeek V4 Flash]
    OR -->|Tool calls| AGENT
    AGENT --> TOOLS[Support Tools<br/>currently simulated]
    TOOLS --> SDK[AgentReceipts TypeScript SDK]

    SDK -->|Register public key<br/>Get chain head<br/>Ingest receipt| API[Fastify Receipt API]
    API --> VERIFY[Hash + signature + chain validation]
    VERIFY --> STORE[(PostgreSQL / Neon<br/>or in-memory store)]
    VERIFY --> EVENTS[Socket.io broadcaster]
    EVENTS --> WEB

    API -. optional cross-instance fan-out .-> REDIS[(Redis Pub/Sub)]
    WEB -->|Queries, filters, exports| API

    PY[Python Agent / SDK] -->|Compatible receipts| API
```

### Runtime services

| Service | Default URL | Package |
| --- | --- | --- |
| Dashboard | `http://localhost:3000` | `@agent-receipts/web` |
| Receipt API + Socket.io | `http://127.0.0.1:4000` | `@agent-receipts/server` |
| Interactive agent service | `http://127.0.0.1:4100` | `@agent-receipts/sample-agent` |
| PostgreSQL | Configured by `DATABASE_URL` | External or local |
| Redis | Configured by `REDIS_URL` | Optional |

---

## How a prompt becomes an audit trail

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Console as Browser Agent Console
    participant Agent as Agent Service
    participant Model as OpenRouter / DeepSeek
    participant Tool as Tool Handler
    participant SDK as Receipt SDK
    participant API as Receipt API
    participant DB as PostgreSQL
    participant Live as Live Dashboard

    User->>Console: Enter support task
    Console->>Agent: POST /v1/run with prompt + sessionId
    Agent->>Model: Messages + tool definitions
    Model-->>Agent: Tool call
    Agent->>Tool: Execute selected tool
    Tool-->>Agent: Tool output
    Agent->>SDK: log(action, resource, input, output)
    SDK->>API: GET current chain head
    SDK->>SDK: Hash input/output
    SDK->>SDK: Build canonical payload
    SDK->>SDK: SHA-256 + Ed25519 signature
    SDK->>API: POST signed receipt
    API->>API: Validate schema, risk, hash, signature, index, prevHash
    API->>DB: Append receipt
    API-->>Live: receipt:new
    Live-->>User: Render tool receipt
    API-->>SDK: Accepted receipt
    Agent->>Model: Tool result
    Model-->>Agent: Final answer or another tool call
    Agent-->>Console: Answer + receipt set
```

The Agent Console chooses a `sessionId` before starting the run. Realtime
receipts are therefore associated with the console session while the model is
still executing.

---

## Trust and cryptography

### Receipt creation

```mermaid
flowchart TD
    A[Tool action input/output] --> B[Canonical JSON]
    B --> C[SHA-256 inputHash/outputHash]
    C --> D[Unsigned receipt payload]
    H[Current server chain head] --> D
    D --> E[Canonical JSON bytes]
    E --> F[SHA-256 receipt hash]
    F --> G[Ed25519 sign raw hash bytes]
    G --> I[Signed receipt]
    I --> J[Server verification]
    J -->|Valid| K[Append to store]
    J -->|Invalid| L[Reject]
```

### Hash chain

```mermaid
flowchart LR
    G[Genesis prevHash<br/>64 zero bytes] --> R0[Receipt #0<br/>hash H0]
    R0 -->|prevHash = H0| R1[Receipt #1<br/>hash H1]
    R1 -->|prevHash = H1| R2[Receipt #2<br/>hash H2]
    R2 -->|prevHash = H2| R3[Receipt #3<br/>hash H3]

    T[Tamper with receipt #1] -. changes H1 .-> X[Receipt #2 prevHash no longer matches]
    X --> C[Chain becomes COMPROMISED]
```

### What verification proves

For each receipt, verification checks:

1. `chainIndex` is exactly the expected index;
2. `prevHash` equals the recomputed hash of the predecessor;
3. the receipt's stored `hash` equals the SHA-256 hash of its canonical
   unsigned payload;
4. the Ed25519 signature validates against the registered agent public key;
5. the agent exists;
6. the full chain is contiguous.

### What verification does not prove

Cryptographic receipts prove that a registered key signed a specific record and
that the stored chain has not been silently modified without detection. They do
not prove:

- the tool output was truthful;
- the private key was never compromised;
- the upstream model behaved correctly;
- a simulated business tool represents a real-world action;
- the application has achieved a specific compliance certification.

---

## Quick start

### Prerequisites

- Node.js 22 or newer recommended
- pnpm 10
- Python 3.10+ for Python SDK tests
- PostgreSQL for durable mode, or use the in-memory store
- Redis only when cross-instance realtime fan-out is required
- OpenRouter API key only for live-model mode

Verify the main tools:

```sh
node --version
pnpm --version
python3 --version
```

On Windows, the Python launcher can also be used:

```powershell
py -3 --version
```

### 1. Install dependencies

```sh
pnpm install
```

### 2. Create local configuration

macOS/Linux:

```sh
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Never commit `.env`. It is ignored by Git.

### 3. Choose storage

For a zero-dependency local run:

```env
STORE_DRIVER=memory
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/agent_receipts
```

For Neon/PostgreSQL:

```env
STORE_DRIVER=postgres
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
```

Apply committed migrations:

macOS/Linux:

```sh
set -a
. ./.env
set +a
pnpm --filter @agent-receipts/server prisma:migrate
```

PowerShell:

```powershell
Get-Content .env |
  Where-Object { $_ -and -not $_.StartsWith("#") -and $_.Contains("=") } |
  ForEach-Object {
    $name, $value = $_ -split "=", 2
    [Environment]::SetEnvironmentVariable($name, $value, "Process")
  }

pnpm --filter @agent-receipts/server prisma:migrate
```

### 4. Choose agent mode

Deterministic, credential-free demo:

```env
AGENT_MODE=scripted
OPENROUTER_API_KEY=
```

Live OpenRouter model:

```env
AGENT_MODE=openrouter
OPENROUTER_API_KEY=your-openrouter-key
OPENROUTER_MODEL=deepseek/deepseek-v4-flash
```

Automatic selection:

```env
AGENT_MODE=auto
```

`auto` uses OpenRouter when a key exists and the scripted client otherwise.

### 5. Configure a stable signing key

For repeatable agent identity, set:

```env
AGENT_PRIVATE_KEY=ed25519-priv:<64-lowercase-hex-characters>
```

If this value is blank, the sample runtime generates an ephemeral key. A
registered agent ID cannot later register a different public key, so stable
production deployments must persist and protect the private key.

### 6. Start the complete development stack

```sh
pnpm dev
```

This starts:

- the dashboard on port `3000`;
- the receipt API on port `4000`;
- the browser agent service on port `4100`.

Open:

- Agent Console: <http://localhost:3000/agent>
- Live Dashboard: <http://localhost:3000>
- Chain Explorer: <http://localhost:3000/chain>
- Agents: <http://localhost:3000/agents>
- Audit Export: <http://localhost:3000/audit>

The dashboard development server uses Turbopack to avoid stale Webpack HMR
module-table errors after dependency or route changes.

---

## Using the browser Agent Console

1. Open <http://localhost:3000/agent>.
2. Enter a support task.
3. Click **Run agent**, or press `Ctrl + Enter`.
4. The configured model decides which tools to call.
5. The right-side tool trail displays signed receipts for the current session.
6. The same receipts also appear on the **Live** page.
7. Expand any receipt to inspect:
   - receipt ID;
   - receipt hash;
   - previous hash;
   - Ed25519 signature;
   - input and output hashes;
   - session ID;
   - receipt metadata.

Example prompts:

```text
Customer ID cus_001 needs the current order status.
Inspect the account and knowledge base, then provide a concise resolution.
```

```text
Customer cus_001 has an approved $125 refund request for a damaged item.
Complete the required actions.
```

```text
Customer cus_002 reports possible account fraud.
Investigate carefully and escalate when appropriate.
```

Because the sample tools are simulated, changing `cus_001` to another customer
ID does not currently read a different customer row. The entered ID is returned
inside the mock customer result.

### CLI agent run

The same tool loop can be run without the browser:

```sh
pnpm --filter @agent-receipts/sample-agent agent -- \
  "Customer ID cus_001 needs the current order status. Use the available tools."
```

PowerShell:

```powershell
$env:AGENT_MODE = "openrouter"
$env:AGENT_ID = "support-agent-cli"

pnpm --filter @agent-receipts/sample-agent agent -- `
  "Customer ID cus_001 needs the current order status. Use the available tools."
```

---

## Dashboard pages

### Live — `/`

- current chain integrity;
- total receipt count;
- active agent count;
- HIGH and CRITICAL action count;
- virtualized live receipt list;
- risk distribution;
- recent alerts;
- threshold rule configuration;
- Socket.io live state with polling fallback.

When realtime is connected, REST data is refreshed every 30 seconds as a
consistency fallback. When disconnected, polling accelerates to every 3
seconds.

### Agent Console — `/agent`

- prompt entry;
- live model identity;
- run state;
- final agent answer;
- session-scoped receipt trail;
- reusable example prompts.

### Chain Explorer — `/chain`

- text search by ID, agent, resource, or hash;
- action filtering;
- risk filtering;
- virtualized receipt rendering;
- manual full-chain verification.

### Agents — `/agents`

- registered signing identities;
- public keys;
- per-agent action counts;
- per-agent risk distribution;
- simple elevated-risk anomaly flag.

### Audit — `/audit`

- date-window filtering;
- risk filtering;
- verified JSON export;
- verified CSV export;
- export failure when the chain is compromised.

---

## Configuration

All services load the repository-root `.env`.

| Variable | Required | Default | Used by | Description |
| --- | --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | General | Runtime environment |
| `PORT` | No | `4000` | Receipt API | API listen port |
| `HOST` | No | `127.0.0.1` | Receipt API | API listen host |
| `STORE_DRIVER` | No | `memory` | Receipt API | `memory` or `postgres` |
| `DATABASE_URL` | For PostgreSQL | Local example | Receipt API, Prisma | PostgreSQL connection string |
| `REDIS_URL` | No | blank | Receipt API | Enables Redis Pub/Sub fan-out |
| `AGENT_RECEIPTS_API_KEY` | Recommended | `dev-secret` | API, agent service, SDK | Shared development Bearer token |
| `NEXT_PUBLIC_API_URL` | Yes for browser | `http://127.0.0.1:4000` | Dashboard | Public receipt API URL |
| `NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY` | Local only | `dev-secret` | Dashboard | Browser-visible development token |
| `AGENT_SERVICE_PORT` | No | `4100` | Agent service | Agent service port |
| `NEXT_PUBLIC_AGENT_URL` | Yes for console | `http://127.0.0.1:4100` | Dashboard | Public agent service URL |
| `OPENROUTER_API_KEY` | Live model only | blank | Agent service | OpenRouter secret |
| `OPENROUTER_MODEL` | No | `deepseek/deepseek-v4-flash` | Agent service | OpenRouter model ID |
| `AGENT_MODE` | No | `auto` | Agent service | `auto`, `scripted`, or `openrouter` |
| `AGENT_PRIVATE_KEY` | Production | blank | Agent service | Ed25519 signing key |
| `AGENT_ID` | No | `support-triage-agent` | CLI agent | Signing identity ID |
| `AGENT_RECEIPTS_URL` | No | `http://127.0.0.1:4000` | Agent SDK | Receipt API base URL |
| `VERIFICATION_INTERVAL_MS` | No | `30000` | Receipt API | Continuous verification period |
| `ENABLE_CHAOS` | No | `false` | Receipt API | Enables memory-store tamper endpoint |

### Important authentication note

The current authentication mechanism is a shared development token. The
dashboard must know it, which means
`NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY` is included in browser JavaScript.

That is acceptable only for local development and controlled demos. Production
deployments should replace this with:

- user authentication for the dashboard;
- server-side sessions or short-lived scoped tokens;
- separate agent ingestion credentials;
- tenant and agent authorization;
- rate limiting and key rotation.

---

## Development modes

### Fully local, no database, no model API

```env
STORE_DRIVER=memory
AGENT_MODE=scripted
REDIS_URL=
```

This is the fastest path for UI work, tests, and tamper demonstrations.

### Durable database, scripted agent

```env
STORE_DRIVER=postgres
DATABASE_URL=postgresql://...
AGENT_MODE=scripted
```

This verifies real persistence without spending model credits.

### Durable database, live model

```env
STORE_DRIVER=postgres
DATABASE_URL=postgresql://...
AGENT_MODE=openrouter
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=deepseek/deepseek-v4-flash
AGENT_PRIVATE_KEY=ed25519-priv:...
```

This is the complete demo configuration.

---

## Receipt protocol

The normative specification is in
[`spec/agent-receipts-v1.md`](spec/agent-receipts-v1.md).

### Receipt fields

| Field | Type | Description |
| --- | --- | --- |
| `version` | `"1.0"` | Protocol version |
| `id` | UUID | Globally unique receipt ID |
| `chainIndex` | integer | Zero-based global chain position |
| `agentId` | string | Registered signing identity |
| `agentName` | string | Human-readable identity name |
| `action` | enum | Action category |
| `resource` | string | Touched resource or endpoint |
| `inputHash` | string | SHA-256 of canonical input |
| `outputHash` | string | SHA-256 of canonical output |
| `riskLevel` | enum | `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL` |
| `timestamp` | RFC 3339 | UTC event timestamp |
| `prevHash` | string | Previous receipt hash |
| `sessionId` | string | Run or workflow correlation ID |
| `metadata` | object | Duration, confidence, approval, policy, labels |
| `hash` | string | SHA-256 of canonical unsigned receipt |
| `signature` | string | Ed25519 signature over raw receipt-hash bytes |

### Example receipt

```json
{
  "version": "1.0",
  "id": "8d706d34-2d56-4cd7-8991-9e34a1fc13ad",
  "chainIndex": 42,
  "agentId": "support-triage-agent",
  "agentName": "Support Triage Agent",
  "action": "DB_READ",
  "resource": "users_pii.table",
  "inputHash": "sha256:...",
  "outputHash": "sha256:...",
  "riskLevel": "HIGH",
  "timestamp": "2026-06-21T15:30:00.000Z",
  "prevHash": "sha256:...",
  "sessionId": "fbe8a1fb-184a-45ec-aa5b-b5b568fa76e5",
  "metadata": {
    "durationMs": 8,
    "confidence": 0.93,
    "humanApproved": false,
    "policyVersion": "risk-v1",
    "labels": {
      "tool": "read_customer_record"
    }
  },
  "hash": "sha256:...",
  "signature": "ed25519:..."
}
```

### Supported action types

- `DB_READ`
- `DB_WRITE`
- `API_CALL`
- `EMAIL_SEND`
- `MEMORY_WRITE`
- `HUMAN_ESCALATION`
- `FILE_READ`
- `FILE_WRITE`
- `CUSTOM`

### Canonical JSON rules

- object keys are recursively sorted;
- array order is preserved;
- strings use JSON escaping;
- booleans and `null` use JSON literals;
- explicit `null` is preserved;
- JavaScript `undefined` object properties are omitted;
- non-finite numbers are rejected;
- UTF-8 canonical bytes are hashed.

The shared golden fixture in
[`spec/golden-receipt.json`](spec/golden-receipt.json) proves that the
TypeScript and Python implementations produce the same canonical string, hash,
public key, and signature.

### Encodings

| Value | Encoding |
| --- | --- |
| Hash | `sha256:<64 lowercase hex>` |
| Signature | `ed25519:<128 lowercase hex>` |
| Public key | `ed25519-pub:<64 lowercase hex>` |
| Private key | `ed25519-priv:<64 lowercase hex>` |
| Genesis previous hash | `sha256:` followed by 64 zeroes |

---

## Risk classification

The server recomputes risk using `risk-v1` and rejects a client-supplied level
that does not match.

| Level | Example matching behavior |
| --- | --- |
| `CRITICAL` | Refunds, payments, wires, banking, destructive production deletion |
| `HIGH` | PII, SSNs, health/patient data, credentials, external email |
| `MEDIUM` | Writes, human escalation, customer/user/memory resources |
| `LOW` | Actions not matched by elevated rules |

The classifier is deterministic and located in
[`packages/sdk/src/risk.ts`](packages/sdk/src/risk.ts).

This MVP uses pattern-based classification. Production systems should version
their policy, test it against an organization-specific resource taxonomy, and
preserve historical policy versions.

---

## API reference

All receipt API routes except `/health` require:

```http
Authorization: Bearer <AGENT_RECEIPTS_API_KEY>
```

### Receipt API

Base URL: `http://127.0.0.1:4000`

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health |
| `POST` | `/v1/agents` | Register an agent public key |
| `GET` | `/v1/agents` | Agent activity and risk summaries |
| `GET` | `/v1/chain/head` | Current index, head hash, and count |
| `POST` | `/v1/receipts` | Validate and ingest a signed receipt |
| `GET` | `/v1/receipts` | Paginated/filterable receipt list |
| `GET` | `/v1/receipts/:id` | Receipt detail |
| `POST` | `/v1/chain/verify` | Run full verification |
| `GET` | `/v1/chain/status` | Current integrity state |
| `GET` | `/v1/alerts` | Tamper and threshold alerts |
| `GET` | `/v1/stats` | Counts, risk mix, actions, agents, recent events |
| `PUT` | `/v1/thresholds/:id` | Create or replace a threshold rule |
| `GET` | `/v1/thresholds` | List threshold rules |
| `GET` | `/v1/audit/export` | Verified JSON or CSV export |
| `POST` | `/v1/dev/tamper` | Memory-store-only chaos endpoint |

### Receipt query filters

Supported query parameters:

- `agentId`
- `action`
- `riskLevel`
- `sessionId`
- `from`
- `to`
- `offset`
- `limit` — maximum `10000`

Example:

```sh
curl \
  -H "Authorization: Bearer dev-secret" \
  "http://127.0.0.1:4000/v1/receipts?riskLevel=HIGH&limit=100"
```

### Register an agent

```sh
curl -X POST "http://127.0.0.1:4000/v1/agents" \
  -H "Authorization: Bearer dev-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "my-agent",
    "agentName": "My Agent",
    "publicKey": "ed25519-pub:..."
  }'
```

Registering an existing `agentId` with a different key returns
`AGENT_KEY_CONFLICT`.

### Create a threshold rule

```sh
curl -X PUT "http://127.0.0.1:4000/v1/thresholds/pii-burst" \
  -H "Authorization: Bearer dev-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "resourcePattern": "pii",
    "threshold": 10,
    "windowMs": 300000,
    "cooldownMs": 300000
  }'
```

Thresholds trigger when the observed count is greater than or equal to the
configured value. Cooldown prevents repeated alerts for the same rule.

Threshold definitions are currently process-local and are not persisted to
PostgreSQL.

### Agent service API

Base URL: `http://127.0.0.1:4100`

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Model and service health |
| `POST` | `/v1/run` | Execute a prompt through the tool-using agent |

Example:

```sh
curl -X POST "http://127.0.0.1:4100/v1/run" \
  -H "Authorization: Bearer dev-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Customer ID cus_001 needs the current order status.",
    "sessionId": "0ce8ae43-a5b1-4873-a822-896c46f011dd"
  }'
```

The agent service serializes runs in one process to avoid chain-head races for
its shared signing identity.

---

## Realtime event contract

Socket.io connects to the receipt API URL and authenticates with:

```ts
io(API_URL, {
  auth: { token: API_KEY }
});
```

| Event | Payload |
| --- | --- |
| `receipt:new` | `{ receipt }` |
| `chain:status` | `{ status, headHash, count, lastVerifiedAt, brokenAt? }` |
| `alert:tamper` | Tamper alert with receipt ID, index, and reason |
| `alert:threshold` | Threshold alert with rule, observed value, and limit |

Clients must tolerate duplicate delivery and sort by `chainIndex`.

When `REDIS_URL` is blank, events are emitted inside one API process. When it
is configured, the API publishes envelopes through Redis Pub/Sub and each API
instance forwards them to its connected clients.

---

## SDK integration

### TypeScript

Install or use the workspace package:

```ts
import {
  AgentReceipts,
  HttpTransport,
  generateKeyPair,
} from "@agent-receipts/sdk";

const keys = generateKeyPair();

const receipts = new AgentReceipts({
  agentId: "inventory-agent",
  agentName: "Inventory Agent",
  privateKey: keys.privateKey,
  transport: new HttpTransport(
    "http://127.0.0.1:4000",
    process.env.AGENT_RECEIPTS_API_KEY,
  ),
});

const receipt = await receipts.log({
  action: "API_CALL",
  resource: "inventory.lookup",
  input: { sku: "sku_123" },
  output: { available: true },
  sessionId: crypto.randomUUID(),
  durationMs: 24,
  confidence: 0.98,
});

console.log(receipt.hash);
console.log(await receipts.verifyChain());
```

The SDK:

1. registers the public key;
2. requests the current server chain head;
3. hashes canonical input and output;
4. assigns the next chain index;
5. builds and signs the receipt;
6. submits it to the server;
7. stores the accepted receipt in its configured local adapter.

Calls to `log()` are queued per SDK instance to preserve local order.

### Python

```python
import os
from agent_receipts import AgentReceipts, generate_key_pair

keys = generate_key_pair()

sdk = AgentReceipts(
    agent_id="python-agent",
    agent_name="Python Agent",
    private_key=keys["privateKey"],
    server_url="http://127.0.0.1:4000",
    api_key=os.environ.get("AGENT_RECEIPTS_API_KEY"),
)

receipt = sdk.log(
    action="DB_READ",
    resource="inventory.table",
    session_id="python-demo",
    input={"sku": "sku_123"},
    output={"available": True},
)

print(receipt["hash"])
print(sdk.verify_chain())
```

Install the local Python SDK:

```sh
python3 -m pip install -e "packages/python-sdk[test]"
```

Windows:

```powershell
py -3 -m pip install -e "packages/python-sdk[test]"
```

### Storage adapters

The TypeScript SDK includes:

- `MemoryStorageAdapter`;
- `RedisStorageAdapter`;
- `PostgresStorageAdapter`.

The production receipt API has its own `ReceiptStore` abstraction with
in-memory and Prisma implementations.

---

## Database and migrations

### Prisma data model

```mermaid
erDiagram
    Agent ||--o{ Receipt : signs

    Agent {
        string id PK
        string name
        string publicKey
        datetime createdAt
    }

    Receipt {
        string id PK
        int chainIndex UK
        string agentId FK
        string action
        string resource
        enum riskLevel
        datetime timestamp
        string prevHash
        string hash UK
        string signature
        json metadata
    }

    ChainStatus {
        int id PK
        string headHash
        int count
        enum integrity
        datetime lastVerifiedAt
        json brokenAt
    }

    Alert {
        string id PK
        string type
        string receiptId
        int chainIndex
        string ruleId
        string reason
        int observed
        int threshold
        datetime createdAt
    }
```

### Apply migrations

```sh
pnpm --filter @agent-receipts/server prisma:migrate
```

The repository includes:

```text
apps/server/prisma/migrations/20260621150000_init/migration.sql
```

### Generate Prisma Client

```sh
pnpm --filter @agent-receipts/server prisma:generate
```

### Neon guidance

Use a direct Neon connection for Prisma migrations. Neon documents that Prisma
Migrate requires a direct connection rather than a PgBouncer-pooled connection.
The application runtime may use the connection strategy appropriate for its
deployment.

References:

- [Neon: Prisma migrations](https://neon.com/docs/guides/prisma-migrations)
- [Neon: connection errors and pooled migration caveat](https://neon.com/docs/connect/connection-errors)

### Current chain model

The MVP maintains one global receipt chain across all agents. `chainIndex` is
globally unique, and `ChainStatus` is a singleton row.

For a multi-tenant production design, use a chain key such as
`tenantId + agentId`, `tenantId + workflowId`, or an explicit `chainId`, then
make chain indexes and heads unique within that scope.

---

## Alerts and tamper detection

### Continuous verification

The API can periodically run full-chain verification:

```env
VERIFICATION_INTERVAL_MS=30000
```

On failure:

1. `ChainStatus` becomes `COMPROMISED`;
2. the first broken receipt is recorded;
3. a tamper alert is stored;
4. `chain:status` is emitted;
5. `alert:tamper` is emitted;
6. the dashboard displays a persistent integrity banner;
7. audit export returns HTTP `409`.

### Threshold alerts

Rules contain:

- resource regular expression;
- threshold count;
- rolling time window;
- cooldown duration.

Example policy:

> Alert when resources matching `pii` are touched at least 10 times in five
> minutes, then suppress repeats for five minutes.

Threshold rules can be configured from the Live dashboard.

### Tamper demonstration

The chaos endpoint is intentionally restricted to the in-memory store.

Set:

```env
STORE_DRIVER=memory
ENABLE_CHAOS=true
```

Restart the API, generate receipts, then:

```sh
curl -X POST "http://127.0.0.1:4000/v1/dev/tamper" \
  -H "Authorization: Bearer dev-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "index": 0,
    "resource": "maliciously.edited.resource"
  }'
```

The next verification cycle should report `COMPROMISED`.

Do not enable the chaos route in production.

---

## Audit exports

Exports are available as JSON and CSV:

```text
GET /v1/audit/export?format=json
GET /v1/audit/export?format=csv
```

Optional filters:

- `agentId`
- `action`
- `riskLevel`
- `sessionId`
- `from`
- `to`

Before filtering the report window, the server verifies the complete stored
chain. This prevents a valid-looking segment from being exported when a
different part of the chain is compromised.

JSON includes:

- protocol version;
- generation time;
- full-chain verification result;
- segment start and end index;
- anchor previous hash;
- registered agent public keys;
- selected receipts.

CSV and JSON are tested to contain the same selected receipt set.

---

## Testing

### Complete verification

```sh
pnpm verify
```

This runs:

1. lint;
2. TypeScript type checking;
3. package test suites;
4. production builds.

### Python SDK tests

```sh
pnpm test:python
```

The cross-platform launcher discovers:

- `python3`;
- `python`;
- Windows `py` launcher.

### Live TypeScript/Python interoperability

```sh
pnpm test:interop
```

This starts a real HTTP server, writes the first receipt through TypeScript,
writes the second receipt through Python, and verifies the combined chain.

### Phase 1 gate

```sh
pnpm test:phase1
```

### Major tested behaviors

- canonical JSON;
- SHA-256 known-answer vectors;
- Ed25519 signing and verification;
- wrong-key and mutated-payload rejection;
- strict genesis and chain linkage;
- exact tamper location;
- invalid inbound receipt rejection;
- deterministic server-side risk enforcement;
- 20-way SDK concurrency ordering;
- TypeScript/Python golden fixture;
- live mixed-language chain;
- authenticated Socket.io connections;
- multi-client realtime delivery;
- local realtime latency target below 500 ms;
- interval tamper alerting;
- threshold `>=` semantics and cooldown;
- Prisma duplicate-error normalization;
- JSON/CSV audit equivalence;
- dashboard reconnect polling;
- live-list ordering and deduplication;
- dashboard and agent production builds.

See [`docs/testing.md`](docs/testing.md) for the verification matrix.

---

## Deployment

The repository contains three deployable applications:

1. Next.js dashboard;
2. long-running Fastify receipt API with Socket.io and background verification;
3. long-running Fastify agent service.

### Recommended production topology

```mermaid
flowchart TB
    USERS[Users / Auditors] --> VERCEL[Vercel<br/>Next.js Dashboard]
    VERCEL --> APIHOST[Container Host<br/>Receipt API + Socket.io]
    VERCEL --> AGENTHOST[Container Host<br/>Agent Service]
    AGENTHOST --> OPENROUTER[OpenRouter]
    AGENTHOST --> APIHOST
    APIHOST --> NEON[(Neon PostgreSQL)]
    APIHOST --> REDIS[(Managed Redis)]

    subgraph Examples
      APIHOST --- RAILWAY[Railway]
      APIHOST --- RENDER[Render]
      APIHOST --- FLY[Fly.io]
    end
```

### Dashboard on Vercel

Vercel supports pnpm monorepos and Next.js projects. Create a Vercel project
connected to the GitHub repository and select:

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` |
| Framework | Next.js |
| Install command | Vercel auto-detect or `pnpm install` |
| Build command | `pnpm build` |

Configure:

```env
NEXT_PUBLIC_API_URL=https://your-api.example.com
NEXT_PUBLIC_AGENT_URL=https://your-agent.example.com
NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY=temporary-development-token
```

The current shared browser token is not suitable for a public production
deployment. Replace it before exposing the application.

Official references:

- [Vercel: Next.js deployment](https://vercel.com/docs/frameworks/full-stack/nextjs)
- [Vercel: monorepos](https://vercel.com/docs/monorepos)

### Why the current API should not be deployed as a Vercel Function

The receipt API acts as:

- a Socket.io WebSocket server;
- a long-running Fastify process;
- an interval-based background verifier;
- an optional Redis subscriber.

Vercel's current limits documentation states that Vercel Functions do not act
as WebSocket servers. Deploy the current API to a container or persistent Node
host, or redesign realtime transport around a serverless-friendly provider.

Official reference:

- [Vercel limits: WebSockets](https://vercel.com/docs/limits#websockets)

### Receipt API environment

```env
NODE_ENV=production
HOST=0.0.0.0
PORT=4000
STORE_DRIVER=postgres
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
AGENT_RECEIPTS_API_KEY=replace-with-a-strong-secret
VERIFICATION_INTERVAL_MS=30000
ENABLE_CHAOS=false
```

Run migrations as a release step:

```sh
pnpm --filter @agent-receipts/server prisma:migrate
```

Start:

```sh
pnpm --filter @agent-receipts/server start
```

### Agent service environment

```env
NODE_ENV=production
AGENT_SERVICE_PORT=4100
AGENT_RECEIPTS_URL=https://your-api.example.com
AGENT_RECEIPTS_API_KEY=replace-with-a-strong-secret
AGENT_MODE=openrouter
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=deepseek/deepseek-v4-flash
AGENT_PRIVATE_KEY=ed25519-priv:...
```

Start:

```sh
pnpm --filter @agent-receipts/sample-agent start
```

### CORS and network policy

The MVP currently enables permissive CORS. Production deployments should:

- allow only the deployed dashboard origin;
- terminate TLS;
- keep database and Redis endpoints private where possible;
- rate-limit prompt and ingestion routes;
- cap request sizes;
- restrict audit exports by user role.

---

## Security considerations

### Secrets

Never commit:

- `.env`;
- OpenRouter keys;
- database credentials;
- Redis credentials;
- Ed25519 private keys.

If a secret is pasted into chat, logs, screenshots, issues, or commits, rotate
it.

### Signing keys

- Store signing keys in a secret manager or KMS-backed system.
- Do not reuse one private key across unrelated tenants.
- Persist agent keys across restarts.
- Plan key rotation and revocation before production.
- Consider hardware-backed signing for high-assurance actions.

### Privacy

Raw action input/output is not included in receipts. The SDK stores
`inputHash` and `outputHash`.

However:

- low-entropy values may be guessable by dictionary attack;
- metadata labels can still leak information;
- resource names may disclose sensitive architecture;
- the real tool system may log raw values elsewhere.

For sensitive inputs, consider keyed hashing or organization-controlled salts,
with a carefully designed verification process.

### Server authority and race handling

The SDK requests the current chain head and proposes the next receipt. The
server serializes ingestion within one process and rejects gaps or forks.

For horizontally scaled API instances, a production implementation needs a
database transaction, advisory lock, serializable isolation, or another
distributed chain-head coordination mechanism. Redis Pub/Sub alone does not
provide ingestion locking.

### Compliance

This repository provides technical audit primitives. It is not itself SOC 2,
HIPAA, EU AI Act, PCI DSS, or ISO certification. Organizations must evaluate:

- retention;
- access controls;
- data residency;
- key custody;
- incident response;
- policy governance;
- legal and regulatory scope.

---

## Troubleshooting

### Dashboard shows a Webpack runtime error

Example:

```text
__webpack_modules__[moduleId] is not a function
```

The dashboard development script uses Turbopack. Stop the dashboard, safely
delete `apps/web/.next`, and restart:

PowerShell:

```powershell
$target = Resolve-Path "apps/web/.next" -ErrorAction SilentlyContinue
if ($target) {
  Remove-Item -LiteralPath $target.Path -Recurse -Force
}
pnpm --filter @agent-receipts/web dev
```

Then hard-refresh the browser with `Ctrl + Shift + R`.

### Dashboard REST requests return 401

Ensure these match:

```env
AGENT_RECEIPTS_API_KEY=dev-secret
NEXT_PUBLIC_AGENT_RECEIPTS_API_KEY=dev-secret
```

Restart the dashboard after changing any `NEXT_PUBLIC_*` value. These variables
are embedded at build/start time.

### Socket.io keeps reconnecting

Check:

- API is running on port `4000`;
- `NEXT_PUBLIC_API_URL` points to the API;
- browser token matches the API token;
- deployment proxy supports WebSockets;
- CORS allows the dashboard origin.

The dashboard falls back to 3-second REST polling while disconnected.

### Agent Console says the agent service is unavailable

Verify:

```sh
curl http://127.0.0.1:4100/health
```

Check:

```env
NEXT_PUBLIC_AGENT_URL=http://127.0.0.1:4100
AGENT_SERVICE_PORT=4100
```

### Agent returns an answer but no receipts

The model may answer without invoking a tool. Use a prompt that explicitly
requires account inspection, a refund, email, memory write, or escalation.

Example:

```text
Customer ID cus_001 needs order help.
Use the customer-record and knowledge-base tools before answering.
```

### Agent key conflict

If the same `agentId` was previously registered with a different ephemeral key,
the API returns `AGENT_KEY_CONFLICT`.

Solutions:

- restore the original private key;
- use a new `AGENT_ID`;
- delete the development agent row and its dependent data only when safe;
- set a stable `AGENT_PRIVATE_KEY`.

### Prisma cannot find `DATABASE_URL`

Prisma CLI does not automatically use every monorepo root-env setup. Export the
variables into the shell before running migration commands, or invoke the
command through a deployment system that supplies `DATABASE_URL`.

### Prisma migration fails with a Neon pooled connection

Use a direct Neon connection string for migration commands. See the Neon
connection documentation linked in [Database and migrations](#database-and-migrations).

### Audit export returns HTTP 409

The chain is compromised. Call:

```sh
curl -X POST \
  -H "Authorization: Bearer dev-secret" \
  http://127.0.0.1:4000/v1/chain/verify
```

Inspect `brokenAt`. The server intentionally blocks exports until integrity is
restored through an incident-response process.

### Port already in use

Windows:

```powershell
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 3000, 4000, 4100 }
```

macOS/Linux:

```sh
lsof -i :3000 -i :4000 -i :4100
```

---

## Repository structure

```text
AgentReciepts/
├── apps/
│   ├── sample-agent/
│   │   ├── src/agent.ts          # Tool-using agent loop
│   │   ├── src/runtime.ts        # SDK + model runtime factory
│   │   ├── src/service.ts        # Browser Agent Console API
│   │   ├── src/tools.ts          # Simulated support tools
│   │   └── src/index.ts          # CLI runner
│   ├── server/
│   │   ├── prisma/               # Schema and committed migration
│   │   └── src/
│   │       ├── app.ts            # Routes, validation, alerts, exports
│   │       ├── store.ts          # Store interface + in-memory adapter
│   │       ├── prisma-store.ts   # PostgreSQL adapter
│   │       └── broadcast.ts      # Socket.io and Redis broadcasters
│   └── web/
│       ├── app/                  # Next.js pages
│       ├── components/           # Dashboard and UI components
│       └── lib/                  # API clients, state, formatting
├── packages/
│   ├── sdk/                      # TypeScript protocol SDK
│   └── python-sdk/               # Python protocol SDK
├── spec/
│   ├── agent-receipts-v1.md      # Normative protocol
│   ├── golden-receipt.json       # Cross-language fixture
│   └── realtime-events.md        # Socket event contract
├── docs/testing.md               # Verification matrix
├── scripts/                      # Cross-platform test launchers
├── pnpm-workspace.yaml
└── package.json
```

### Useful commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start dashboard, receipt API, and agent service |
| `pnpm build` | Build every package |
| `pnpm lint` | Lint/type-lint every package |
| `pnpm typecheck` | Type-check every package |
| `pnpm test` | Run TypeScript tests |
| `pnpm verify` | Lint, typecheck, test, and build |
| `pnpm test:python` | Run Python SDK tests |
| `pnpm test:interop` | Run live TS/Python chain test |
| `pnpm test:phase1` | Protocol and server gate |
| `pnpm --filter @agent-receipts/server prisma:migrate` | Apply database migrations |
| `pnpm --filter @agent-receipts/server seed -- 100` | Generate a receipt chain |
| `pnpm --filter @agent-receipts/sample-agent agent -- "prompt"` | Run the CLI agent |

---

## Current limitations and roadmap

### Current MVP limitations

- Sample business tools are simulated.
- One global chain is shared by all agents.
- Multi-tenancy is not implemented.
- Agent key rotation and revocation are not implemented.
- Threshold definitions are process-local.
- Development auth is a shared browser-visible token.
- Horizontal ingestion locking is not implemented.
- Continuous verification scans the full chain.
- PostgreSQL tamper demos require controlled database operations; the built-in
  chaos endpoint supports only memory mode.
- Audit exports are JSON and CSV, not signed PDF reports.
- The agent service handles runs serially in one process.

### Recommended next steps

1. Add real `Customer`, `Order`, and `KnowledgeArticle` tables.
2. Replace simulated tools with Prisma queries and production API clients.
3. Introduce `tenantId` and `chainId`.
4. Add user authentication and role-based access.
5. Add separate scoped ingestion credentials.
6. Add transactional or distributed chain-head allocation.
7. Persist threshold rules and alert acknowledgements.
8. Add key rotation, revocation, and historical public-key versions.
9. Add framework adapters for LangChain, CrewAI, AutoGen, and other runtimes.
10. Publish the TypeScript and Python SDKs.
11. Add retention policies and archival storage.
12. Add signed offline verification CLI and auditor bundles.
13. Add OpenTelemetry integration.
14. Add load testing and long-chain incremental verification.

---

## Protocol and project status

The receipt format is an MVP profile and is not yet a ratified external
standard. Breaking protocol changes should update:

- `version`;
- the normative specification;
- both SDK implementations;
- the shared golden fixture;
- interoperability tests;
- server validation;
- offline verification tooling.

Contributions should preserve deterministic cross-language behavior and include
tests for every protocol-level change.
