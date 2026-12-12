import { CrudPage, type ExcelConfig } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { guardianStore, useBranchOptions, type GuardianRow } from "@/data/schoolData";
import { GuardianChildren } from "@/components/related/Related";


type Guardian = GuardianRow;

const excelConfig: ExcelConfig<Guardian> = {
  enabled: true,
  columnMap: [
    { excelHeader: ["Nama", "Name", "nama", "name"], dataKey: "name" },
    { excelHeader: ["Telepon", "Phone", "phone", "telepon", "No. Telepon", "HP"], dataKey: "phone" },
    { excelHeader: ["Email", "email"], dataKey: "email" },
    { excelHeader: ["Alamat", "Address", "address", "alamat"], dataKey: "address" },
    { excelHeader: ["Anak", "Children", "children", "Santri", "santri"], dataKey: "children" },
  ],
  exportColumns: [
    { header: "Nama", key: "name" },
    { header: "Telepon", key: "phone" },
    { header: "Email", key: "email" },
    { header: "Alamat", key: "address" },
    { header: "Anak / Santri", key: "children" },
  ],
  templateData: [
    { "Nama": "Hasan Abdullah", "Telepon": "081234567890", "Email": "hasan@email.com", "Alamat": "Bandung", "Anak": "Ahmad Fauzi" },
    { "Nama": "Aminah Sari", "Telepon": "081298765432", "Email": "aminah@email.com", "Alamat": "Garut", "Anak": "Siti Aisyah" },
  ],
  fileName: "data-wali",
};

const Guardians = () => {
  const guardians = useStore(guardianStore);
  const branchOptions = useBranchOptions();
  return (
  <CrudPage<Guardian>
    title="Wali Santri / Guardians"
    subtitle="Kelola data wali santri"
    idKey="id"
    searchPlaceholder="Cari wali... / Search guardians..."
    searchKeys={["name", "phone", "email", "children"]}
    addLabel="Tambah Wali"
    initialData={guardians}
    onDataChange={(rows) => guardianStore.set(rows)}
    branchKey="branch"
    excelConfig={excelConfig}
    filters={[
      { key: "branch", label: "Cabang" },
      { key: "address", label: "Kota" },
    ]}
    columns={[
      { key: "name", label: "Nama / Name", className: "font-medium" },
      { key: "phone", label: "Telepon / Phone", className: "font-mono text-xs" },
      { key: "email", label: "Email", className: "text-xs" },
      { key: "address", label: "Alamat / Address" },
      { key: "children", label: "Anak / Children" },
      { key: "branch", label: "Cabang", className: "text-xs" },
    ]}
    detailTitle={(g) => `Wali: ${g.name}`}
    detailFields={[
      { key: "name", label: "Nama" },
      { key: "phone", label: "Telepon" },
      { key: "email", label: "Email" },
      { key: "branch", label: "Cabang" },
      { key: "address", label: "Alamat", type: "long-text" },
    ]}
    detailExtra={(g) => <GuardianChildren guardian={g} />}
    formFields={[
      { key: "name", label: "Nama Lengkap / Full Name", type: "text", placeholder: "Nama wali" },
      { key: "phone", label: "No. Telepon / Phone", type: "text", placeholder: "08xxxxxxxxxx" },
      { key: "email", label: "Email", type: "text", placeholder: "email@contoh.com" },
      { key: "address", label: "Alamat / Address", type: "textarea", placeholder: "Alamat lengkap" },
      { key: "children", label: "Anak / Children", type: "text", placeholder: "Nama santri" },
      { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
    ]}
  />
  );
};

export default Guardians;
