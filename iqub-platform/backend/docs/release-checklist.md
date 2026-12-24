# Production release checklist

Release status remains pending. Record evidence and reviewer sign-off for
each item before promotion.

## Integration

- [ ] Merge approved EL3 and EL4 work into the integration branch.
- [ ] Confirm the shared payment, cycle and payout contracts with their owners.
- [ ] Record the approved payout and penalty policies.
- [ ] Complete the frontend application and verify both clients against the
  same preview backend using agreed test journeys.

## Validation

- [ ] Backend CI passes lint, formatting, tests and build validation.
- [ ] Client CI passes for both applications.
- [ ] Production environment preflight passes in the intended environment.
- [ ] MongoDB transaction and Redis coordination tests pass on test services.
- [ ] Telebirr sandbox acceptance is recorded by the integration owner.
- [ ] Preview health and client smoke checks pass.
- [ ] Record representative API and payment processing latency results.

## Operations

- [ ] Record the latest successful Atlas backup and isolated restore rehearsal.
- [ ] Confirm Sentry test event and alert delivery.
- [ ] Record deployment identifiers and rollback target for each application.
- [ ] Complete independent financial and security review.
- [ ] Obtain team and mentor release approval.

## Sign-off

| Reviewer | Evidence | Date |
| --- | --- | --- |
| Backend release owner | Pending | — |
| Client owners | Pending | — |
| Financial owner | Pending | — |
| Security reviewer | Pending | — |
| Mentor | Pending | — |
