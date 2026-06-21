# AgentReceipts Protocol v1

Status: MVP frozen profile

## Receipt

A receipt contains:

| Field | Type | Rule |
| --- | --- | --- |
| `version` | string | Exactly `1.0` |
| `id` | string | UUID |
| `chainIndex` | integer | Genesis is 0; increments by exactly 1 |
| `agentId` | string | Stable agent identifier |
| `agentName` | string | Human-readable agent name |
| `action` | enum | `DB_READ`, `DB_WRITE`, `API_CALL`, `EMAIL_SEND`, `MEMORY_WRITE`, `HUMAN_ESCALATION`, `FILE_READ`, `FILE_WRITE`, or `CUSTOM` |
| `resource` | string | Canonical resource name or URI |
| `inputHash` | string | `sha256:` plus lowercase hexadecimal digest |
| `outputHash` | string | `sha256:` plus lowercase hexadecimal digest |
| `riskLevel` | enum | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `timestamp` | string | UTC RFC 3339 with milliseconds |
| `prevHash` | string | Previous receipt hash, or `sha256:` plus 64 zeroes for genesis |
| `sessionId` | string | Correlation identifier |
| `metadata` | object | Duration, confidence, approval, policy version and optional labels |
| `hash` | string | SHA-256 of the canonical unsigned payload |
| `signature` | string | Ed25519 signature of the 32 raw hash bytes |

## Canonical JSON

The unsigned payload contains every field except `hash` and `signature`.
Objects are serialized recursively with keys in ascending Unicode code-point
order, arrays retain order, strings use JSON escaping, booleans/null use JSON
literals, and numbers must be finite. Producers should avoid non-integer
numbers except `metadata.confidence`, which is constrained to 0..1 and encoded
without insignificant trailing zeroes.

Explicit JSON `null` values are preserved. Language-specific missing values
such as JavaScript `undefined` are omitted from objects and are not protocol
values.

UTF-8 bytes of this JSON are hashed with SHA-256. Hashes use
`sha256:<64 lowercase hex>`. Signatures use `ed25519:<128 lowercase hex>`.
Public and private keys use `ed25519-pub:<64 lowercase hex>` and
`ed25519-priv:<64 lowercase hex>` respectively.

## Chain

The genesis `prevHash` is `sha256:` followed by 64 zeroes. A valid receipt at
index N has index N-1 as its immediate predecessor and its `prevHash` equals
that predecessor's recomputed hash. The server serializes ingestion and rejects
gaps, forks, duplicate hashes, bad signatures and unknown agents.

## Verification failure codes

- `INVALID_HASH`
- `INVALID_SIGNATURE`
- `HASH_CHAIN_BROKEN`
- `INDEX_GAP`
- `UNKNOWN_AGENT`

Verification reports the exact receipt id and index where the first failure is
found.

## Privacy

Raw action input/output are never part of a receipt. Producers hash their
canonicalized values. Metadata labels must not contain secrets or personal data.
