import mongoose from "mongoose";
import { Role } from "./role.model.js";
import { User } from "../user/user.model.js";
import { ApiError } from "../../utils/api-error.js";
import { logAuditEvent } from "../../utils/audit.js";
import { ROLES, ROLE_LIST, ROLE_PERMISSIONS, SYSTEM_ROLE_META, PERMISSION_CATALOG } from "../../constants/index.js";

function slugifyRoleKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

export class RoleService {
  /**
   * List built-in system roles and school-specific custom roles with user counts.
   */
  static async listRoles(schoolId) {
    const schoolObjectId = mongoose.Types.ObjectId.isValid(schoolId)
      ? new mongoose.Types.ObjectId(schoolId)
      : schoolId;
    const [customRoles, counts] = await Promise.all([
      Role.find({ schoolId }).sort({ createdAt: -1 }).lean(),
      User.aggregate([
        { $match: { schoolId: schoolObjectId } },
        { $group: { _id: "$role", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = {};
    for (const row of counts) {
      if (row?._id) countMap[row._id] = row.count;
    }

    const systemRoles = ROLE_LIST.map((key) => ({
      key,
      name: SYSTEM_ROLE_META[key]?.label || key,
      description: SYSTEM_ROLE_META[key]?.description || "",
      isSystem: true,
      baseRole: key,
      permissions: ROLE_PERMISSIONS[key] || [],
      userCount: countMap[key] || 0,
    }));

    const formattedCustom = customRoles.map((r) => ({
      ...r,
      isSystem: false,
      userCount: countMap[r.key] || 0,
    }));

    return {
      systemRoles,
      customRoles: formattedCustom,
      permissionCatalog: PERMISSION_CATALOG,
    };
  }

  /**
   * Create a custom role type for this school.
   */
  static async createRole({ schoolId, name, description, baseRole, permissions, actorId, actorRole, ip }) {
    const key = slugifyRoleKey(name);
    if (!key || key.length < 2) {
      throw ApiError.badRequest("Please provide a valid role name containing letters or numbers.");
    }

    if (ROLE_LIST.includes(key)) {
      throw ApiError.conflict(`"${name}" conflicts with a built-in system role. Please choose a different name.`);
    }

    const existing = await Role.findOne({ schoolId, key });
    if (existing) {
      throw ApiError.conflict(`A role named "${existing.name}" already exists.`);
    }

    const resolvedPermissions =
      Array.isArray(permissions) && permissions.length > 0
        ? [...new Set(permissions)]
        : [...(ROLE_PERMISSIONS[baseRole] || ROLE_PERMISSIONS[ROLES.TEACHER] || [])];

    const role = await Role.create({
      schoolId,
      name: name.trim(),
      key,
      description: (description || "").trim(),
      baseRole,
      permissions: resolvedPermissions,
      createdBy: actorId,
    });

    await logAuditEvent({
      schoolId,
      actorId,
      actorRole,
      action: "ROLE_CREATE",
      entityType: "Role",
      entityId: role._id,
      after: { name: role.name, key: role.key, baseRole: role.baseRole },
      ip,
    });

    return { ...role.toJSON(), isSystem: false, userCount: 0 };
  }

  /**
   * Update a custom role type.
   */
  static async updateRole({ id, schoolId, name, description, baseRole, permissions, actorId, actorRole, ip }) {
    const role = await Role.findOne({ _id: id, schoolId });
    if (!role) {
      throw ApiError.notFound("Custom role not found");
    }

    const before = {
      name: role.name,
      description: role.description,
      baseRole: role.baseRole,
      permissions: role.permissions,
    };

    if (name !== undefined) role.name = name.trim();
    if (description !== undefined) role.description = description.trim();
    if (baseRole !== undefined) role.baseRole = baseRole;
    if (Array.isArray(permissions)) role.permissions = [...new Set(permissions)];

    await role.save();

    await logAuditEvent({
      schoolId,
      actorId,
      actorRole,
      action: "ROLE_UPDATE",
      entityType: "Role",
      entityId: role._id,
      before,
      after: {
        name: role.name,
        description: role.description,
        baseRole: role.baseRole,
        permissions: role.permissions,
      },
      ip,
    });

    const userCount = await User.countDocuments({ schoolId, role: role.key });
    return { ...role.toJSON(), isSystem: false, userCount };
  }

  /**
   * Delete a custom role type (blocked if users are still assigned to it).
   */
  static async deleteRole({ id, schoolId, actorId, actorRole, ip }) {
    const role = await Role.findOne({ _id: id, schoolId });
    if (!role) {
      throw ApiError.notFound("Custom role not found");
    }

    const assignedCount = await User.countDocuments({ schoolId, role: role.key });
    if (assignedCount > 0) {
      throw ApiError.conflict(
        `Cannot delete "${role.name}" because ${assignedCount} user account(s) are currently assigned to it. Please reassign those users first.`
      );
    }

    await role.deleteOne();

    await logAuditEvent({
      schoolId,
      actorId,
      actorRole,
      action: "ROLE_DELETE",
      entityType: "Role",
      entityId: role._id,
      before: { name: role.name, key: role.key },
      ip,
    });

    return { message: `Role "${role.name}" deleted successfully.` };
  }
}
