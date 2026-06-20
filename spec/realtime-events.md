# Realtime event contract

- `receipt:new` — `{ receipt }`
- `chain:status` — `{ status, headHash, count, lastVerifiedAt, brokenAt? }`
- `alert:tamper` — `{ id, createdAt, receiptId, chainIndex, reason }`
- `alert:threshold` — `{ id, createdAt, ruleId, message, observed, threshold }`

Clients must tolerate duplicate delivery and sort receipts by `chainIndex`.
