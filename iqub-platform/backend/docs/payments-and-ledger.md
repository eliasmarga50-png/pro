# Payments, contributions and ledger

Owner: Daniel Takela (data models, ledger, Chapa, reconciliation).

## Endpoints

| Method | Endpoint | Who | What it does |
|--------|----------|-----|--------------|
| POST | `/api/v1/cycles/{id}/contributions` | Active group member | Starts a Chapa/Telebirr payment (returns `checkoutUrl`) or records a bank-transfer receipt (`receiptUrl`). The amount always comes from the group's rules, never from the request. |
| PATCH | `/api/v1/contributions/{id}/verify` | Group leader or treasurer | `{ "decision": "APPROVE" }` or `{ "decision": "REJECT", "reason": "..." }` for a bank receipt. You cannot review your own receipt. |
| POST | `/api/v1/webhooks/chapa` | Chapa only | Signed webhook. Public, protected by the HMAC signature. |
| GET | `/api/v1/iqubs/{id}/ledger` | Active group member | Paginated ledger (`page`, `limit`, `cycleId`, `entryType`, `from`, `to`) plus totals and net balance. |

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
- Telebirr: pass `gateways: { TELEBIRR: adapter }` where the adapter has `initializeTransaction({ amountETB, txRef, returnUrl, customer })` and `verifyTransaction(txRef)` returning `{ status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'NOT_FOUND', amountETB, currency }`.

`src/server.js` already starts the Chapa webhook and reconciler when `CHAPA_SECRET_KEY` is set. Search for `TODO(auth, groups)` to enable the REST routes.

## Environment variables

`CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET` (falls back to the secret key), `CHAPA_BASE_URL`, `RECONCILE_INTERVAL_MS`, `RECONCILE_MIN_AGE_MS`, `PAYMENT_ABANDON_AFTER_MS`. See `.env.example`.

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
