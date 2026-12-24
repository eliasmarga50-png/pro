# Atlas backup verification

Backup configuration and restore verification require an authorized Atlas
project operator. No backup or restore has been performed by this repository.

## Preparation

Confirm the production cluster's backup feature and schedule meet the team's
daily encrypted backup requirement. Record the configured retention, latest
successful snapshot and responsible operator in the release record. Confirm
the available restore options for the cluster and plan.

## Restore rehearsal

1. Select a completed snapshot and an isolated, approved test target.
2. Restore the snapshot to that target using the Atlas procedure.
3. Compare collection counts and financial totals with the snapshot's
   expected values. Check ledger and payout relationships using test queries.
4. Run the backend health and relevant integration tests against the restored
   target. Record the snapshot time, elapsed restore time and results.
5. Have the operator retire the temporary target under the team's data
   retention procedure once verification is complete.

Keep production traffic disconnected from the rehearsal target. Escalate
any discrepancy to the financial owner before release sign-off.

## Summary comparison

The operator can compare the restored database with an independently recorded
manifest from the same consistent snapshot. Set `RESTORE_TEST_MONGODB_URI`
to the isolated test target and run
`npm run verify:restore -- <manifest.json>` from the backend directory.
The manifest contains `counts` for cycles, contributions, ledgerEntries,
payouts and drawResults, plus `ledgerTotals` keyed by entry type with decimal
strings. The command performs read-only queries.

The summary check supplements record-level reconciliation. It cannot establish
that individual records or relationships match.

See [Atlas backup options](https://www.mongodb.com/docs/atlas/backup-restore-cluster/)
and [snapshot restoration](https://www.mongodb.com/docs/atlas/backup/cloud-backup/restore-from-snapshot/).
