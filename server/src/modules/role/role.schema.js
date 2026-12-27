import { z } from "zod";
import { ROLES } from "../../constants/index.js";

const BASE_ROLE_VALUES = [
  ROLES.ADMIN,
  ROLES.TEACHER,
  ROLES.ACCOUNTANT,
  ROLES.STUDENT,
  ROLES.PARENT,
];

export const createRoleSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Role name must be at least 2 characters")
      .max(60, "Role name cannot exceed 60 characters"),
    description: z.string().trim().max(200).optional().default(""),
    baseRole: z.enum(BASE_ROLE_VALUES).default(ROLES.TEACHER),
    permissions: z.array(z.string().trim().min(1)).optional(),
  }),
});

export const updateRoleSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Role name must be at least 2 characters")
      .max(60, "Role name cannot exceed 60 characters")
      .optional(),
    description: z.string().trim().max(200).optional(),
    baseRole: z.enum(BASE_ROLE_VALUES).optional(),
    permissions: z.array(z.string().trim().min(1)).optional(),
  }),
});
