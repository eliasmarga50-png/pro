# Security Audit, Webhook Review & Threat Matrix — Digital Ethiopian Iqub

**Owner:** Robe Dereje (RB5 — Security Audit & Penetration Testing)  
**Scope:** `backend/`, `dashboard/`, `frontend/`  
**Version:** 1.0  

## 1. Two-Tier RBAC Authorization Matrix

| Endpoint | Public | Authenticated `USER` | `USER` + `kycStatus=VERIFIED` | `GROUP_LEADER` / `GROUP_TREASURER` | `SUPER_ADMIN` (no MFA) | `SUPER_ADMIN` (MFA verified) |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /api/v1/health` | 200 / 503 | 200 / 503 | 200 / 503 | 200 / 503 | 200 / 503 | 200 / 503 |
| `POST /api/v1/auth/otp/request` | 200 (rate-limited) | 200 | 200 | 200 | 200 | 200 |
| `POST /api/v1/auth/otp/verify` | 200 (rate-limited) | 200 | 200 | 200 | 200 | 200 |
| `POST /api/v1/auth/kyc` | 401 | 201 | 201 | 201 | 201 | 201 |
| `POST /api/v1/admin/mfa/verify` | 401 | 403 | 403 | 403 | 200 | 200 |
| `GET /api/v1/admin/kyc` | 401 | 403 | 403 | 403 | **403 (`MFA_REQUIRED`)** | 200 |
| `PATCH /api/v1/admin/kyc/:userId` | 401 | 403 | 403 | 403 | **403 (`MFA_REQUIRED`)** | 200 |
| Join group / Receive payout (gated by `requireKycVerified`) | 401 | **403 (`KYC_REQUIRED`)** | Allowed | Allowed | **403 (`KYC_REQUIRED`)** | Allowed if verified |
| Draw / Receipt verify (gated by `requireGroupRole`) | 401 | 403 | 403 | Allowed | 403 | Allowed (oversight) |

## 2. Payment Webhook Security Review

### Chapa (`POST /api/v1/webhooks/chapa`)
- Signature header must be verified with **HMAC-SHA256** using `crypto.timingSafeEqual` (`verifyChapaWebhookSignature`).
- Always verify against the raw request body, not a re-serialized JSON object.
- Re-query Chapa's verify endpoint before crediting the append-only ledger.
- Enforce sparse unique index on `providerRef` (`tx_ref`) to reject duplicate webhooks without double-crediting.

### Telebirr (`POST /api/v1/webhooks/telebirr`)
- Signature must be verified with **RSA-SHA256** using Telebirr's official public key (`verifyTelebirrWebhookSignature`).
- Enforce `OutTradeNo` idempotency key prior to ledger append.
- Reject missing, malformed, or tampered signatures with `401`/`403`.

## 3. OWASP / Auth Threat Controls

| Threat | Mitigation Implemented | Verification Test |
| --- | --- | --- |
| OTP brute-force / flooding | Strict Redis-backed rate limit + 5-attempt lockout + 5-min TTL | `tests/auth.test.js`, `tests/security/security-audit.test.js` |
| OTP replay attack | Salted SHA-256 hash deleted immediately on first valid verify | `tests/auth.test.js` |
| JWT algorithm confusion / tampering | Strict `alg: 'HS256'` check, `typ: 'JWT'`, `iss` check, `timingSafeEqual` signature check | `tests/security/security-audit.test.js` |
| Refresh token replay | Refresh token stored in `HttpOnly` cookie with JTI rotation & revocation on logout/refresh | `tests/auth.test.js` |
| Admin privilege escalation without MFA | `requireSuperAdminMfa()` blocks all `/api/v1/admin/kyc*` calls with `403 MFA_REQUIRED` | `tests/rbac-mfa.test.js` |
| Public exposure of KYC ID documents | AES-256-GCM encryption at rest; zero public URLs; 5-min HMAC-signed URLs with `no-store` | `tests/kyc.test.js` |
| Forged payment webhooks | Timing-safe HMAC-SHA256 (Chapa) and RSA-SHA256 (Telebirr) verifiers | `tests/security/security-audit.test.js` |
| PII leakage in logs | `maskPhoneNumber`, `maskDocumentNumber`, and `redactPii` helpers | `tests/security/security-audit.test.js` |
