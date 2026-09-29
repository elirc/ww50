# Expected reasoning and useful assertions

For the expiry exercise, the parsed nonempty string is converted to an ISO representation at validation and then to Date for persistence. A missing property remains undefined. Explicit null survives reparsing and instructs Prisma to clear the column. The name-only regression already demonstrates preservation of omitted expiry and description, while its second call demonstrates explicit clearing. Build the future-date case around that test rather than introducing a second independent implementation of patch semantics.

For the authorization exercise, AUDITOR has read permissions and cannot mutate credentials. DEVELOPER can create, update and rotate, but lifecycle checks restrict update and rotation to keys they created. Revocation remains an administrative permission. PLATFORM_ADMIN retains the existing bypass. The service obtains membership and key using the transaction client, then invokes the real permission functions before generating new material. A mock that always authorizes would make the exercise meaningless.

For the capacity exercise, all normal creators acquire the same organization row lock before counting. With twenty-four active keys, the first accepted request creates the twenty-fifth. A waiting creator counts after acquiring the lock and should reject at twenty-five. The current query-contract test establishes ordering and parameterization; a future PostgreSQL integration test should synchronize independent connections and verify the final count. Do not describe the mocked assertion as observing that database schedule.

For the route exercise, narrow input.action first. The revoke branch reads its validated reason and returns. Only the update branch destructures away action and forwards the remaining fields. The service schema should stay strict: loosening it to accept every transport-only key would hide a boundary mistake instead of correcting the caller.

A final review checks response ownership, tenant scoping and the winning write. Require positive controls, ensure secrets appear only in explicit one-time responses, and verify audit failure propagates through the transaction. Document mock limitations beside the evidence so another maintainer can decide which integration checks to add later.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
