# Data Retention & Privacy Policy — Digital Ethiopian Iqub Platform

**Owner:** Robe Dereje (RB3 — Auth, KYC, Security & Privacy)  
**Scope:** `backend/`, `dashboard/`, `frontend/`  
**Version:** 1.0  

## 1. Purpose

This policy defines how personally identifiable information (PII), Know Your Customer (KYC) identity documents, financial ledger entries, and audit logs are encrypted, accessed, retained, and redacted across the Digital Ethiopian Iqub Platform.

## 2. Retention Schedule

| Data Category | Storage Location | Retention Period | Deletion / Anonymization Rule |
| --- | --- | --- | --- |
| Append-only financial ledger (`ledgerEntries`) | MongoDB Atlas | **7 years** minimum | Never updated or deleted. Corrections use compensating `CORRECTION` entries. |
| Audit logs (`auditLogs`) | MongoDB Atlas | **7 years** minimum | Strictly append-only. PII masked prior to write. |
| Payouts & contributions | MongoDB Atlas | **7 years** minimum | Retained for financial reconciliation and dispute resolution. |
| KYC identity documents (National / Fayda ID) | Encrypted object storage (Cloudinary / AWS S3 private bucket) | **7 years** after last active group cycle or account closure | Encrypted at rest (AES-256-GCM / provider SSE). Zero public URLs. Purged after retention expiry. |
| KYC metadata & review decisions | MongoDB Atlas (`kycSubmissions`) | **7 years** | Stores masked ID number only (`****1234`), reviewer ID, timestamp, and rejection reason. |
| OTP codes | Upstash Redis | **5 minutes** TTL | Stored exclusively as salted SHA-256 hashes. Deleted immediately upon verification. |
| Revoked refresh token JTIs | Upstash Redis | Remaining JWT lifetime (max **7 days**) | Auto-expires via Redis TTL. |

## 3. Access Control & Encryption

1. **Encryption at rest:** All uploaded KYC identity documents and Super-Admin TOTP MFA secrets are encrypted using **AES-256-GCM** before persistence.
2. **Short-lived signed URLs:** KYC documents are never exposed via public URLs. Super-Admins with verified MFA receive HMAC-signed URLs valid for **5 minutes** with `Cache-Control: no-store, private`.
3. **Participation gate:** Users with `kycStatus !== 'VERIFIED'` are blocked by server-side middleware (`requireKycVerified`) from joining Iqub groups or receiving winner payouts.

## 4. PII Redaction in Logs

Application logs, error payloads, and audit metadata must redact:
- Phone numbers (masked as `+25191****89`)
- JWT access tokens and refresh cookies
- OTP codes and MFA verification codes
- Raw National/Fayda ID numbers (masked to last 4 characters)
- Payment gateway secrets and raw KYC storage keys
