# Digital Ethiopian Iqub Platform — User-Facing Frontend (`frontend/`)

Setup-only starter structure for the mobile-first React + Vite + Tailwind CSS + React Router user-facing web application (`HW1`–`HW5`):

- **Members (`Abal`)** — Phone OTP login, KYC verification, My Iqubs, contributions, read-only ledger, and live cycle draws (`HW2`, `HW3`)
- **Group Leaders (`Sebsabi`) & Treasurers (`Tsehafi`)** — Group creation, invite codes, member approvals, manual receipt verification, penalties, and Draw Control Center (`HW4`)

> **Backend boundary:** Connects exclusively to the centralized `backend/` REST API via `VITE_API_BASE_URL` (`/api/v1`). Never connect directly to MongoDB Atlas, Upstash Redis, object storage, SMS gateways, or payment providers from `frontend/`.

## Setup & Local Development

1. Copy `.env.example` to `.env`:
   ```powershell
   cp .env.example .env
   ```
2. Verify `VITE_API_BASE_URL` (default `http://localhost:5000/api/v1`) and `VITE_DEFAULT_LANG` (`en`). Never commit `.env`.
3. Install dependencies:
   ```powershell
   npm install
   ```

## Scripts

- `npm run dev` — Start Vite development server (`http://localhost:5173`)
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm test` — Run Vitest test suite
- `npm run lint` — Run ESLint on `src/`
- `npm run format` — Format source files with Prettier
- `npm run format:check` — Check Prettier formatting

## Folder Structure (Setup Stage)

- `public/` — Static public assets
- `src/api/` — Placeholder directory for centralized API client and endpoint registry
- `src/assets/` — Static images and icons
- `src/components/` — Placeholder directories (`common/`, `forms/`, `layout/`, `feedback/`, `ui/`)
- `src/config/` — Placeholder directory for environment and domain constants (`env.js`, `constants.js`)
- `src/constants/` — Placeholder directory for frontend constants
- `src/features/` — Placeholder feature modules (`auth/`, `kyc/`, `member/`, `group-admin/`)
- `src/hooks/` — Placeholder directory for reusable React hooks (`useLocale.js`)
- `src/locales/` — Placeholder files for English (`en/`), Amharic (`am/`), and Afaan Oromoo (`om/`)
- `src/routes/` — Placeholder directory for route configuration (`AppRouter.jsx`)
- `src/services/` — Placeholder directory for frontend service wrappers (`authService.js`, `storageService.js`)
- `src/styles/` — Placeholder directory for global styles and design tokens
- `src/tests/` — Placeholder directory for Vitest setup and tests (`setup.js`, `App.test.jsx`)
- `src/utils/` — Placeholder directory for formatters and validators (`formatters.js`, `phone.js`, `validators.js`)
- `src/App.jsx` & `src/main.jsx` — Starter entry-point placeholders (feature implementation begins in the next phase)

## Ownership

- **Owner:** Hawetu Kibru (`HW1`–`HW5`)
- **Collaborators:** Robe Dereje (Auth/KYC & Dashboard UI review), Daniel Takele (shared API contracts in `backend/docs/api/`)
