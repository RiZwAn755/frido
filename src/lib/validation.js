import { z } from "zod";
import { ApiError } from "./errors";
import { REASONS, RESOLUTIONS, STATUSES } from "./rules";

const text = (max) => z.string().trim().min(1, "Required").max(max);

const requestFields = {
  customerName: text(120),
  customerEmail: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  customerPhone: z.string().trim().max(20).nullish().transform((v) => v || null),
  orderNumber: text(40).transform((v) => v.toUpperCase()),
  itemSku: text(40).transform((v) => v.toUpperCase()),
  itemName: text(160),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1").max(1000),
  reason: z.enum(REASONS),
};

export const createRequestSchema = z.object(requestFields).strict();

export const updateRequestSchema = z
  .object(requestFields)
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, "Send at least one field to update");

export const transitionSchema = z
  .object({
    to: z.enum(STATUSES),
    resolution: z.enum(RESOLUTIONS).nullish(),
    refundAmount: z.number().max(99999999).nullish(),
  })
  .strict();

export const noteSchema = z.object({ body: text(2000) }).strict();

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(STATUSES).optional(),
  reason: z.enum(REASONS).optional(),
  sort: z.enum(["createdAt", "updatedAt", "customerName", "status"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join(".") || null,
      message: issue.message,
    }));
    throw new ApiError(422, "VALIDATION_FAILED", "Some fields are missing or invalid", details);
  }
  return result.data;
}