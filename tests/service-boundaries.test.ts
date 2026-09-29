import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedActor } from "@/types/auth";

const h = vi.hoisted(() => ({
  transaction: vi.fn(), membership: vi.fn(), find: vi.fn(), count: vi.fn(), create: vi.fn(),
  update: vi.fn(), revoke: vi.fn(), rotate: vi.fn(), audit: vi.fn(), material: vi.fn(),
  lock: vi.fn(), history: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ prisma: { $transaction: h.transaction } }));
vi.mock("@/repositories/organizationRepository", () => ({ organizationRepository: { findMembershipForUser: h.membership } }));
vi.mock("@/repositories/apiKeyRepository", () => ({ apiKeyRepository: {
  findById: h.find, countActiveByOrganization: h.count, create: h.create,
  updateConfiguration: h.update, revoke: h.revoke, rotate: h.rotate,
} }));
vi.mock("@/repositories/auditLogRepository", () => ({ auditLogRepository: { create: h.audit } }));
vi.mock("@/lib/security/apiKeys", () => ({ generateApiKeyMaterial: h.material }));
import { apiKeyService } from "@/services/apiKeyService";
import { AuthorizationError, ConflictError, NotFoundError } from "@/lib/http/errors";

const actor: AuthenticatedActor = { userId: "user", name: "Admin", email: "test@example.com", platformRole: "USER", activeOrganizationId: "org" };
const tx = { $queryRaw: h.lock, apiKeyRotation: { create: h.history } };
const key = { id: "key", organizationId: "org", createdById: "user", name: "Sample key", status: "ACTIVE", prefix: "old-prefix", secretHash: "old-hash", rotations: [{ id: "rotation", previousSecretHash: "older-hash", previousPrefix: "older-prefix" }] };
const valid = { name: "  New key  ", scopes: ["READ_EVENTS" as const], rateLimit: { requestsPerWindow: 10, windowSeconds: 60 } };

beforeEach(() => {
  vi.resetAllMocks();
  h.transaction.mockImplementation((work) => work(tx));
  h.membership.mockResolvedValue({ role: "ADMIN", organizationId: "org", userId: "user" });
  h.find.mockImplementation(async () => structuredClone(key));
  h.count.mockResolvedValue(24);
  h.create.mockImplementation(async (_tx, input) => ({ ...key, ...input }));
  h.update.mockResolvedValue({ count: 1 });
  h.revoke.mockResolvedValue({ count: 1 });
  h.rotate.mockResolvedValue({ count: 1 });
  h.material.mockReturnValue({ prefix: "new-prefix", secretHash: "new-hash", plaintextSecret: "one-time", preview: "preview" });
});

describe("API key service boundaries", () => {
  it("validates direct create calls before transaction or secret generation", async () => {
    for (const payload of [{ ...valid, organizationId: "foreign" }, { ...valid, rateLimit: { requestsPerWindow: 0, windowSeconds: 60 } }, { ...valid, scopes: [] }]) {
      await expect(apiKeyService.createApiKey(actor, "org", payload)).rejects.toThrow();
    }
    expect(h.transaction).not.toHaveBeenCalled();
    expect(h.material).not.toHaveBeenCalled();
  });

  it("locks the organization before counting and creating, with normalized input and a single audit", async () => {
    const result = await apiKeyService.createApiKey(actor, "org", valid);
    expect(h.membership).toHaveBeenCalledWith(tx, "org", "user");
    expect(h.lock.mock.calls[0][0].join("?")).toContain('FROM "Organization" WHERE id = ? FOR UPDATE');
    expect(h.lock.mock.calls[0][1]).toBe("org");
    expect(h.lock.mock.invocationCallOrder[0]).toBeLessThan(h.count.mock.invocationCallOrder[0]);
    expect(h.count.mock.invocationCallOrder[0]).toBeLessThan(h.create.mock.invocationCallOrder[0]);
    expect(h.create).toHaveBeenCalledWith(tx, expect.objectContaining({ name: "New key", organizationId: "org", secretHash: "new-hash", createdById: "user" }));
    expect(h.audit).toHaveBeenCalledOnce();
    expect(result.secret.plaintext).toBe("one-time");
    expect(JSON.stringify(result)).not.toContain("new-hash");
    expect(JSON.stringify(h.audit.mock.calls)).not.toContain("one-time");
  });

  it("rejects the 26th active key before material or writes", async () => {
    h.count.mockResolvedValue(25);
    await expect(apiKeyService.createApiKey(actor, "org", valid)).rejects.toBeInstanceOf(ConflictError);
    expect(h.material).not.toHaveBeenCalled();
    expect(h.create).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("rejects missing membership before acquiring a creation lock", async () => {
    h.membership.mockResolvedValue(null);
    await expect(apiKeyService.createApiKey(actor, "org", valid)).rejects.toBeInstanceOf(AuthorizationError);
    expect(h.lock).not.toHaveBeenCalled();
    expect(h.material).not.toHaveBeenCalled();
  });

  it("rejects empty, unknown, malformed and forged configuration fields before transaction", async () => {
    for (const input of [{}, { name: undefined }, { status: "ACTIVE" }, { expiresAt: "bad" }, { scopes: ["invalid"] }]) {
      await expect(apiKeyService.updateApiKey(actor, "org", "key", input as never)).rejects.toThrow();
    }
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("preserves omitted fields and distinguishes explicit null expiry and description", async () => {
    await apiKeyService.updateApiKey(actor, "org", "key", { name: " Renamed " });
    expect(h.update).toHaveBeenLastCalledWith(tx, expect.objectContaining({ name: "Renamed", description: undefined, expiresAt: undefined, scopes: undefined }));
    await apiKeyService.updateApiKey(actor, "org", "key", { description: null, expiresAt: null });
    expect(h.update).toHaveBeenLastCalledWith(tx, expect.objectContaining({ description: null, expiresAt: null, name: undefined }));
    expect(h.find).toHaveBeenCalledWith(tx, "org", "key");
  });

  it("requires a scoped existing key and rejects another developer's key", async () => {
    h.find.mockResolvedValueOnce(null);
    await expect(apiKeyService.updateApiKey(actor, "org", "key", { name: "Valid" })).rejects.toBeInstanceOf(NotFoundError);
    h.membership.mockResolvedValue({ role: "DEVELOPER" });
    h.find.mockResolvedValue({ ...key, createdById: "other" });
    await expect(apiKeyService.rotateApiKey(actor, "org", "key")).rejects.toBeInstanceOf(AuthorizationError);
    expect(h.update).not.toHaveBeenCalled();
    expect(h.material).not.toHaveBeenCalled();
  });

  it.each(["update", "rotate", "revoke"] as const)("turns a lost %s conditional write into conflict without audit or history", async (operation) => {
    h[operation].mockResolvedValue({ count: 0 });
    const call = operation === "update" ? apiKeyService.updateApiKey(actor, "org", "key", { name: "Valid" })
      : operation === "rotate" ? apiKeyService.rotateApiKey(actor, "org", "key")
      : apiKeyService.revokeApiKey(actor, "org", "key", "Revocation reason");
    await expect(call).rejects.toBeInstanceOf(ConflictError);
    expect(h.history).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("records the actual predecessor only after winning rotation and returns the one-time secret", async () => {
    const result = await apiKeyService.rotateApiKey(actor, "org", "key", " Scheduled rotation ");
    expect(h.rotate).toHaveBeenCalledWith(tx, expect.objectContaining({ expectedSecretHash: "old-hash", nextSecretHash: "new-hash" }));
    expect(h.history).toHaveBeenCalledWith({ data: expect.objectContaining({ previousSecretHash: "old-hash", previousPrefix: "old-prefix", reason: "Scheduled rotation" }) });
    expect(h.rotate.mock.invocationCallOrder[0]).toBeLessThan(h.history.mock.invocationCallOrder[0]);
    expect(h.audit).toHaveBeenCalledOnce();
    expect(result.secret.plaintext).toBe("one-time");
    expect(JSON.stringify(result)).not.toContain("hash");
  });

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

  it("rejects already revoked configuration and rotation before generating material", async () => {
    h.find.mockResolvedValue({ ...key, status: "REVOKED" });
    await expect(apiKeyService.updateApiKey(actor, "org", "key", { name: "Valid" })).rejects.toBeInstanceOf(ConflictError);
    await expect(apiKeyService.rotateApiKey(actor, "org", "key")).rejects.toBeInstanceOf(ConflictError);
    expect(h.material).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("validates revocation and rotation reasons at direct service entry", async () => {
    await expect(apiKeyService.revokeApiKey(actor, "org", "key", "short")).rejects.toThrow();
    await expect(apiKeyService.rotateApiKey(actor, "org", "key", "short")).rejects.toThrow();
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("revokes once with transaction-local reads and audit", async () => {
    await expect(apiKeyService.revokeApiKey(actor, "org", "key", "Revocation reason")).resolves.toEqual({ success: true });
    expect(h.find).toHaveBeenCalledWith(tx, "org", "key");
    expect(h.revoke).toHaveBeenCalledWith(tx, { organizationId: "org", keyId: "key", updatedById: "user" });
    expect(h.audit).toHaveBeenCalledWith(tx, expect.objectContaining({ action: "KEY_REVOKED" }));
  });

  it("keeps current and previous secret hashes out of detail responses", async () => {
    const result = await apiKeyService.getApiKey(actor, "org", "key");
    expect(result.recentRotations?.[0].previousPrefix).toBe("older-prefix");
    expect(JSON.stringify(result)).not.toContain("hash");
  });

  it("propagates audit failure inside the same rollback-capable transaction fixture", async () => {
    let persisted = { hash: "old-hash", history: 0 };
    h.transaction.mockImplementation(async (work) => {
      const before = structuredClone(persisted);
      try { return await work(tx); } catch (error) { persisted = before; throw error; }
    });
    h.rotate.mockImplementation(async (_tx, input) => { persisted.hash = input.nextSecretHash; return { count: 1 }; });
    h.history.mockImplementation(async () => { persisted.history++; });
    h.audit.mockRejectedValue(new Error("audit unavailable"));
    await expect(apiKeyService.rotateApiKey(actor, "org", "key")).rejects.toThrow("audit unavailable");
    expect(persisted).toEqual({ hash: "old-hash", history: 0 });
    expect(h.audit.mock.calls[0][0]).toBe(tx);
  });
});
