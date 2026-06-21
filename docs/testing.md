# Verification matrix

## Phase 1

- Canonical JSON and SHA-256 known-answer tests
- Ed25519 valid, mutated, wrong-key and malformed-encoding tests
- Genesis and strict chain linkage
- Invalid signature/link rejection at ingestion
- Exact stored-data tamper location
- Serialized 20-way SDK concurrency
- Shared TypeScript/Python golden fixture
- Live TypeScript then Python chain interoperability
- Scripted support-agent end-to-end run across all risk levels

## Phase 2

- Multiple Socket.io clients receive each accepted receipt
- Delivery target under 500 ms in local integration test
- Client store sorts out-of-order events and removes duplicates
- Interval verification emits an exact tamper alert
- Server-enforced deterministic risk classification
- Threshold alerts
- Full-chain verification before filtered JSON/CSV export
- Dashboard lint, typecheck, test and production build
- Final production-build demo: emit, verify, tamper, alert, reject export

The OpenRouter-backed branch uses the same tested tool loop but requires an
`OPENROUTER_API_KEY` for a paid external request.
