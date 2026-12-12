// Role definitions for the RBAC system
export type UserRole =
  /** System owner: every permission plus the Developer menu (platform revenue, system settings, tutorials). */
  | "developer"
  | "super_admin"
  | "branch_admin"
  | "treasurer"
  | "academic_staff"
  | "dormitory_supervisor"
  | "guardian"
  | "student";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /**
   * Branch key (e.g. "Pusat", "Cabang 1") the user is bound to.
   * Undefined only for institution-wide roles (Super Admin), who can switch branches.
   */
  branchId?: string;
  /** For guardian/student accounts: NIS of the linked santri. */
  studentId?: string;
  avatar?: string;
  /** Account was created or reset by staff: the user must choose their own password before using the portal. */
  mustChangePassword?: boolean;
}

/** Roles that see every branch and may switch the active branch. */
export const GLOBAL_ROLES: UserRole[] = ["developer", "super_admin"];

/** Staff roles (sign in at /login/admin). */
export const STAFF_ROLES: UserRole[] = ["developer", "super_admin", "branch_admin", "treasurer", "academic_staff", "dormitory_supervisor"];

// Permission definitions
export type Permission =
  | "dashboard.view"
  | "branches.view"
  | "branches.manage"
  | "students.view"
  | "students.manage"
  | "guardians.view"
  | "guardians.manage"
  | "classes.view"
  | "classes.manage"
  | "subjects.view"
  | "subjects.manage"
  | "grades.view"
  | "grades.manage"
  | "attendance.view"
  | "attendance.manage"
  | "rooms.view"
  | "rooms.manage"
  | "inventory.view"
  | "inventory.manage"
  | "bills.view"
  | "bills.manage"
  | "payments.view"
  | "payments.manage"
  | "expenses.view"
  | "expenses.manage"
  | "savings.view"
  | "savings.manage"
  | "settings.view"
  | "settings.manage"
  | "users.view"
  | "users.manage"
  // Pesantren modules
  | "tahfidz.view"
  | "tahfidz.manage"
  | "discipline.view"
  | "discipline.manage"
  | "leave.view"
  | "leave.manage"
  | "clinic.view"
  | "clinic.manage"
  | "visitors.view"
  | "visitors.manage"
  | "teachers.view"
  | "teachers.manage"
  | "payroll.view"
  | "payroll.manage"
  | "academic_year.manage"
  | "alumni.view"
  | "notifications.view"
  | "notifications.manage"
  | "messages.view"
  | "pocket_money.view"
  | "pocket_money.manage"
  // System & compliance
  | "audit.view"
  | "backup.manage"
  | "privacy.manage"
  // Content management permissions (super admin)
  | "content_hero.view"
  | "content_hero.manage"
  | "content_home.view"
  | "content_home.manage"
  | "content_gallery.view"
  | "content_gallery.manage"
  | "content_news.view"
  | "content_news.manage"
  | "content_contact.view"
  | "content_contact.manage"
  | "content_messages.view"
  | "content_messages.manage"
  | "content_programs.view"
  | "content_programs.manage"
  | "content_registration.view"
  | "content_registration.manage"
  | "registrations.view"
  | "registrations.manage"
  | "accounts.view"
  | "accounts.manage"
  // Guardian-specific permissions
  | "guardian_portal.view"
  | "child_profile.view"
  | "child_grades.view"
  | "child_attendance.view"
  | "child_bills.view"
  | "child_savings.view"
  | "child_tahfidz.view"
  | "child_discipline.view"
  | "child_leave.view"
  | "child_pocket_money.view"
  | "guardian_messages.view"
  | "guardian_visits.view"
  | "guardian_privacy.view"
  // Student-specific permissions
  | "student_portal.view"
  | "student_profile.view"
  | "student_grades.view"
  | "student_attendance.view"
  | "student_bills.view"
  | "student_savings.view"
  | "student_schedule.view"
  | "student_tahfidz.view"
  /** Developer menu: micro-fee revenue, finance & system settings, tutorial management. Developer role only. */
  | "developer.access";

const ALL_ADMIN: Permission[] = [
  "dashboard.view",
  "branches.view", "branches.manage",
  "students.view", "students.manage",
  "guardians.view", "guardians.manage",
  "classes.view", "classes.manage",
  "subjects.view", "subjects.manage",
  "grades.view", "grades.manage",
  "attendance.view", "attendance.manage",
  "rooms.view", "rooms.manage",
  "inventory.view", "inventory.manage",
  "bills.view", "bills.manage",
  "payments.view", "payments.manage",
  "expenses.view", "expenses.manage",
  "savings.view", "savings.manage",
  "settings.view", "settings.manage",
  "users.view", "users.manage",
  "tahfidz.view", "tahfidz.manage",
  "discipline.view", "discipline.manage",
  "leave.view", "leave.manage",
  "clinic.view", "clinic.manage",
  "visitors.view", "visitors.manage",
  "teachers.view", "teachers.manage",
  "payroll.view", "payroll.manage",
  "academic_year.manage",
  "alumni.view",
  "notifications.view", "notifications.manage",
  "messages.view",
  "pocket_money.view", "pocket_money.manage",
  "audit.view", "backup.manage", "privacy.manage",
  "content_hero.view", "content_hero.manage",
  "content_home.view", "content_home.manage",
  "content_gallery.view", "content_gallery.manage",
  "content_news.view", "content_news.manage",
  "content_contact.view", "content_contact.manage",
  "content_messages.view", "content_messages.manage",
  "content_programs.view", "content_programs.manage",
  "content_registration.view", "content_registration.manage",
  "registrations.view", "registrations.manage",
  "accounts.view", "accounts.manage",
];

// Role-Permission mapping
export const rolePermissions: Record<UserRole, Permission[]> = {
  developer: [...ALL_ADMIN, "developer.access"],
  super_admin: ALL_ADMIN,

  branch_admin: [
    "dashboard.view",
    "students.view", "students.manage",
    "guardians.view", "guardians.manage",
    "classes.view", "classes.manage",
    "subjects.view",
    "grades.view",
    "attendance.view",
    "rooms.view", "rooms.manage",
    "inventory.view", "inventory.manage",
    "tahfidz.view",
    "discipline.view", "discipline.manage",
    "leave.view", "leave.manage",
    "clinic.view",
    "visitors.view", "visitors.manage",
    "teachers.view", "teachers.manage",
    "academic_year.manage",
    "alumni.view",
    "notifications.view", "notifications.manage",
    "messages.view",
    "pocket_money.view",
    "audit.view",
    "privacy.manage",
  ],

  treasurer: [
    "dashboard.view",
    "bills.view", "bills.manage",
    "payments.view", "payments.manage",
    "expenses.view", "expenses.manage",
    "savings.view", "savings.manage",
    "pocket_money.view", "pocket_money.manage",
    "payroll.view", "payroll.manage",
    "teachers.view",
    "students.view", // View-only for reference
    "guardians.view",
    "notifications.view",
    "audit.view",
  ],

  academic_staff: [
    "dashboard.view",
    "students.view",
    "classes.view", "classes.manage",
    "subjects.view", "subjects.manage",
    "grades.view", "grades.manage",
    "attendance.view", "attendance.manage",
    "tahfidz.view", "tahfidz.manage",
    "discipline.view",
    "teachers.view",
    "academic_year.manage",
    "alumni.view",
  ],

  dormitory_supervisor: [
    "dashboard.view",
    "students.view",
    "rooms.view", "rooms.manage",
    "inventory.view", "inventory.manage",
    "attendance.view", "attendance.manage", // Dormitory roll call & prayers
    "tahfidz.view", "tahfidz.manage",
    "discipline.view", "discipline.manage",
    "leave.view", "leave.manage",
    "clinic.view", "clinic.manage",
    "visitors.view", "visitors.manage",
    "messages.view",
    "pocket_money.view",
  ],

  guardian: [
    "guardian_portal.view",
    "child_profile.view",
    "child_grades.view",
    "child_attendance.view",
    "child_bills.view",
    "child_savings.view",
    "child_tahfidz.view",
    "child_discipline.view",
    "child_leave.view",
    "child_pocket_money.view",
    "guardian_messages.view",
    "guardian_visits.view",
    "guardian_privacy.view",
  ],

  student: [
    "student_portal.view",
    "student_profile.view",
    "student_grades.view",
    "student_attendance.view",
    "student_bills.view",
    "student_savings.view",
    "student_schedule.view",
    "student_tahfidz.view",
  ],
};

// Role display names
export const roleDisplayNames: Record<UserRole, { id: string; en: string }> = {
  developer: { id: "Developer", en: "Developer" },
  super_admin: { id: "Super Admin", en: "Super Admin" },
  branch_admin: { id: "Admin Cabang", en: "Branch Admin" },
  treasurer: { id: "Bendahara", en: "Treasurer" },
  academic_staff: { id: "Staff Akademik", en: "Academic Staff" },
  dormitory_supervisor: { id: "Musyrif Asrama", en: "Dormitory Supervisor" },
  guardian: { id: "Wali Santri", en: "Guardian" },
  student: { id: "Santri", en: "Student" },
};

// Helper function to check if a role has a permission
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}

// Helper function to check if a role has any of the required permissions
export function hasAnyPermission(role: UserRole, permissions: Permission[]): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

// Get the default route for each role after login
export function getDefaultRoute(role: UserRole): string {
  if (role === "guardian") return "/portal";
  if (role === "student") return "/student";
  return "/dashboard";
}
