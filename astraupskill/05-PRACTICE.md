# Exercise expiry, authorization and contention

Exercise one: add a service test for a configuration update containing only a future expiresAt value. Assert that it becomes a Date in the repository input and that description, name and scopes remain omitted. Follow it with an explicit null expiry and confirm that the repository receives null. Then pass an invalid date and verify that no transaction begins. Explain why treating a missing value and null as interchangeable would erase data during partial updates.

Exercise two: use an AUDITOR membership to attempt creation, rotation and revocation. Verify the real permission helper rejects each operation before secret generation, mutation, history or audit. Add an authorized DEVELOPER control that rotates a key they created, and a denied case with a different createdById. Do not mock the permission helper itself; that would remove the boundary the exercise intends to test.

Exercise three: extend the creation lock contract assertion. Check that the lock is parameterized with the requested organization ID, happens before countActiveByOrganization, and that the count uses the same tx object as create and audit. Demonstrate why a lock after the count allows two requests to observe twenty-four keys and both decide to insert. Describe the separate live-database test you would use to verify two concurrent creations at that boundary.

Exercise four: add a route-level PATCH test that distinguishes the update envelope from configuration fields. A valid action update with only name should reach the strict service without the action property. An action revoke must use the reason branch and never call updateApiKey. An unexpected client actor ID should fail schema validation rather than silently override the established actor.

For each exercise, state one accepted result and one rejected result, plus the state that must remain unchanged on rejection. Keep fresh fixtures between tests and avoid relying on call history from a previous scenario. Record the actual finite test result before describing an exercise as complete.

## Course navigation

[README](README.md) / [01-CODEBASE-MAP](01-CODEBASE-MAP.md) / [02-CONCEPTS](02-CONCEPTS.md) / [03-WORKED-CHANGE](03-WORKED-CHANGE.md) / [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) / [05-PRACTICE](05-PRACTICE.md) / [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) / [07-TRACE-LAB](07-TRACE-LAB.md) / [VERIFICATION](VERIFICATION.md)
