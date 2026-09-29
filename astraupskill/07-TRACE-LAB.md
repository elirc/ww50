# Two rotations and a concurrent revoke

Start with active key K in organization O, prefix P and hash H. Two authorized requests A and B enter separate transactions and read the same key snapshot. Both pass the role and ownership guards. A generates new material with hash H1; B generates different material with hash H2. Neither plaintext has been returned to a caller yet.

A executes updateMany with K, O, ACTIVE and secretHash H. It matches one row and changes the stored prefix and hash. A writes history describing P and H, rereads K and writes its audit. Its transaction commits, and only then does the service return A's plaintext. The response cannot accidentally contain H because it is assembled from selected fields and a separate secret object.

B's stale predicate still requires H. Once A's accepted write is visible, that predicate no longer matches. B receives count zero and throws ConflictError. It writes no history and no audit and returns no new plaintext. If B later refreshes and intentionally retries, it may observe H1 and perform a subsequent valid rotation. That later operation must describe H1 as its predecessor.

Now replace A with a revocation. The row becomes REVOKED. B's rotation fails its ACTIVE predicate even if the old hash is unchanged. A configuration update using the same stale ACTIVE snapshot also fails its conditional status check. This is why transaction-local reads alone were insufficient: the write needs the lifecycle condition too.

Finally, make the audit fail after a successful conditional rotation. The exception escapes the transaction callback, so the intended database outcome is rollback of the key update and history. The unit fixture models that rollback to verify grouping. Explain where a real PostgreSQL test would observe lock waiting and transaction rollback, and distinguish those observations from the controlled service test already present.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
