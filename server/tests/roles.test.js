import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { signAccessToken } from "../src/utils/tokens.js";
import { sanitizeServerError } from "../src/utils/error-sanitizer.js";
import { ROLES } from "../src/constants/index.js";
import { Role } from "../src/modules/role/role.model.js";
import { User } from "../src/modules/user/user.model.js";

describe("Custom Roles & Error Sanitizer", () => {
  const schoolId = "60d5ec49f1b2c8b1f8e4e1a2";

  const createToken = (role) =>
    signAccessToken({
      sub: "60d5ec49f1b2c8b1f8e4e1a1",
      role,
      schoolId,
    });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("sanitizeServerError (Production Error Sanitization)", () => {
    it("should sanitize raw MongoDB Atlas DNS errors into safe 503 messages without exposing hostnames", () => {
      const rawErr = new Error("getaddrinfo ENOTFOUND ac-jpi83ue-shard-00-01.yd6yico.mongodb.net");
      rawErr.code = "ENOTFOUND";
      const result = sanitizeServerError(rawErr);

      expect(result.statusCode).toBe(503);
      expect(result.code).toBe("SERVICE_UNAVAILABLE");
      expect(result.message).not.toContain("mongodb.net");
      expect(result.message).not.toContain("ENOTFOUND");
      expect(result.message.toLowerCase()).toContain("internet");
    });

    it("should sanitize MongoServerSelectionError cleanly", () => {
      const rawErr = new Error("Could not connect to any servers in your MongoDB Atlas cluster.");
      rawErr.name = "MongoServerSelectionError";
      const result = sanitizeServerError(rawErr);

      expect(result.statusCode).toBe(503);
      expect(result.code).toBe("SERVICE_UNAVAILABLE");
    });
  });

  describe("GET & POST /api/v1/roles", () => {
    it("should return systemRoles, customRoles, and permissionCatalog", async () => {
      const adminToken = createToken(ROLES.SUPER_ADMIN);

      vi.spyOn(Role, "find").mockReturnValue({
        sort: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            {
              _id: "role-1",
              name: "Librarian",
              key: "librarian",
              baseRole: ROLES.TEACHER,
              permissions: ["students:read", "notices:read"],
            },
          ]),
        }),
      });
      vi.spyOn(User, "aggregate").mockResolvedValue([
        { _id: "librarian", count: 2 },
        { _id: ROLES.TEACHER, count: 5 },
      ]);

      const res = await request(app)
        .get("/api/v1/roles")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.systemRoles.length).toBe(6);
      expect(res.body.data.customRoles[0].name).toBe("Librarian");
      expect(res.body.data.customRoles[0].userCount).toBe(2);
      expect(res.body.data.permissionCatalog.length).toBeGreaterThan(0);
    });

    it("should create a new custom role type", async () => {
      const adminToken = createToken(ROLES.SUPER_ADMIN);

      vi.spyOn(Role, "findOne").mockResolvedValue(null);
      vi.spyOn(Role, "create").mockResolvedValue({
        _id: "role-new",
        name: "Vice Principal",
        key: "vice_principal",
        description: "Assists Principal",
        baseRole: ROLES.ADMIN,
        permissions: ["students:read", "students:write"],
        toJSON: () => ({
          _id: "role-new",
          name: "Vice Principal",
          key: "vice_principal",
          description: "Assists Principal",
          baseRole: ROLES.ADMIN,
          permissions: ["students:read", "students:write"],
        }),
      });

      const res = await request(app)
        .post("/api/v1/roles")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Vice Principal",
          description: "Assists Principal",
          baseRole: ROLES.ADMIN,
          permissions: ["students:read", "students:write"],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.key).toBe("vice_principal");
    });

    it("should deny custom role creation to teachers", async () => {
      const teacherToken = createToken(ROLES.TEACHER);
      const res = await request(app)
        .post("/api/v1/roles")
        .set("Authorization", `Bearer ${teacherToken}`)
        .send({
          name: "Coordinator",
          baseRole: ROLES.TEACHER,
        });

      expect(res.status).toBe(403);
    });
  });
});
