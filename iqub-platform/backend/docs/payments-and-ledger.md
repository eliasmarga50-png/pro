# Payments, contributions and ledger

Owner: Daniel Takela (data models, ledger, Chapa, reconciliation).

## Endpoints

| Method | Endpoint | Who | What it does |
|--------|----------|-----|--------------|
| POST | `/api/v1/cycles/{id}/contributions` | Active group member | Starts a Chapa/Telebirr payment (returns `checkoutUrl`) or records a bank-transfer receipt (`receiptUrl`). The amount always comes from the group's rules, never from the request. |
| PATCH | `/api/v1/contributions/{id}/verify` | Group leader or treasurer | `{ "decision": "APPROVE" }` or `{ "decision": "REJECT", "reason": "..." }` for a bank receipt. You cannot review your own receipt. |
| POST | `/api/v1/webhooks/chapa` | Chapa only | Signed webhook. Public, protected by the HMAC signature. |
| GET | `/api/v1/iqubs/{id}/ledger` | Active group member | Paginated ledger (`page`, `limit`, `cycleId`, `entryType`, `from`, `to`) plus totals and net balance. |
| GET | `/api/v1/cycles/{id}/contributions/progress` | Active group member | How many contributions are verified, pending and missing for the cycle (counts only, no names). |
| GET | `/api/v1/admin/reconciliation` | Super-Admin (MFA) | Dashboard data: `transactions`, `webhookLogs`, `retryPendingPayouts` (+ `summary`). Optional `?provider=CHAPA\|TELEBIRR\|ALL` and `?limit=`. The response shape is the one `dashboard/src/api/payments.js` already expects. |

Errors use the shared `{ code, message, details }` format.

## How a payment becomes money in the ledger

1. A contribution is saved as `PENDING` with a unique `providerRef` (the Chapa `tx_ref`).
2. The member pays on Chapa. Chapa calls the webhook.
3. The webhook checks the `x-chapa-signature` HMAC over the raw body.
4. We ask Chapa for the real transaction status (a signed webhook alone is never enough).
5. If it is paid, the amount and currency (ETB) must match what we expected.
6. In one MongoDB transaction: `PENDING -> VERIFIED`, ledger entries appended, audit log written.

Safety rules:

- The status change only works from `PENDING` (or `REJECTED` for a late gateway success), so a second webhook does nothing.
- A partial unique index on the ledger (`referenceId` + `entryType`) is a second guard against double counting.
- If the ledger write fails, the status change is rolled back.
- If Chapa is unreachable the webhook answers `503`, so Chapa retries later.
- Wrong amount or currency is never credited; it is written to the audit log for an admin.

## Webhook delivery log

Every correctly signed webhook is stored in `webhookEvents` (one row per provider + reference + event type). Repeated deliveries raise `attempts`; the row shows the last HTTP status and outcome. Forged (badly signed) requests are not stored. This feeds the dashboard's webhook log and the `failedWebhooks` count.

## Cycle readiness (FR-12)

- After a payment is verified and committed, the service checks whether everyone has paid. If yes, an `OPEN` cycle becomes `READY_FOR_DRAW` (audit action `CYCLE_READY_FOR_DRAW`). Running it after the commit means the last payment always sees the full count, even when payments arrive together.
- The draw endpoint must call `progressService.assertAllContributionsVerified({ cycleId })`. It counts live data and throws `409 INCOMPLETE_CONTRIBUTIONS` (with the counts in `details`) unless 100% of contributions are verified. `createPaymentsModule(...)` returns `progressService` for this.

## Reconciler

Every `RECONCILE_INTERVAL_MS` (5 minutes) it re-checks gateway payments that are still `PENDING` and older than `RECONCILE_MIN_AGE_MS`. It uses the same resolver as the webhook. Payments Chapa has never heard of are marked `REJECTED` after `PAYMENT_ABANDON_AFTER_MS` so the member can try again.

## What other modules must provide

`createPaymentsModule({ requireAuth, groupsPort })` in `src/modules/payments/payments.module.js` builds the REST routes only when both are given.

- `requireAuth`: middleware that sets `req.user = { id, platformRole }` or answers 401.
- `groupsPort`:
  - `findMembership({ userId, groupId })` returns `{ _id, status, groupRole }` or `null`. Active members must have `status === 'ACTIVE'`; roles are `MEMBER`, `GROUP_LEADER`, `GROUP_TREASURER`.
  - `getContributionAmountETB(groupId)` returns a number.
  - `calculatePenaltyETB({ groupId, cycle, now })` returns a number (optional, defaults to 0).
  - `getCustomer(userId)` returns `{ firstName, lastName, email, phoneNumber }` (optional).
  - `countActiveMembers(groupId)` returns how many members owe a contribution each cycle (needed for progress and `READY_FOR_DRAW`).
  - `getGroupNames(groupIds)` returns `{ [groupId]: name }` (optional, used by the reconciliation view).
- `requireSuperAdmin`: same Super-Admin + MFA guard as the KYC admin routes; enables `GET /api/v1/admin/reconciliation`.
- `payoutsPort` (optional, Elias): `listRetryPending({ provider })` returns payouts in the dashboard shape (`id, recipientName, groupName, provider, amountEtb, status, attemptCount, lastError, updatedAt`).
- Telebirr: pass `gateways: { TELEBIRR: adapter }` where the adapter has `initializeTransaction({ amountETB, txRef, returnUrl, customer })` and `verifyTransaction(txRef)` returning `{ status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'NOT_FOUND', amountETB, currency }`.

`createPaymentsModule({ requireAuth, requireSuperAdmin, groupsPort, payoutsPort })` builds each group of routes only when its inputs are given.

`src/server.js` already starts the Chapa webhook and reconciler when `CHAPA_SECRET_KEY` is set. Search for `TODO(auth, groups)` to enable the REST routes.

## Environment variables

`CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET` (falls back to the secret key), `CHAPA_BASE_URL`, `RECONCILE_INTERVAL_MS`, `RECONCILE_MIN_AGE_MS`, `PAYMENT_ABANDON_AFTER_MS`. See `.env.example`.

## Tests

- `npm test`: fast unit tests with in-memory fakes (no database).
- `npm run test:integration`: real MongoDB tests (ACID rollback, unique indexes, concurrent webhooks, readiness, aggregation). They need a replica set because of transactions. Skipped unless `MONGODB_URI_TEST` is set. Each run creates and drops its own `iqub_it_...` database.

```bash
# Option 1: a free MongoDB Atlas cluster (recommended, it is already a replica set)
MONGODB_URI_TEST="mongodb+srv://<user>:<password>@<cluster>/" npm run test:integration

# Option 2: local Docker
docker run -d --name mongo-rs -p 27017:27017 mongo:8 --replSet rs0
docker exec mongo-rs mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
MONGODB_URI_TEST="mongodb://localhost:27017/?replicaSet=rs0&directConnection=true" npm run test:integration
```

In Windows PowerShell set the variable first: `$env:MONGODB_URI_TEST="..."` and then run `npm run test:integration`.

## Trying the webhook locally

```bash
BODY='{"tx_ref":"IQ-your-ref"}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$CHAPA_WEBHOOK_SECRET" | sed 's/^.* //')
curl -X POST http://localhost:5000/api/v1/webhooks/chapa \
  -H "Content-Type: application/json" -H "x-chapa-signature: $SIG" -d "$BODY"
```

Chapa is still asked for the real status, so use a real sandbox `tx_ref`.

## Assumptions to confirm with the team

- Payouts are stored in the ledger as positive amounts that leave the pot (net balance = contributions + penalties + corrections - payouts).
- Membership status `ACTIVE` means approved.
- One contribution per member per cycle (the `{cycleId, membershipId}` unique index); a rejected attempt is reused when the member retries.
