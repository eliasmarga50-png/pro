# Backend deployment

## Project settings

Create or link a Vercel project for this repository with
`iqub-platform/backend` as its root directory. The project uses the Express
preset, Node.js 24, `npm ci` and `npm run build:check`. The checked-in
`vercel.json` supplies the build settings.

Keep frontend and dashboard deployments separate. Their API base URLs must
point to the deployed backend's `/api/v1` endpoint. Confirm the intended
repository layout with the team before creating additional projects.

## Release validation

1. Run `npm ci`, `npm run lint`, `npm run format:check`, `npm test` and
   `npm run build:check` from the backend directory.
2. Confirm the environment has the variables required by `src/config/env.js`.
   In the authorized production environment, run
   `npm run validate:production-env`. This checks field presence and format
   without connecting to services. Use the intended values for each environment.
3. Deploy a preview through the approved Git workflow.
4. Run `npm run smoke:api -- https://<backend-host>` with the actual preview
   host. Confirm both clients use that backend and exercise their agreed
   integration journeys with test accounts.
5. Record the deployment identifier, test results and reviewer approval
   before promoting a release.

The smoke command checks API, MongoDB and Redis health. It does not prove
payment processing, client integration, or backup restoration.

Use `npm run smoke:clients -- <frontend-url> <dashboard-url> <backend-url>`
to check that both client pages and the backend health endpoint respond.
This HTTP check does not execute browser code. Verify the clients' actual API
requests through the agreed browser journeys separately.

## Deployment rollback

If a release fails validation, stop promotion. For a production regression,
identify the last known working deployment and confirm its data compatibility
before using Vercel's Instant Rollback. Check the health endpoint and client
journeys after rollback. Record the deployment identifiers and outcome.

Vercel may restore the earlier deployment's configuration. Check the current
project settings and deployment state before promoting a corrected build.
See [Vercel rollback guidance](https://vercel.com/docs/instant-rollback).
