# Organization API keys: validate, serialize and audit

This project is a Next.js and Prisma teaching application for organization-scoped API key management. The course focuses on creating, updating, revoking and rotating credentials without allowing stale operations to overwrite a revoked key. It also explains why an organization-wide key limit needs a serialization point, and why a one-time secret response must differ from ordinary metadata reads.

The implementation already had useful tenant predicates, role checks, response projection and transactional audit writes. The completed work extends those boundaries. Services now parse runtime inputs directly. Lifecycle reads and permission checks run inside their transaction. Configuration and rotation use conditional writes, and rotation compares the previous secret hash so two stale requests cannot both claim the same predecessor. Creation locks the organization row before counting its active keys.

You should understand async TypeScript functions, object schemas, HTTP status codes and basic database transactions. A tenant here is an organization. A conditional write succeeds only while its where predicate still matches. A transaction groups a credential change with its audit and rotation history. A DTO is the public response shape, intentionally excluding stored hashes. These terms have concrete implementations in apiKeyService.ts and apiKeyRepository.ts.

Install the project dependencies, generate the Prisma client, then run the finite Vitest suite, TypeScript check and production build recorded in VERIFICATION. Prisma generation creates code from the schema; it does not create or migrate your application database. The unit tests use repository and transaction fixtures and require no live PostgreSQL server. Running the application itself requires a dedicated development database and the existing local authentication setup.

Read chapters one through four before changing a lifecycle command. Attempt the practice cases before reading their solutions. Use the trace lab to explain exactly which statement decides a competing rotation, then compare that reasoning with the repository predicate and the test assertions.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
