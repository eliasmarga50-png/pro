# Cycle draws and payout recovery

## Draw lifecycle

An open or ready cycle may be drawn after every active membership has a
verified contribution for the group contribution amount. Previous winners in
the group are excluded. Selection uses Node's `crypto.randomInt()`.

The Redis lock coordinates requests for the same cycle. Within a MongoDB
transaction, a write to the group serializes draws across different cycles
in that group. The transaction records the cycle winner, append-only draw
result, audit event and pending payout together. A failed transaction leaves
no committed winner or payout.

## Payout lifecycle

| Current state | Next state | Meaning |
| --- | --- | --- |
| PENDING | RETRY_PENDING | A known payout failure is recorded |
| PENDING | COMPLETED | A future approved process confirms payment |
| RETRY_PENDING | COMPLETED | A future approved process confirms recovery |
| COMPLETED | None | Terminal state |

The current disbursement boundary returns `AWAITING_APPROVAL`. A retry
request preserves the original winner and does not initiate a transfer.
The EL2 decision remains pending.

## Assumptions requiring review

- Winner history currently covers the whole group. Define a round identifier
  before supporting multiple rounds in the same group.
- Eligibility uses currently active memberships and the current group amount.
  Agree how to freeze cycle membership and amounts if group terms can change.
- A payout calculation policy must be supplied explicitly. The treatment of
  penalties and fees remains a team decision.
- Redis lock expiry is bounded. MongoDB transaction conflicts and unique
  indexes remain necessary when execution outlasts the lock.

## Verification

Unit tests cover incomplete contributions, winner filtering, lock failures,
simulated concurrent requests, rollback and pending recovery. Run integration
tests against a MongoDB replica set and Upstash test database before release.
The current tests use mocks for those dependencies.
