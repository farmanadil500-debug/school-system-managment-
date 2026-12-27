import { RoleService } from "./role.service.js";

export class RoleController {
  static async listRoles(req, res) {
    const data = await RoleService.listRoles(req.user.schoolId);
    res.status(200).json({
      success: true,
      data,
    });
  }

  static async createRole(req, res) {
    const { name, description, baseRole, permissions } = req.body;
    const ip = req.ip || req.socket.remoteAddress || "";
    const role = await RoleService.createRole({
      schoolId: req.user.schoolId,
      name,
      description,
      baseRole,
      permissions,
      actorId: req.user.userId,
      actorRole: req.user.role,
      ip,
    });
    res.status(201).json({
      success: true,
      data: role,
    });
  }

  static async updateRole(req, res) {
    const { name, description, baseRole, permissions } = req.body;
    const ip = req.ip || req.socket.remoteAddress || "";
    const role = await RoleService.updateRole({
      id: req.params.id,
      schoolId: req.user.schoolId,
      name,
      description,
      baseRole,
      permissions,
      actorId: req.user.userId,
      actorRole: req.user.role,
      ip,
    });
    res.status(200).json({
      success: true,
      data: role,
    });
  }

  static async deleteRole(req, res) {
    const ip = req.ip || req.socket.remoteAddress || "";
    const result = await RoleService.deleteRole({
      id: req.params.id,
      schoolId: req.user.schoolId,
      actorId: req.user.userId,
      actorRole: req.user.role,
      ip,
    });
    res.status(200).json({
      success: true,
      data: result,
    });
  }
}
