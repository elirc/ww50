# Locate authority, writes and public responses

The routes under src/app/api/orgs/[orgId]/api-keys resolve the actor through withAuth, read route parameters and parse request bodies. PATCH uses a discriminated action schema: revoke has a reason, while update contains configuration fields. The route removes the action discriminator before calling the strict configuration service. That keeps the service's direct input contract independent of the HTTP command envelope.

apiKeyService.ts coordinates the workflow. It obtains membership through organizationRepository and delegates authorization to permissions.ts. Lifecycle methods read the key with both organization ID and key ID using the transaction client supplied by Prisma. Missing records become NotFoundError; a forbidden role or foreign developer-owned key becomes AuthorizationError. Those guards precede secret generation and writes.

apiKeyRepository.ts owns Prisma query construction. updateConfiguration requires ACTIVE status. rotate additionally requires the previously read secretHash. revoke already required ACTIVE and retains that rule. Services interpret an affected-row count of zero as ConflictError, then skip audit and history. Successful rotation records the previous hash and prefix only after winning its conditional write, using the same transaction client.

The service constructs public responses explicitly. Ordinary detail responses contain metadata and recent rotation descriptions, never previousSecretHash. Create and rotate have a separate one-time secret object. The stored secretHash travels into persistence but must not appear in the response or audit metadata. Read the security helper to distinguish plaintext, prefix, preview and hash before adding another credential-related field.

The test modules separate service orchestration from adapter queries. service-boundaries.test.ts injects repositories actually consumed by the service; data-isolation.test.ts calls the real adapter against a query-spying client. Their combined evidence connects business decisions to the persisted predicates.

## Source excerpt

From [src/repositories/apiKeyRepository.ts](../src/repositories/apiKeyRepository.ts).

```ts
  updateConfiguration(db: DatabaseClient, input: UpdateApiKeyInput) {
    return db.apiKey.updateMany({
      // Multi-tenant boundary: configuration updates require id, organizationId and ACTIVE status so writes stay inside the tenant.
      where: { id: input.keyId, organizationId: input.organizationId, status: "ACTIVE" },
      data: {
        name: input.name,
        description: input.description,
        scopes: input.scopes,
        requestsPerWindow: input.requestsPerWindow,
        windowSeconds: input.windowSeconds,
        expiresAt: input.expiresAt,
        updatedById: input.updatedById
      },
    });
  },
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
