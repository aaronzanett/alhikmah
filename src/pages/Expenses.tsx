import { CrudPage } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { expenseStore, useBranchOptions } from "@/data/schoolData";

const formatRp = (val: string) => `Rp ${Number(val).toLocaleString("id-ID")}`;


const Expenses = () => {
  const expenses = useStore(expenseStore);
  const branchOptions = useBranchOptions();
  return (
  <CrudPage
    title="Pengeluaran / Expenses"
    subtitle="Kelola pengeluaran pesantren"
    idKey="id"
    searchPlaceholder="Cari pengeluaran... / Search expenses..."
    searchKeys={["category", "description", "branch"]}
    addLabel="Tambah Pengeluaran"
    initialData={expenses}
    onDataChange={(rows) => expenseStore.set(rows)}
    dateKey="date"
    branchKey="branch"
    auditModule="Pengeluaran"
    filters={[
      { key: "category", label: "Kategori", options: [{ value: "Konsumsi", label: "Konsumsi" }, { value: "Asrama", label: "Asrama" }, { value: "Pendidikan", label: "Pendidikan" }, { value: "Listrik & Air", label: "Listrik & Air" }, { value: "Transport", label: "Transport" }] },
      { key: "branch", label: "Cabang" },
      { key: "operator", label: "Operator" },
    ]}
    columns={[
      { key: "category", label: "Kategori / Category", className: "font-medium" },
      { key: "description", label: "Keterangan / Description" },
      { key: "amount", label: "Jumlah / Amount", render: (val) => formatRp(val) },
      { key: "date", label: "Tanggal / Date" },
      { key: "branch", label: "Cabang / Branch" },
      { key: "operator", label: "Operator", className: "text-xs text-muted-foreground" },
      { key: "operatorAt", label: "Waktu Input", className: "text-xs text-muted-foreground" },
    ]}
    formFields={[
      { key: "category", label: "Kategori / Category", type: "select", options: [{ value: "Konsumsi", label: "Konsumsi / Food" }, { value: "Asrama", label: "Asrama / Dormitory" }, { value: "Pendidikan", label: "Pendidikan / Education" }, { value: "Listrik & Air", label: "Listrik & Air / Utilities" }, { value: "Transport", label: "Transport" }] },
      { key: "description", label: "Keterangan / Description", type: "textarea", placeholder: "Deskripsi pengeluaran" },
      { key: "amount", label: "Jumlah / Amount (Rp)", type: "number", placeholder: "1000000" },
      { key: "date", label: "Tanggal / Date", type: "date" },
      { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
    ]}
  />
  );
};

export default Expenses;
