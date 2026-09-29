# Three different concurrency boundaries

An ACTIVE read is only a snapshot. Another request can revoke the key before a later update executes. Moving the read into a transaction is useful, but a transaction alone does not make an unconditional update reject that stale decision. The ACTIVE requirement must reach updateMany's where clause. A zero count then means the service did not win permission to perform that lifecycle mutation.

Rotation needs a stronger predicate than ACTIVE. Two requests can read the same active key and its old hash. If both later update by ID and status only, each can overwrite the other's new secret and each can write history claiming the same predecessor. Comparing expectedSecretHash makes only one of those stale writes match. A later request that rereads the new hash can legitimately perform a subsequent rotation; that is a different history step.

The active-key limit is an aggregate rule across rows. Each creation locks the same Organization row before counting ACTIVE keys and creating another. The parameterized SELECT FOR UPDATE supplies an organization-scoped serialization point. Requests for different organizations can use different rows. This rule depends on creation paths honoring that same lock; it is not a database constraint that automatically governs arbitrary external inserts.

Finally, transaction atomicity groups credential data, history and audit. An audit exception propagates out of the callback so Prisma can roll back the unit of work. The tests verify callback grouping with a rollback-capable fixture and inspect the actual conditional query arguments. They do not claim to have executed PostgreSQL lock contention or rollback against a live server.

Runtime validation solves a separate problem. TypeScript declarations disappear, so every mutating service parses the supplied value. Strict schemas reject unknown fields and empty patches. Parsed strings are normalized before persistence, and omitted optional fields remain distinct from explicit null.

## Source excerpt

From [src/repositories/apiKeyRepository.ts](../src/repositories/apiKeyRepository.ts).

```ts
  rotate(db: DatabaseClient, input: RotateApiKeyInput) {
    return db.apiKey.updateMany({
      // Multi-tenant boundary: rotation writes also bind `(id, organizationId)` so a valid key id from another org cannot be mutated.
      where: { id: input.keyId, organizationId: input.organizationId, status: "ACTIVE", secretHash: input.expectedSecretHash },
      data: {
        prefix: input.nextPrefix,
        secretHash: input.nextSecretHash,
        lastRotatedAt: new Date(),
        updatedById: input.rotatedById,
      },
    });
  }
};
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
