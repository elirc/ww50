# Make rotation history describe the winning predecessor

Start with rotateApiKey and its original snapshot. Previously, a key could be read as ACTIVE before the transaction and then updated after another request had revoked it. The staged draft introduced a useful conditional predicate but still needed complete service validation, transaction-local authority checks and meaningful tests. The delivered service parses the reason before entering the transaction, reads membership and key through tx, and checks the existing role and lifecycle rules.

Secret generation happens only after those guards. The repository receives the observed secretHash as expectedSecretHash and the newly generated hash as nextSecretHash. It uses updateMany with organization ID, key ID, ACTIVE status and expected hash. The service requires exactly one affected row. A lost comparison throws ConflictError before creating a rotation history row or audit.

After success, apiKeyRotation.create stores the actual observed prefix and hash, and the service rereads the key inside the same transaction. The audit records safe prefix metadata and the operator reason. The response exposes the new plaintext only through its explicit one-time secret object. Hashes never belong in a browser DTO, even if the implementation considers them non-reversible.

Creation now parses its own schema and acquires the organization row lock before counting. Update parses a dedicated configuration schema that rejects an empty object. PATCH strips the HTTP action property before passing configuration to that strict schema. Expiry handling preserves undefined for an omitted field and null for an explicit clearing operation, so a name-only patch cannot accidentally erase expiry.

Use the source excerpt to locate the exact point after which history becomes legal. Removing the count check should break the stale-write tests; removing expectedSecretHash should break the real repository argument assertion.

## Source excerpt

From [src/services/apiKeyService.ts](../src/services/apiKeyService.ts).

```ts
      const rotated = await apiKeyRepository.rotate(tx, {
        organizationId,
        keyId,
        nextPrefix: material.prefix,
        nextSecretHash: material.secretHash,
        rotatedById: actor.userId,
        expectedSecretHash: existingKey.secretHash
      });
      if (rotated.count !== 1) throw new ConflictError("This API key changed before rotation.");
      await tx.apiKeyRotation.create({ data: { apiKeyId: keyId, rotatedById: actor.userId, previousPrefix: existingKey.prefix, previousSecretHash: existingKey.secretHash, reason } });
      const apiKey = await apiKeyRepository.findById(tx, organizationId, keyId);
      if (!apiKey) throw new NotFoundError("API key not found.");

      await auditLogRepository.create(tx, {
        organizationId,
        actorUserId: actor.userId,
        apiKeyId: keyId,
        action: "KEY_ROTATED",
        targetType: "api_key",
        targetId: keyId,
        summary: `Rotated API key ${existingKey.name}.`,
        metadata: {
          previousPrefix: existingKey.prefix,
          nextPrefix: material.prefix,
          reason
        }
      });
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
