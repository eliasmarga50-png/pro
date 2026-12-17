# Digital Ethiopian Iqub — Super-Admin Dashboard (RB4)

React + Vite + Tailwind CSS Super-Admin portal for KYC verification, Chapa/Telebirr payment reconciliation, webhook delivery inspection, dispute tracking, and platform analytics.

## Setup

```sh
cd iqub-platform/dashboard
cp .env.example .env
npm install
npm run dev
```

## Environment Variables

Defined in `.env.example` (copy to `.env`; never commit `.env`):

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:5000/api/v1` | Backend REST API base URL |
| `VITE_APP_MODE` | `admin` | Application mode identifier |
| `VITE_USE_MOCKS` | `true` | Enables JSON mock fixtures under `src/api/mocks/` when backend APIs are offline |

## Available Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — Run ESLint across the dashboard source
- `npm test` — Run Vitest + Testing Library unit/component tests

## Security & API Boundaries

- Communicates only with the REST API configured at `VITE_API_BASE_URL` (`POST /auth/otp/request`, `POST /auth/otp/verify`, `GET /admin/kyc`, `PATCH /admin/kyc/{userId}`, `GET /admin/reconciliation`, `PATCH /payouts/{id}/retry`).
- Access tokens are held strictly in memory (never `localStorage` or `sessionStorage`).
- All admin routes require `role === "SUPER_ADMIN"` and `mfaVerified === true`.
- MFA verification currently uses a clearly marked mock (`TODO(MFA-endpoint)`) in `src/features/auth/mfaVerification.js`.
- KYC signed ID document URLs are fetched on demand and never cached or logged.
