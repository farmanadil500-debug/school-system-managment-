// System Roles per architecture.md
export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  TEACHER: "teacher",
  ACCOUNTANT: "accountant",
  STUDENT: "student",
  PARENT: "parent",
};

export const ROLE_LIST = Object.values(ROLES);

// User account statuses
export const USER_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
  LOCKED: "locked",
};

export const USER_STATUS_LIST = Object.values(USER_STATUS);

// Attendance Statuses
export const ATTENDANCE_STATUS = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  LEAVE: "Leave",
};

export const ATTENDANCE_STATUS_LIST = Object.values(ATTENDANCE_STATUS);

// Timetable Days of Week
export const DAYS_OF_WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

// General Record Statuses
export const STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
};

// Permissions Matrix per architecture.md
export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ["*"], // Wildcard: Super admin has access to everything
  [ROLES.ADMIN]: [
    "users:read",
    "users:create",
    "users:update",
    "users:deactivate",
    "school:read",
    "school:update",
    "academic:read",
    "academic:write",
    "students:read",
    "students:write",
    "staff:read",
    "staff:write",
    "attendance:read",
    "attendance:write",
    "attendance:override",
    "timetable:read",
    "timetable:write",
    "fees:read",
    "fees:write",
    "fees:reverse",
    "exams:read",
    "exams:write",
    "notices:read",
    "notices:write",
    "reports:read",
    "audit:read",
  ],
  [ROLES.TEACHER]: [
    "users:read_self",
    "school:read",
    "academic:read",
    "students:read_own_sections",
    "staff:read_self",
    "attendance:read_own_sections",
    "attendance:write_own_sections",
    "timetable:read_own",
    "exams:read",
    "exams:marks_entry_own",
    "notices:read",
    "notices:create_own_sections",
    "reports:read_own_sections",
  ],
  [ROLES.ACCOUNTANT]: [
    "users:read_self",
    "school:read",
    "academic:read",
    "students:read_fee_fields",
    "staff:read_self",
    "fees:read",
    "fees:write",
    "fees:reverse",
    "notices:read",
    "reports:read_finance",
  ],
  [ROLES.STUDENT]: [
    "users:read_self",
    "academic:read_own",
    "students:read_self",
    "attendance:read_self",
    "timetable:read_own_section",
    "fees:read_self",
    "exams:read_published_self",
    "notices:read",
  ],
  [ROLES.PARENT]: [
    "users:read_self",
    "academic:read_own_children",
    "students:read_own_children",
    "attendance:read_own_children",
    "timetable:read_own_children",
    "fees:read_own_children",
    "exams:read_published_own_children",
    "notices:read",
  ],
};

export const SYSTEM_ROLE_META = {
  [ROLES.SUPER_ADMIN]: {
    label: "Super Administrator",
    description: "Full unrestricted control over the entire school management portal",
  },
  [ROLES.ADMIN]: {
    label: "Administrator",
    description: "Manage academics, students, staff, fees, exams, notices, and users",
  },
  [ROLES.TEACHER]: {
    label: "Teacher",
    description: "Mark attendance, enter exam marks, view timetables, and post class notices",
  },
  [ROLES.ACCOUNTANT]: {
    label: "Accountant",
    description: "Manage fee vouchers, record payments, defaulters, and finance reports",
  },
  [ROLES.STUDENT]: {
    label: "Student",
    description: "View personal attendance, timetable, fee vouchers, and published results",
  },
  [ROLES.PARENT]: {
    label: "Parent",
    description: "Monitor children's attendance, fees, timetable, and exam report cards",
  },
};

export const PERMISSION_CATALOG = [
  { group: "Students & Admissions", items: [{ key: "students:read", label: "View Students" }, { key: "students:write", label: "Admit / Edit / Promote Students" }] },
  { group: "Staff & Teachers", items: [{ key: "staff:read", label: "View Staff Directory" }, { key: "staff:write", label: "Add / Edit Staff" }] },
  { group: "Attendance", items: [{ key: "attendance:read", label: "View Attendance" }, { key: "attendance:write", label: "Mark Attendance" }, { key: "attendance:override", label: "Override Locked Attendance" }] },
  { group: "Fees & Finance", items: [{ key: "fees:read", label: "View Fee Vouchers" }, { key: "fees:write", label: "Generate Vouchers & Collect Payments" }, { key: "fees:reverse", label: "Reverse Fee Payments" }] },
  { group: "Exams & Results", items: [{ key: "exams:read", label: "View Exams & Report Cards" }, { key: "exams:write", label: "Manage Exams & Publish Results" }] },
  { group: "Timetable & Academics", items: [{ key: "academic:read", label: "View Classes & Subjects" }, { key: "academic:write", label: "Manage Classes & Subjects" }, { key: "timetable:read", label: "View Timetables" }, { key: "timetable:write", label: "Manage Timetables" }] },
  { group: "Notices & Reports", items: [{ key: "notices:read", label: "View Notice Board" }, { key: "notices:write", label: "Create / Manage Notices" }, { key: "reports:read", label: "View & Export Reports" }] },
  { group: "System & Users", items: [{ key: "school:read", label: "View School Profile" }, { key: "school:update", label: "Update School Settings" }, { key: "users:read", label: "View User Accounts" }, { key: "users:create", label: "Create Users" }, { key: "users:update", label: "Edit Users & Roles" }] },
];

export function hasPermission(role, permission, customPermissions = null) {
  const permissions =
    Array.isArray(customPermissions) && customPermissions.length > 0
      ? customPermissions
      : ROLE_PERMISSIONS[role] || [];
  if (permissions.includes("*")) return true;
  return permissions.includes(permission);
}
