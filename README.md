# API key management portal

Keyrail is a Next.js + Prisma + PostgreSQL teaching app for managing per-organization API keys: create a key and see its secret once, list and inspect keys, change their configuration, rotate the secret, revoke, and read an organization audit log.

## Setup

1. Copy `.env.example` to `.env`. `src/lib/env.ts:9-19` validates it at import time: `DATABASE_URL` must be a URL and `SESSION_SECRET` must be at least 32 characters, or every server module that imports `env` throws.
2. `npm install`, then `npm run prisma:generate` and `npm run prisma:migrate` against a local PostgreSQL database.
3. `npm run db:seed` (note the script name, `package.json:14`), then `npm run dev`.
4. Checks: `npm test` (Vitest, five files under `tests/`), `npm run typecheck`, `npm run lint`.

## How it fits together

```
src/app/api/orgs/[orgId]/api-keys/...    route handlers
  withAuth                                src/lib/auth/withAuth.ts:19-30 → withRouteHandling (one try/catch)
  resolveActorFromRequest                 src/lib/auth/session.ts:55-77  HMAC cookie, user reloaded from DB
  apiKeyService                           src/services/apiKeyService.ts
    prisma.$transaction                   membership check, lock, write, audit in one transaction
      assertOrganizationPermission        src/lib/auth/permissions.ts:27-43
      assertCanManageKeyLifecycle         src/lib/auth/permissions.ts:45-68 (developers: own keys only)
      apiKeyRepository                    src/repositories/apiKeyRepository.ts (every where binds organizationId)
```

Key lifecycle rules worth knowing before you read further:

- **Create** (`apiKeyService.ts:106-162`): locks the `Organization` row with `SELECT ... FOR UPDATE` (`:111`) before counting active keys, so the 25-key cap (`:112-113`) cannot be raced. The plaintext secret is returned once and only its SHA-256 hash is stored (`src/lib/security/apiKeys.ts:18-33`).
- **Update / revoke** use `updateMany` with `status: "ACTIVE"` in the `where` (`apiKeyRepository.ts:118-147`) and treat a zero count as a conflict.
- **Rotate** (`apiKeyService.ts:268-330`) is compare-and-set on the old secret hash (`apiKeyRepository.ts:149-160`), so two concurrent rotations of the same key cannot both win; the losing call gets `409`.
- Roles (`permissions.ts:20-25`): `OWNER`/`ADMIN` everything; `DEVELOPER` read/create/update/rotate but not revoke, and only keys they created; `AUDITOR` read keys and audit logs. A platform `PLATFORM_ADMIN` bypasses membership entirely (`:32-34`).

## Known limits (read before reusing this design)

- **Demo login, not authentication.** `POST /api/auth/login` takes an email and an organization slug and issues a session if the user is a member (`src/services/sessionService.ts:35-77`). No password or identity provider is involved.
- **Session cookies carry no server-side expiry.** `maxAge` is 12 hours (`session.ts:87`), but the signed payload has no timestamp, so a copied cookie value is accepted until `SESSION_SECRET` changes. The user row is reloaded on every request (`:63-67`), so deleting the user does end the session.
- **Scopes, rate limits and expiry are stored, not enforced.** Nothing in `src/` verifies a presented API key, checks `expiresAt`, applies `requestsPerWindow`, or writes `lastUsedAt`; `hashApiKeySecret` is only called when generating material. `expiresAt` may also be set in the past (`src/lib/validation/apiKeySchemas.ts:4-6`).
- **Prefix entropy is small.** The stored `prefix` is the first 12 characters of `kr_live_<token>` (`apiKeys.ts:24-25`), i.e. only four random characters, and the schema does not make it unique (`prisma/schema.prisma:86`). It is a display hint, not an identifier.

## Learning material

- [API key lifecycle course](astraupskill/README.md): strict service inputs, organization locking, conditional rotation, one-time secrets and verification evidence.
- [Architecture](docs/architecture/README.md) and [learning notes](docs/learning/guided-reading-path.md).
- Role-tiered tracks: [architectural cartographer](docs/architectural-cartographer/README.md), [mission learning path](docs/mission-learning-path/README.md), [user-story build path](docs/user-story-build-path/README.md).
- [Codebase improvements and major issues](docs/codebase-improvements-and-major-issues.md), including a status update against the current code.
