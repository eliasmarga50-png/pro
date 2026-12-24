# Backend monitoring

The backend optionally reports named operational events to Sentry when
`SENTRY_DSN` is configured. The current events cover internal API failures
and dependency initialization failures. Repeated events are limited per
process to reduce alert volume.

The integration reports fixed messages and does not attach request bodies or
raw exceptions. Automatic SDK integrations are disabled. This limits diagnostic
detail; expanded instrumentation requires a separate review.

For a preview environment, an authorized operator should configure the
destination, trigger an approved test event, and record whether it appears in
the intended Sentry project and alert channel. No live alert has been sent or
verified by this repository.

See [Sentry's Node.js guidance](https://docs.sentry.io/platforms/javascript/guides/node/).
