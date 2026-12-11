# Digital Ethiopian Iqub Platform — Backend API

Centralized Node.js + Express.js Modular Monolith REST API (`/api/v1`).

## Setup

```powershell
cp .env.example .env
npm install
```

Fill in `.env` with your local MongoDB Atlas (`MONGODB_URI`), Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`), and allowed client origins (`FRONTEND_ORIGIN`, `DASHBOARD_ORIGIN`). Never commit `.env`.

## Scripts

- `npm run dev` — Start Express server with file watching (`src/server.js`)
- `npm start` — Start Express server
- `npm test` — Run Jest + Supertest test suite
- `npm run lint` — Run ESLint
- `npm run format:check` — Check Prettier formatting

## Endpoints (Foundation)

- `GET /api/v1/health` — Checks API, MongoDB Atlas, and Upstash Redis (`200` when healthy, `503` when degraded)

## Conventions

- **CORS:** Strictly allows `FRONTEND_ORIGIN` and `DASHBOARD_ORIGIN` only.
- **Errors:** Standardized JSON envelope `{ code, message, details }`.
