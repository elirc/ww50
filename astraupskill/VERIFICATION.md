# Evidence scope and reproduction

The recorded checks for this delivery use the project's full finite Vitest suite, a TypeScript check and the Next production build. Dependency installation and Prisma client generation are preparation steps, not substitutes for tests. Exact command arguments, terminal exit codes and logs are linked below when packaging completes. Failed attempts remain in the campaign history and do not count as passing validation.

The tests execute the actual service functions and repository adapters with injected module fixtures. They cover successful authorized lifecycle operations, malformed direct calls, transaction-local reads, tenant predicates, expected-hash comparison, active-count lock ordering, one-time response projection and simulated rollback on audit failure. Existing permission and validation tests remain in the suite alongside the added regressions.

There is no live PostgreSQL concurrency claim in this verification. The capacity test checks the parameterized FOR UPDATE query and its position before count and create. The competing-rotation test controls the observed snapshots and conditional result through mocks. The repository test then checks the real Prisma query shape. These layers provide useful evidence about the application contract but do not observe provider isolation, lock scheduling or transaction timeouts.

To reproduce, install dependencies using the delivered lockfile, generate the Prisma client from prisma/schema.prisma, and run the command table. Generation does not migrate or seed a database. Use a dedicated development database if you run the application itself, following the existing project setup documentation. This work does not rotate an external account's credentials or contact a key-management provider; all test material is synthetic.

The application's existing local authentication mechanism is retained. The organization lock protects cooperating create paths, not arbitrary external inserts. Concurrent list and detail reads are not presented as a global snapshot. Keep these limits explicit when extending the demo into an operational system. Before reviewing later changes, compare the preserved original snapshots, rerun relevant checks and update evidence to match the new source.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)

The final production build used an explicitly synthetic SESSION_SECRET and an inert database URL. No real account secret or database was required. next.config.ts now uses the supported top-level typedRoutes setting.

## Recorded command evidence

The full suite passed **23 tests**. Counts refer to tests, not commands.

| Check | Exact command arguments | Exit | Evidence |
|---|---|---:|---|
| `resume14-tests-02` | `["npm.cmd", "test", "--", "--pool", "threads", "--poolOptions.threads.singleThread", "--testTimeout", "30000"]` | 0 | [record](evidence/resume14-tests-02.json), [log](evidence/resume14-tests-02.log) |
| `resume14-types-01` | `["npm.cmd", "run", "typecheck"]` | 0 | [record](evidence/resume14-types-01.json), [log](evidence/resume14-types-01.log) |
| `resume14-build-02` | `["npm.cmd", "run", "build"]` | 0 | [record](evidence/resume14-build-02.json), [log](evidence/resume14-build-02.log) |
| `resume14-generate-01` | `["npm.cmd", "run", "prisma:generate"]` | 0 | [record](evidence/resume14-generate-01.json), [log](evidence/resume14-generate-01.log) |
