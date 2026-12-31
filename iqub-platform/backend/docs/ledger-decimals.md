# Ledger decimal storage

New ledger entries store `amountETB` as MongoDB Decimal128. Pass decimal text
with at most two fractional digits. Whole safe integers remain accepted for
existing callers. Arithmetic should use integer santim via `src/shared/etb.js`.
Corrections may have a negative decimal amount.

## Existing data

Older records may contain BSON doubles. The model change does not rewrite
stored records. Before deploying against a populated database, inventory the
stored types and reconcile existing amounts with the financial owner. Plan a
reviewed migration or an explicit legacy-read strategy. Append-only records
must never be rewritten as an incidental application operation.

Verify totals and entry counts against a restored test copy before approving
any migration. Existing fractional doubles need review because their original
decimal intent cannot always be recovered from the stored value.
