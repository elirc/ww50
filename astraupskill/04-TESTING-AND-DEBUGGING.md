# Keep test doubles attached to the real boundaries

Vitest hoists module mock factories. The original lifecycle test referenced ordinary top-level mock variables from a hoisted factory, which could fail before the test reached the service. Its fixtures now use vi.hoisted. Each service-boundary test resets mock behavior and supplies the actual repository exports imported by apiKeyService. The transaction mock invokes the callback with a distinct tx object, making accidental use of the outer Prisma client observable.

Positive tests create, update, rotate and revoke authorized keys. Negative tests reject missing membership, another developer's key, already revoked keys, unknown fields and invalid reasons. Input failures must happen before transaction entry or secret generation. Conditional-write failures must create neither history nor audit. Detail-response tests inspect nested recent rotations to ensure a previous hash does not leak through a seemingly harmless relation.

The two-rotation fixture returns detached snapshots with the same old hash, then lets the conditional mock accept only its current persisted hash. Exactly one call may fulfill, and only one history and audit may appear. This proves service orchestration under a controlled competing snapshot; the separate adapter test proves the expected hash actually enters Prisma's where clause. It is not a timing benchmark or live database stress test.

The rollback fixture mutates its simulated hash and history count, then throws from audit creation. Its transaction wrapper restores the snapshot and rethrows. The assertion demonstrates that the service keeps those operations inside one callback and propagates failure. PostgreSQL integration would be needed to observe provider rollback directly.

Debug failures by locating the boundary first. A short reason should fail schema validation, not reach a status conflict. A forbidden actor should never generate material. A zero conditional count should map to conflict, while an unrelated database outage remains an unexpected error. Keep these outcomes distinct when adding a retry strategy.

## Source excerpt

From [tests/service-boundaries.test.ts](../tests/service-boundaries.test.ts).

```ts
  it("allows just one simulated rotation from the same observed hash", async () => {
    let persistedHash = "old-hash";
    h.rotate.mockImplementation(async (_tx, input) => {
      if (persistedHash !== input.expectedSecretHash) return { count: 0 };
      persistedHash = input.nextSecretHash;
      return { count: 1 };
    });
    const results = await Promise.allSettled([apiKeyService.rotateApiKey(actor, "org", "key"), apiKeyService.rotateApiKey(actor, "org", "key")]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(h.history).toHaveBeenCalledOnce();
    expect(h.audit).toHaveBeenCalledOnce();
  });
```

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
