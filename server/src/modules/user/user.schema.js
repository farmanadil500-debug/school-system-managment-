import { z } from "zod";
import { USER_STATUS_LIST } from "../../constants/index.js";

const roleFieldSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Please select a valid role")
  .max(50, "Role key is too long")
  .regex(/^[a-z0-9_-]+$/, "Role key must only contain letters, numbers, hyphens, or underscores");

export const createUserSchema = z.object({
  body: z
    .object({
      email: z.string().email("Invalid email address").optional().or(z.literal("")),
      phone: z.string().trim().min(5, "Phone number is too short").optional().or(z.literal("")),
      password: z.string().min(8, "Password must be at least 8 characters"),
      role: roleFieldSchema,
      staffId: z.string().optional().nullable(),
      guardianId: z.string().optional().nullable(),
      studentId: z.string().optional().nullable(),
    })
    .refine(
      (data) => (data.email && data.email.length > 0) || (data.phone && data.phone.length > 0),
      {
        message: "At least one of email or phone number is required",
        path: ["email"],
      }
    ),
});

export const updateUserSchema = z.object({
  body: z.object({
    role: roleFieldSchema.optional(),
    status: z.enum(USER_STATUS_LIST).optional(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
  }),
});

export const listUsersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    role: roleFieldSchema.optional(),
    status: z.enum(USER_STATUS_LIST).optional(),
    q: z.string().optional(),
  }),
});
