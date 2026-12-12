import { useMemo } from "react";
import { CrudPage, type CrudColumn, type CrudFormField } from "@/components/CrudPage";
import { useAuth } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { roleDisplayNames, type UserRole } from "@/types/auth";
import { userAccountStore, useBranchOptions, type UserAccountRow } from "@/data/schoolData";

/** Accounts are real logins (users table). Passwords are only ever sent, never shown. */
const ROLES: UserRole[] = ["developer", "super_admin", "branch_admin", "treasurer", "academic_staff", "dormitory_supervisor", "guardian", "student"];
const roleLabel = (r: string) => roleDisplayNames[r as UserRole]?.id ?? r;

const columns: CrudColumn<UserAccountRow>[] = [
  { key: "name", label: "Nama / Name", render: (val) => <span className="font-medium">{val}</span> },
  { key: "email", label: "Email", render: (val) => <span className="text-sm text-muted-foreground">{val}</span> },
  {
    key: "role",
    label: "Peran / Role",
    render: (val) => <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{roleLabel(String(val))}</span>,
  },
  { key: "branch", label: "Cabang / Branch", render: (val) => (val ? String(val) : "Semua cabang") },
  {
    key: "status",
    label: "Status",
    render: (val) => (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${val === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{val}</span>
    ),
  },
  { key: "lastLogin", label: "Login Terakhir / Last Login", render: (val) => (val ? String(val) : "Belum pernah") },
];

export default function Users() {
  const users = useStore(userAccountStore);
  const branchOptions = useBranchOptions();
  const { user } = useAuth();
  const isDeveloper = user?.role === "developer";
  const isSuperAdmin = isDeveloper || user?.role === "super_admin";
  // Only a Developer may create Developer accounts (the server enforces the same rule and hides them from others).
  const roleOptions = useMemo(
    () => ROLES.filter((r) => (isSuperAdmin || r !== "super_admin") && (isDeveloper || r !== "developer")).map((r) => ({ value: r, label: roleLabel(r) })),
    [isSuperAdmin, isDeveloper],
  );

  const formFields: CrudFormField[] = [
    { key: "name", label: "Nama / Name", type: "text", placeholder: "Nama lengkap" },
    { key: "email", label: "Email (dipakai untuk masuk)", type: "email", placeholder: "alamat@email.com" },
    { key: "role", label: "Peran / Role", type: "select", options: roleOptions },
    { key: "branch", label: "Cabang / Branch (kosongkan untuk Super Admin)", type: "select", options: branchOptions },
    { key: "username", label: "Username / NIS (opsional, untuk santri)", type: "text", placeholder: "Contoh: 2024031" },
    { key: "studentNis", label: "NIS santri terkait (wali/santri)", type: "text", placeholder: "Contoh: 2024031" },
    { key: "password", label: "Kata sandi (min. 8 karakter; kosongkan bila tidak diubah)", type: "password", placeholder: "••••••••" },
    { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif / Active" }, { value: "Nonaktif", label: "Nonaktif / Inactive" }] },
  ];

  return (
    <CrudPage<UserAccountRow>
      title="Pengguna / Users"
      subtitle="Akun yang dapat masuk ke sistem. Mengubah kata sandi, peran, atau status akan mengeluarkan akun itu dari semua perangkat."
      columns={columns}
      initialData={users}
      onDataChange={(rows) => userAccountStore.set(rows)}
      dateKey="lastLogin"
      dateLabel="Login terakhir"
      formFields={formFields}
      searchPlaceholder="Cari pengguna... / Search users..."
      searchKeys={["name", "email", "role", "branch"]}
      idKey="id"
      addLabel="Tambah Pengguna / Add User"
      filters={[
        { key: "role", label: "Peran", options: ROLES.map((r) => ({ value: r, label: roleLabel(r) })) },
        { key: "status", label: "Status", options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
        { key: "branch", label: "Cabang" },
      ]}
    />
  );
}
