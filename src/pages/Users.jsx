import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from "react";
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Shield,
  ShieldPlus,
  KeyRound,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  RefreshCw,
  Pencil,
  Trash2,
  Lock,
  Layers,
} from "lucide-react";
import { apiFetch } from "../lib/api-client";
import {
  fetchRolesAPI,
  createRoleAPI,
  updateRoleAPI,
  deleteRoleAPI,
  updateUserAPI,
} from "../lib/roles-api";
import { ROLES, ROLE_LABELS, ROLE_PERMISSIONS, getRoleLabel } from "../lib/permissions";
import { useAuth } from "../lib/auth-context";
import { useToast } from "../components/Toast";
import { getCachedData, setCachedData, invalidateCachePrefix } from "../lib/data-cache";

const BASE_ROLE_TEMPLATES = [
  { value: ROLES.TEACHER, label: "Teacher Access (Attendance, Marks, Timetable)" },
  { value: ROLES.ACCOUNTANT, label: "Accountant Access (Fees, Vouchers, Finance Reports)" },
  { value: ROLES.ADMIN, label: "Administrator Access (Full Academic & Staff Ops)" },
  { value: ROLES.STUDENT, label: "Student Portal Access (View Own Academic Records)" },
  { value: ROLES.PARENT, label: "Parent Portal Access (Monitor Children)" },
];

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const { push } = useToast();

  // Tabs: "users" | "roles"
  const [activeTab, setActiveTab] = useState("users");
  const tabsRef = useRef(null);
  const tabButtonRefs = useRef({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, ready: false });

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const usersCacheKey = `users:${roleFilter}:${searchQuery.trim()}`;
  const rolesCacheKey = "roles:catalog";

  const [users, setUsers] = useState(() => getCachedData(usersCacheKey) || []);
  const [isLoading, setIsLoading] = useState(() => getCachedData(usersCacheKey) === undefined);
  const [error, setError] = useState("");

  const initialRolesData = getCachedData(rolesCacheKey);
  const [systemRoles, setSystemRoles] = useState(() => initialRolesData?.systemRoles || []);
  const [customRoles, setCustomRoles] = useState(() => initialRolesData?.customRoles || []);
  const [permissionCatalog, setPermissionCatalog] = useState(
    () => initialRolesData?.permissionCatalog || []
  );
  const [rolesLoading, setRolesLoading] = useState(() => initialRolesData === undefined);

  // Modals
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [resetModalUser, setResetModalUser] = useState(null);
  const [editUserTarget, setEditUserTarget] = useState(null);
  const [roleModalState, setRoleModalState] = useState(null); // null | { mode: "create" | "edit", role?: ... }
  const [deleteRoleTarget, setDeleteRoleTarget] = useState(null);

  useLayoutEffect(() => {
    const updatePill = () => {
      const el = tabButtonRefs.current[activeTab];
      if (!el) return;
      setPillStyle({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    updatePill();
    const container = tabsRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updatePill);
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeTab]);

  // Combined selectable role options for dropdowns (built-in + custom)
  const assignableRoles = useMemo(() => {
    const builtIn = Object.entries(ROLE_LABELS)
      .filter(([key]) => currentUser?.role === ROLES.SUPER_ADMIN || key !== ROLES.SUPER_ADMIN)
      .map(([key, label]) => ({ key, label, isCustom: false }));

    const custom = customRoles.map((r) => ({
      key: r.key,
      label: r.name,
      isCustom: true,
    }));

    return [...builtIn, ...custom];
  }, [customRoles, currentUser?.role]);

  // Load roles (SWR background refresh)
  const loadRoles = async ({ forceRefresh = false } = {}) => {
    const cached = getCachedData(rolesCacheKey);
    if (cached && !forceRefresh) {
      setSystemRoles(cached.systemRoles || []);
      setCustomRoles(cached.customRoles || []);
      setPermissionCatalog(cached.permissionCatalog || []);
      setRolesLoading(false);
    } else if (!cached) {
      setRolesLoading(true);
    }

    try {
      const res = await fetchRolesAPI();
      if (res?.data) {
        setCachedData(rolesCacheKey, res.data);
        setSystemRoles(res.data.systemRoles || []);
        setCustomRoles(res.data.customRoles || []);
        setPermissionCatalog(res.data.permissionCatalog || []);
      }
    } catch (err) {
      if (!cached) {
        push(err.message || "Failed to load role definitions", "error");
      }
    } finally {
      setRolesLoading(false);
    }
  };

  // Load users (SWR background refresh — zero repeated spinner on revisit!)
  const loadUsers = async ({ forceSpinner = false } = {}) => {
    const cached = getCachedData(usersCacheKey);
    if (cached !== undefined && !forceSpinner) {
      setUsers(cached);
      setIsLoading(false);
    } else if (cached === undefined || forceSpinner) {
      if (cached === undefined) setIsLoading(true);
    }

    setError("");
    try {
      const queryParams = new URLSearchParams();
      if (roleFilter) queryParams.append("role", roleFilter);
      if (searchQuery.trim()) queryParams.append("q", searchQuery.trim());

      const res = await apiFetch(`/api/v1/users?${queryParams.toString()}`);
      if (res?.data) {
        setCachedData(usersCacheKey, res.data);
        setUsers(res.data);
      }
    } catch (err) {
      if (cached === undefined) {
        setError(err.message || "Failed to load users");
      } else {
        push("Showing previously loaded users — could not refresh right now.", "warning");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleConfirmDeleteRole = async () => {
    if (!deleteRoleTarget) return;
    try {
      await deleteRoleAPI(deleteRoleTarget._id);
      push(`Role "${deleteRoleTarget.name}" deleted.`, "success");
      setDeleteRoleTarget(null);
      invalidateCachePrefix("roles:");
      loadRoles({ forceRefresh: true });
    } catch (err) {
      push(err.message || "Could not delete role type.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Users & Role Management
          </h1>
          <p className="text-sm text-slate-500">
            Manage portal user accounts, custom role types, and role permissions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRoleModalState({ mode: "create" })}
            className="btn-secondary"
          >
            <ShieldPlus className="h-4 w-4 text-brand-600" />
            New Role Type
          </button>
          <button
            type="button"
            onClick={() => setCreateUserOpen(true)}
            className="btn-primary"
          >
            <UserPlus className="h-4 w-4" />
            Create New User
          </button>
        </div>
      </div>

      {/* Smooth Sliding Tab Switcher */}
      <div
        ref={tabsRef}
        className="relative flex w-full max-w-md items-center gap-1.5 overflow-x-auto scroll-smooth rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${pillStyle.left}px, 0, 0)`,
            width: `${pillStyle.width}px`,
            opacity: pillStyle.ready ? 1 : 0,
          }}
          className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 z-0 rounded-xl bg-brand-600 shadow-sm transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        />
        <button
          type="button"
          ref={(el) => {
            tabButtonRefs.current.users = el;
          }}
          onClick={() => setActiveTab("users")}
          className={`relative z-10 flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            activeTab === "users"
              ? "text-white"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>User Accounts ({users.length})</span>
        </button>
        <button
          type="button"
          ref={(el) => {
            tabButtonRefs.current.roles = el;
          }}
          onClick={() => setActiveTab("roles")}
          className={`relative z-10 flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            activeTab === "roles"
              ? "text-white"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Role Types ({systemRoles.length + customRoles.length})</span>
        </button>
      </div>

      {/* TAB 1: USER ACCOUNTS */}
      {activeTab === "users" && (
        <div key="tab-users" className="space-y-4 animate-fade-in">
          {/* Filters bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadUsers()}
                placeholder="Search by email or phone…"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-xs font-semibold text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                >
                  <option value="">All Roles</option>
                  {assignableRoles.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => loadUsers({ forceSpinner: true })}
                className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                title="Refresh list"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Error state */}
          {error && (
            <div className="flex items-center gap-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Users Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">User / Contact</th>
                  <th className="px-5 py-3.5">Assigned Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Joined Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                      <p className="mt-2 text-xs">Loading user accounts…</p>
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <Users className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-sm font-semibold text-slate-600">No users found</p>
                      <p className="text-xs text-slate-400">
                        Try adjusting your filter or search query
                      </p>
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr
                      key={u._id}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-800">{u.email || "No email"}</p>
                        {u.phone && <p className="text-xs text-slate-400">{u.phone}</p>}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-slate-800 dark:text-brand-300 dark:ring-1 dark:ring-slate-700">
                          <Shield className="h-3 w-3" />
                          {getRoleLabel(u, customRoles)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {u.status === "active" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            <XCircle className="h-3 w-3" /> {u.status}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditUserTarget(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            <Pencil className="h-3 w-3 text-slate-400" />
                            Edit Role
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetModalUser(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-transparent px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            <KeyRound className="h-3 w-3 text-slate-400" />
                            Reset Pass
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CUSTOM ROLE TYPES & PERMISSIONS */}
      {activeTab === "roles" && (
        <div key="tab-roles" className="space-y-6 animate-fade-in">
          {/* Custom Roles Section */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Custom Role Types</h2>
                <p className="text-xs text-slate-500">
                  Create school-specific roles (e.g., Vice Principal, Coordinator, Librarian, Fee Clerk) and assign them to users.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleModalState({ mode: "create" })}
                className="btn-primary self-start sm:self-auto"
              >
                <ShieldPlus className="h-4 w-4" />
                Add Role Type
              </button>
            </div>

            {rolesLoading ? (
              <div className="py-10 text-center text-slate-400">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                <p className="mt-2 text-xs">Loading role types…</p>
              </div>
            ) : customRoles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
                <ShieldPlus className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  No custom role types created yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Add Role Type&rdquo; to create roles like Vice Principal, Librarian, or Exam Controller.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {customRoles.map((role) => (
                  <div
                    key={role._id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            <Shield className="h-3 w-3" />
                            Custom Role
                          </span>
                          <h3 className="mt-1.5 text-base font-bold text-slate-900">{role.name}</h3>
                          <p className="text-[11px] font-mono text-slate-400">
                            Key: {role.key} · Base: {ROLE_LABELS[role.baseRole] || role.baseRole}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {role.userCount || 0} user(s)
                        </span>
                      </div>
                      {role.description && (
                        <p className="mt-2 text-xs text-slate-600">{role.description}</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(role.permissions || []).slice(0, 6).map((perm) => (
                          <span
                            key={perm}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            {perm}
                          </span>
                        ))}
                        {(role.permissions || []).length > 6 && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800">
                            +{role.permissions.length - 6} more
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setRoleModalState({ mode: "edit", role })}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteRoleTarget(role)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Built-In System Roles */}
          <div className="card p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-400" />
                Built-In System Roles
              </h2>
              <p className="text-xs text-slate-500">
                Core system roles included by default for standard school operations.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {systemRoles.map((sr) => (
                <div
                  key={sr.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-800">{sr.name}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                      {sr.userCount || 0} user(s)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{sr.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createUserOpen && (
        <CreateUserModal
          assignableRoles={assignableRoles}
          onClose={() => setCreateUserOpen(false)}
          onOpenRoleBuilder={() => {
            setCreateUserOpen(false);
            setRoleModalState({ mode: "create" });
          }}
          onSuccess={() => {
            setCreateUserOpen(false);
            invalidateCachePrefix("users:");
            invalidateCachePrefix("roles:");
            loadUsers({ forceSpinner: true });
            loadRoles({ forceRefresh: true });
            push("User account created successfully!", "success");
          }}
        />
      )}

      {/* Edit User Role / Status Modal */}
      {editUserTarget && (
        <EditUserRoleModal
          user={editUserTarget}
          assignableRoles={assignableRoles}
          customRoles={customRoles}
          currentUserRole={currentUser?.role}
          onClose={() => setEditUserTarget(null)}
          onSuccess={() => {
            setEditUserTarget(null);
            invalidateCachePrefix("users:");
            invalidateCachePrefix("roles:");
            loadUsers({ forceSpinner: true });
            loadRoles({ forceRefresh: true });
            push("User role and status updated!", "success");
          }}
        />
      )}

      {/* Reset Password Modal */}
      {resetModalUser && (
        <ResetPasswordModal user={resetModalUser} onClose={() => setResetModalUser(null)} />
      )}

      {/* Create / Edit Role Type Modal */}
      {roleModalState && (
        <RoleTypeModal
          mode={roleModalState.mode}
          initialRole={roleModalState.role}
          permissionCatalog={permissionCatalog}
          onClose={() => setRoleModalState(null)}
          onSuccess={(savedRole) => {
            const wasEdit = roleModalState.mode === "edit";
            setRoleModalState(null);
            if (savedRole) {
              setCustomRoles((prev) =>
                wasEdit
                  ? prev.map((r) => (r._id === savedRole._id ? { ...r, ...savedRole } : r))
                  : [savedRole, ...prev.filter((r) => r.key !== savedRole.key)]
              );
            }
            invalidateCachePrefix("roles:");
            invalidateCachePrefix("users:");
            loadRoles({ forceRefresh: true });
            loadUsers();
            push(
              wasEdit
                ? `Role "${savedRole.name}" updated!`
                : `Role "${savedRole.name}" created! You can now assign it to users.`,
              "success"
            );
          }}
        />
      )}

      {/* Delete Role Confirmation Modal */}
      {deleteRoleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Delete Role Type?</h3>
            <p className="mt-1.5 text-xs text-slate-500">
              Are you sure you want to delete{" "}
              <span className="font-bold text-slate-800">{deleteRoleTarget.name}</span>? This cannot be undone.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteRoleTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRole}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateUserModal({ assignableRoles, onClose, onOpenRoleBuilder, onSuccess }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(ROLES.TEACHER);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await apiFetch("/api/v1/users", {
        method: "POST",
        body: JSON.stringify({
          email: email || undefined,
          phone: phone || undefined,
          password,
          role,
        }),
      });
      onSuccess();
    } catch (err) {
      setError(err.message || "Failed to create user");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-900">Add New User</h3>
        <p className="text-xs text-slate-500">Create an authenticated portal account</p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. teacher@swatideal.com"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Mobile Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 03001234567"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Initial Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Portal Role</label>
              <button
                type="button"
                onClick={onOpenRoleBuilder}
                className="text-[11px] font-semibold text-brand-600 hover:underline"
              >
                + Add Custom Role
              </button>
            </div>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {assignableRoles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                  {r.isCustom ? " (Custom)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-transparent px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? "Creating…" : "Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditUserRoleModal({ user, assignableRoles, customRoles, currentUserRole, onClose, onSuccess }) {
  const [role, setRole] = useState(user.role);
  const [status, setStatus] = useState(user.status || "active");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await updateUserAPI(user._id, { role, status });
      onSuccess();
    } catch (err) {
      setError(err.message || "Failed to update user");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">Assign Role & Status</h3>
        <p className="text-xs text-slate-500">
          Update portal access for{" "}
          <span className="font-semibold text-slate-700">{user.email || user.phone}</span>
          {" "}({getRoleLabel(user, customRoles)})
        </p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Assigned Role</label>
            <select
              value={role}
              disabled={user.role === ROLES.SUPER_ADMIN && currentUserRole !== ROLES.SUPER_ADMIN}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              {assignableRoles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                  {r.isCustom ? " (Custom)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Account Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="locked">Locked</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RoleTypeModal({ mode, initialRole, permissionCatalog, onClose, onSuccess }) {
  const [name, setName] = useState(initialRole?.name || "");
  const [description, setDescription] = useState(initialRole?.description || "");
  const [baseRole, setBaseRole] = useState(initialRole?.baseRole || ROLES.TEACHER);
  const [permissions, setPermissions] = useState(
    initialRole?.permissions || [...(ROLE_PERMISSIONS[ROLES.TEACHER] || [])]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleTemplateChange = (nextBase) => {
    setBaseRole(nextBase);
    setPermissions([...(ROLE_PERMISSIONS[nextBase] || [])]);
  };

  const togglePermission = (permKey) => {
    setPermissions((prev) =>
      prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (permissions.length === 0) {
      setError("Please select at least one permission for this role.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = { name, description, baseRole, permissions };
      const res =
        mode === "edit" && initialRole?._id
          ? await updateRoleAPI(initialRole._id, payload)
          : await createRoleAPI(payload);
      onSuccess(res?.data || payload);
    } catch (err) {
      setError(err.message || "Failed to save role type");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-slate-900">
          {mode === "edit" ? "Edit Role Type" : "Create New Role Type"}
        </h3>
        <p className="text-xs text-slate-500">
          Define a role type and choose which portal features users with this role can access.
        </p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Role Name *</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Vice Principal, Exam Controller"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Access Level Template *
              </label>
              <select
                value={baseRole}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              >
                {BASE_ROLE_TEMPLATES.map((tpl) => (
                  <option key={tpl.value} value={tpl.value}>
                    {tpl.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe responsibilities of this role"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          {/* Permissions Matrix */}
          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Portal Permissions ({permissions.length} selected)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(permissionCatalog || []).map((grp) => (
                <div
                  key={grp.group}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <p className="mb-2 text-xs font-bold text-slate-800">{grp.group}</p>
                  <div className="space-y-1.5">
                    {grp.items.map((item) => (
                      <label
                        key={item.key}
                        className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 hover:text-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={permissions.includes(item.key)}
                          onChange={() => togglePermission(item.key)}
                          className="rounded text-brand-600"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting
                ? "Saving…"
                : mode === "edit"
                  ? "Update Role Type"
                  : "Create Role Type"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResetPasswordModal({ user, onClose }) {
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleReset = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      await apiFetch(`/api/v1/users/${user._id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword }),
      });
      setSuccess(true);
    } catch (err) {
      setError(err.message || "Failed to reset password");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">Reset User Password</h3>
        <p className="text-xs text-slate-500">
          Reset password for{" "}
          <span className="font-semibold text-slate-700">{user.email || user.phone}</span>
        </p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="mt-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-800">Password Reset Completed</p>
            <button onClick={onClose} className="btn-primary mt-4 w-full justify-center">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-transparent px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                Cancel
              </button>
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? "Resetting…" : "Reset Password"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
