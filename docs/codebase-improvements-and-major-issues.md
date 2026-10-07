# Codebase Improvements And Major Issues

This file is intentionally separate from the three learning suites. It records senior-level critique, improvement ideas, and potential major issues found during inspection.

## What Is Strong

- The codebase has clear layering: App Router pages/components, React Query hooks, API routes, validation, services, repositories, and Prisma schema are separated (`src/app/orgs/[orgId]/keys/page.tsx:1-16`, `src/components/api-keys/ApiKeyListScreen.tsx:18-55`, `src/hooks/useApiKeys.ts:25-59`, `src/app/api/orgs/[orgId]/api-keys/route.ts:14-32`, `src/lib/validation/apiKeySchemas.ts:15-37`, `src/services/apiKeyService.ts:70-329`, `src/repositories/apiKeyRepository.ts:47-160`, `prisma/schema.prisma:1-143`).
- Tenant isolation is treated as a core invariant through compound schema uniqueness and repeated repository org binding (`prisma/schema.prisma:105-107`, `src/repositories/apiKeyRepository.ts:49-82`, `src/repositories/apiKeyRepository.ts:118-160`).
- Sensitive key lifecycle mutations write audit logs in transactions, which protects operational traceability (`src/services/apiKeyService.ts:118-149`, `src/services/apiKeyService.ts:182-212`, `src/services/apiKeyService.ts:241-313`).
- The app avoids storing plaintext API key secrets and only returns plaintext at creation/rotation time (`src/lib/security/apiKeys.ts:18-33`, `src/services/apiKeyService.ts:151-165`, `src/services/apiKeyService.ts:315-327`).

## Major Issues Or Risks

1. Production authentication is not implemented. The current login flow accepts seeded demo email and organization slug, checks membership, and writes a signed cookie; it does not verify a password, magic link, SSO token, or external identity provider assertion (`src/components/api-keys/LoginForm.tsx:28-63`, `src/app/api/auth/login/route.ts:14-27`, `src/services/sessionService.ts:35-76`).

2. Cookie-authenticated mutating endpoints do not show an explicit CSRF token pattern. Cookies are HTTP-only, `sameSite: "lax"`, and `secure` in production, but POST/PATCH mutation routes do not appear to verify a CSRF header/token (`src/lib/auth/session.ts:79-89`, `src/app/api/orgs/[orgId]/api-keys/route.ts:26-32`, `src/app/api/orgs/[orgId]/api-keys/[keyId]/route.ts:20-32`, `src/app/api/orgs/[orgId]/api-keys/[keyId]/rotate/route.ts:14-21`).

3. API key hashing uses plain SHA-256. Generated secrets are high entropy, which helps, but a production secret-verification design should consider a keyed HMAC/pepper or other threat-model-specific storage strategy (`src/lib/security/apiKeys.ts:18-33`).

4. Key list endpoint lacks pagination. The repository lists all matching keys for an organization and orders by `updatedAt`, while audit logs are capped at 100 (`src/repositories/apiKeyRepository.ts:49-72`, `src/repositories/auditLogRepository.ts:29-46`).

5. Key detail audit filtering happens client-side. `KeyDetailScreen` fetches org-level audit logs and filters by `targetId`, which is manageable with the current cap but should move into the endpoint/repository for scale and precision (`src/components/api-keys/KeyDetailScreen.tsx:23-24`, `src/components/api-keys/KeyDetailScreen.tsx:178`, `src/repositories/auditLogRepository.ts:29-46`).

6. Setup documentation is incomplete in the repo root. Scripts, env example, and seed file exist, but no root README or database startup definition was found in the inspected file list (`package.json:5-15`, `.env.example:1-3`, `prisma/seed.ts:1-106`).

7. Test coverage is risk-focused but narrow. Existing tests cover validation, tenant isolation, authorization response mapping, and revoked-state transition, but no component tests, database integration tests, create/rotate transaction tests, or signed-session tamper tests were found (`tests/validation-boundary.test.ts:5-20`, `tests/data-isolation.test.ts:5-27`, `tests/auth-permissions.test.ts:19-44`, `tests/state-transition.test.ts:20-58`, `src/lib/auth/session.ts:31-53`, `src/services/apiKeyService.ts:118-149`).

8. UI affordances are not role-aware. The server enforces permissions, but lifecycle buttons are rendered without role/ownership gating in `KeyDetailScreen`, which can create avoidable failed actions for auditors/developers (`src/components/api-keys/KeyDetailScreen.tsx:97-103`, `src/lib/auth/permissions.ts:20-68`).

## Improvement Plan

1. Add production authentication: integrate passwordless, SSO, or another real identity provider before session issuance. Impact critical, effort large (`src/app/api/auth/login/route.ts:14-27`, `src/services/sessionService.ts:35-76`).

2. Add CSRF protection for mutating cookie-auth endpoints. Impact high, effort medium (`src/lib/auth/session.ts:79-89`, `src/app/api/orgs/[orgId]/api-keys/route.ts:26-32`).

3. Add pagination and query bounds for key listing. Impact high, effort medium (`src/repositories/apiKeyRepository.ts:49-72`, `src/lib/validation/apiKeySchemas.ts:22-25`).

4. Add targeted audit-log filtering by `targetId` and optionally `action`. Impact medium-high, effort medium (`src/app/api/orgs/[orgId]/audit-logs/route.ts:11-16`, `src/repositories/auditLogRepository.ts:29-46`, `src/components/api-keys/KeyDetailScreen.tsx:178`).

5. Add integration tests around key create/rotate/revoke transactions and audit records. Impact high, effort medium (`src/services/apiKeyService.ts:118-149`, `src/services/apiKeyService.ts:241-313`).

6. Add signed-session tamper test. Impact medium-high, effort small (`src/lib/auth/session.ts:31-53`).

7. Add role-aware UI using `/api/me` while keeping server checks authoritative. Impact medium, effort medium (`src/hooks/useSession.ts:14-19`, `src/app/api/me/route.ts:11-24`, `src/lib/auth/permissions.ts:20-68`, `src/components/api-keys/KeyDetailScreen.tsx:97-103`).

8. Add root setup docs or a Docker Compose file for PostgreSQL. Impact high for onboarding, effort small-medium (`package.json:12-14`, `.env.example:1-3`, `prisma/seed.ts:1-106`).

## Status Against The Current Code

Re-checked against this clone; citations above that pointed past the end of `src/repositories/apiKeyRepository.ts` (now 161 lines) and `src/lib/validation/apiKeySchemas.ts` (now 37 lines) have been remapped to the same functions.

- Issue 6 (no root README) is resolved: `README.md` now covers setup, the request path and known limits.
- Issue 7 (narrow tests) is partly resolved: `tests/service-boundaries.test.ts` adds 15 service-level cases covering create locking and the 25-key cap (`:47`, `:61`), configuration validation (`:76`, `:83`), developer ownership (`:91`), rotation compare-and-set and one-time secret (`:111`, `:121`), revocation (`:148`), hash redaction (`:155`) and audit-failure rollback in a transaction fixture (`:161`). There is still no database integration test, component test or signed-session tamper test.
- Issues 1-5 and 8 are unchanged.

## Additional Issues Found On Re-Check

9. Scopes, rate limits and expiry are configuration only. No code path verifies a presented API key, compares `expiresAt` with the current time, applies `requestsPerWindow`/`windowSeconds`, or updates `lastUsedAt`; `hashApiKeySecret` is called only from `generateApiKeyMaterial` (`src/lib/security/apiKeys.ts:18-33`). An expired key stays `ACTIVE`, and `dateInputSchema` accepts past dates (`src/lib/validation/apiKeySchemas.ts:4-6`).
10. Signed session values have no embedded expiry or issued-at; the 12-hour `maxAge` (`src/lib/auth/session.ts:79-89`) is enforced only by the browser. Signature checks are constant-time (`:44-50`) and the user is reloaded per request (`:63-67`), but a leaked cookie cannot be invalidated short of rotating `SESSION_SECRET`.
11. The displayed `prefix` contains only four random characters (`src/lib/security/apiKeys.ts:23-25`) and is not unique in the schema (`prisma/schema.prisma:86`), so it should never be used to look a key up.
12. Rotation history keeps every previous secret hash (`previousSecretHash` written at `src/services/apiKeyService.ts:295`) with no grace-period reader. Keeping hashes of retired secrets has no current use and enlarges what a database leak exposes.
13. Failed logins are not audited; only `LOGIN_SUCCEEDED` is written (`src/services/sessionService.ts:55-62`), and the unknown-email error message differs from the wrong-organization message (`:38-52`), which lets a caller enumerate seeded emails.
