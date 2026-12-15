# Digital Ethiopian Iqub Platform

This repository contains the team project for the Digital Ethiopian Iqub Platform. It has a centralized Node.js/Express backend, a React frontend, and a separate React administration dashboard.

## Repository structure

- `iqub-platform/backend/` - Express modular-monolith REST API
- `iqub-platform/frontend/` - Member and group-management web application
- `iqub-platform/dashboard/` - Super-Admin dashboard
- `iqub-platform/backend/src/modules/` - Backend feature modules
- `iqub-platform/backend/tests/` - Backend tests
- `Iqub_Platform_System_Design.md` - Project architecture and requirements

## Setup completed

1. Verified that Git repository root is `pro/`.
2. Found and fetched the team branches from GitHub.
3. Created and connected the local `develop` branch to `origin/develop`.
4. Created the backend branch `feature/backend/dani`.
5. Based the backend branch on `origin/feature/be-express-foundation`.
6. Copied `iqub-platform/backend/.env.example` to the untracked local `.env`.
7. Installed backend dependencies with `npm ci`.
8. Confirmed that the existing backend health tests passed.

## Backend work completed

From the system design, the append-only ledger and audit requirements were implemented:

- Added `LedgerEntry` Mongoose model.
- Added `AuditLog` Mongoose model.
- Added indexes for common ledger and audit queries.
- Prevented updates and deletions on ledger and audit records.
- Added support for compensating `CORRECTION` ledger entries.
- Added append-only model tests.
- Added ESLint 10 flat configuration.
- Added Prettier configuration for the existing single-quote style.
- Removed the obsolete lint-disable comment from the shared error handler.

The implementation is designed around the system-design rule that ledger entries and audit logs must never be changed or deleted. Corrections must be recorded as new entries.

## Validation

The backend validation currently passes:

```text
npm test
2 test suites passed
11 tests passed

npm run lint
passed

npm run format:check
passed
```

## Git work completed

- Active branch: `feature/backend/dani`
- Commit: `50bc626 feat(backend): add append-only ledger and audit models`
- Remote branch: `origin/feature/backend/dani`
- Pull request target: `develop`

The implementation is available at:

```text
https://github.com/eliasmarga50-png/pro/pull/new/feature/backend/dani
```

Do not commit `.env`, database credentials, Redis credentials, payment secrets, or SMS API keys.

## Start working locally

```powershell
cd "C:\Users\A\Desktop\Class Materials\Software Tools\iqub-project\pro"
git switch feature/backend/dani
git pull --ff-only
cd iqub-platform\backend
npm run dev
```

Fill in the local credentials in:

```text
iqub-platform/backend/.env
```

## Sync the latest team code

```powershell
cd "C:\Users\A\Desktop\Class Materials\Software Tools\iqub-project\pro"
git fetch origin
git switch develop
git pull --ff-only origin develop
git switch feature/backend/dani
git merge develop
```

Resolve merge conflicts if Git reports them, then validate and commit.

## Before a commit

Run these commands from `iqub-platform/backend`:

```powershell
npm test
npm run lint
npm run format:check
```

Commit and push:

```powershell
cd "C:\Users\A\Desktop\Class Materials\Software Tools\iqub-project\pro"
git add iqub-platform/backend
git diff --cached --stat
git diff --cached
git commit -m "feat(backend): describe the change"
git push
```

## Pull request and merge process

1. Open the pull-request link above.
2. Set the base branch to `develop`.
3. Set the compare branch to `feature/backend/dani`.
4. Add a clear title and summary.
5. Ask Elias Merga or Daniel Takele to review the change.
6. Wait for review approval and passing checks.
7. Choose the team's merge method, normally **Squash and merge**.
8. After merging, update local branches:

```powershell
git switch develop
git pull --ff-only origin develop
git branch -d feature/backend/dani
git fetch origin --prune
```
