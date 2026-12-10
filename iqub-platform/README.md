# Digital Ethiopian Iqub Platform

A mobile-friendly web platform that moves traditional Ethiopian Iqub rotating savings groups online in local Ethiopian Birr (ETB).

## Repository Structure

```text
iqub-platform/
├── backend/      # Centralized Node.js + Express.js Modular Monolith (/api/v1)
├── frontend/     # User-facing React app (Members, Group Leaders, Treasurers)
└── dashboard/    # Dedicated React Super-Admin portal (MFA-protected)
```

> Both `frontend/` and `dashboard/` connect exclusively to `backend/` over HTTPS. Neither client application connects directly to MongoDB Atlas, Upstash Redis, object storage, SMS gateways, or payment providers.

## Team Ownership

- **Elias Merga (Idea Owner):** `backend/` core (`app.js`, `server.js`, `src/config/`), Telebirr adapter, Draw & Payouts engine, CI/CD & Vercel ops
- **Daniel Takele:** `backend/` data models, shared API contracts, Append-Only Financial Ledger, manual receipt verification, Chapa adapter, reconciler
- **Mihiratu Chala:** `backend/` Iqub groups, cycles, penalties, SMS/in-app notifications, seeds, unit & E2E QA
- **Robe Dereje:** `backend/` phone OTP auth, JWT/MFA, two-tier RBAC, encrypted KYC service, and `dashboard/`
- **Hawetu Kibru:** `frontend/` (OTP/KYC screens, Member & Group Management dashboards, 3-language i18n)

## Local Setup

1. Copy `.env.example` to `.env` in each directory (`backend/`, `frontend/`, `dashboard/`).
2. Fill in local development credentials (never commit `.env` files).
3. Follow the team's Git workflow: branch from `develop`, open PRs into `develop`, and never commit directly to `main` or `develop`.
