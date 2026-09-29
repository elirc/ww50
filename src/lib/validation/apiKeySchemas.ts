import { ApiScope } from "@prisma/client";
import { z } from "zod";

const dateInputSchema = z.string().trim()
  .refine((value) => value === "" || Number.isFinite(Date.parse(value)), "Must be a valid date-time.")
  .transform((value) => value === "" ? null : new Date(value).toISOString()).nullable();
const rateLimitSchema = z.object({
  requestsPerWindow: z.number().int().min(1).max(100_000),
  windowSeconds: z.number().int().min(1).max(86_400),
}).strict();
export const listApiKeysQuerySchema = z.object({
  status: z.enum(["ACTIVE", "REVOKED"]).optional(),
  search: z.string().trim().max(80).optional(),
}).strict();
export const createApiKeySchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(240).optional().nullable(),
  scopes: z.array(z.nativeEnum(ApiScope)).min(1).max(8),
  rateLimit: rateLimitSchema,
  expiresAt: dateInputSchema.optional(),
}).strict();
const partialFields = createApiKeySchema.partial();
export const apiKeyConfigurationSchema = partialFields.refine(
  (input) => Object.values(input).some((value) => value !== undefined),
  "Provide at least one configuration field.",
);
export const revokeApiKeySchema = z.object({
  action: z.literal("revoke"),
  reason: z.string().trim().min(10).max(240),
}).strict();
export const updateApiKeySchema = z.discriminatedUnion("action", [
  partialFields.extend({ action: z.literal("update") }), revokeApiKeySchema,
]).refine((input) => input.action !== "update" || Object.entries(input).some(([key, value]) => key !== "action" && value !== undefined),
  "Provide at least one configuration field.");
export const rotateApiKeySchema = z.object({
  reason: z.string().trim().min(10).max(240).optional(),
}).strict();
