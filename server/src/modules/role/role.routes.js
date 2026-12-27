import { Router } from "express";
import { RoleController } from "./role.controller.js";
import { createRoleSchema, updateRoleSchema } from "./role.schema.js";
import { validate } from "../../middleware/validate.js";
import { authenticate, requireRoles } from "../../middleware/auth.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { ROLES } from "../../constants/index.js";

const router = Router();

router.use(authenticate, requireRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN));

router.get("/", asyncHandler(RoleController.listRoles));
router.post("/", validate(createRoleSchema), asyncHandler(RoleController.createRole));
router.patch("/:id", validate(updateRoleSchema), asyncHandler(RoleController.updateRole));
router.delete("/:id", asyncHandler(RoleController.deleteRole));

export default router;
