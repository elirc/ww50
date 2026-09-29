import { describe, expect, it, vi } from "vitest";

import { apiKeyRepository } from "@/repositories/apiKeyRepository";

describe("apiKeyRepository.findById", () => {
  it("binds both key id and organization id so one tenant cannot read another tenant's key", async () => {
    // Why this test exists: a missing org filter on credential reads is a direct tenant data leak.
    // Production bug caught: lookups by global key id accidentally exposing a different organization's key metadata.
    const findFirst = vi.fn().mockResolvedValue(null);
    const fakeDb = {
      apiKey: {
        findFirst
      }
    };

    await apiKeyRepository.findById(fakeDb as never, "org_1", "key_1");

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "key_1",
          organizationId: "org_1"
        }
      })
    );
  });
});

describe("conditional lifecycle writes", () => {
  it("requires tenant and ACTIVE status for configuration and revocation", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const db = { apiKey: { updateMany } } as never;
    await apiKeyRepository.updateConfiguration(db, { organizationId: "org", keyId: "key", updatedById: "actor", description: null });
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: "key", organizationId: "org", status: "ACTIVE" },
      data: expect.objectContaining({ description: null, expiresAt: undefined, updatedById: "actor" }),
    });
    await apiKeyRepository.revoke(db, { organizationId: "org", keyId: "key", updatedById: "actor" });
    expect(updateMany).toHaveBeenLastCalledWith({
      where: { id: "key", organizationId: "org", status: "ACTIVE" },
      data: { status: "REVOKED", updatedById: "actor" },
    });
  });

  it("compares the old secret hash in the actual rotation query", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const result = await apiKeyRepository.rotate({ apiKey: { updateMany } } as never, {
      organizationId: "org", keyId: "key", rotatedById: "actor", expectedSecretHash: "old",
      nextPrefix: "next", nextSecretHash: "new",
    });
    expect(result).toEqual({ count: 1 });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "key", organizationId: "org", status: "ACTIVE", secretHash: "old" },
      data: { prefix: "next", secretHash: "new", lastRotatedAt: expect.any(Date), updatedById: "actor" },
    });
  });
});
