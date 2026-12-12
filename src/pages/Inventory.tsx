import { CrudPage } from "@/components/CrudPage";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { inventoryStore, useBranchOptions } from "@/data/schoolData";


const conditionColor = (c: string) => {
  if (c === "Baik") return "default";
  if (c === "Sebagian Rusak") return "secondary";
  return "destructive";
};

const Inventory = () => {
  const items = useStore(inventoryStore);
  const branchOptions = useBranchOptions();
  return (
  <CrudPage
    title="Inventaris / Inventory"
    subtitle="Kelola inventaris pesantren"
    idKey="id"
    searchPlaceholder="Cari inventaris... / Search inventory..."
    searchKeys={["name", "code", "category", "location", "branch"]}
    addLabel="Tambah Item"
    initialData={items}
    onDataChange={(rows) => inventoryStore.set(rows)}
    branchKey="branch"
    filters={[
      { key: "branch", label: "Cabang", options: branchOptions },
      { key: "category", label: "Kategori", options: [{ value: "Furniture", label: "Furniture" }, { value: "Buku", label: "Buku" }, { value: "Elektronik", label: "Elektronik" }, { value: "Ibadah", label: "Ibadah" }] },
      { key: "condition", label: "Kondisi", options: [{ value: "Baik", label: "Baik" }, { value: "Sebagian Rusak", label: "Sebagian Rusak" }, { value: "Rusak", label: "Rusak" }] },
      { key: "location", label: "Lokasi" },
    ]}
    columns={[
      { key: "code", label: "Kode / Code", className: "font-mono text-xs" },
      { key: "name", label: "Nama / Name", className: "font-medium" },
      { key: "category", label: "Kategori / Category" },
      { key: "quantity", label: "Jumlah / Qty" },
      { key: "condition", label: "Kondisi / Condition", render: (val) => <Badge variant={conditionColor(val)} className="text-[10px]">{val}</Badge> },
      { key: "location", label: "Lokasi / Location" },
      { key: "branch", label: "Cabang / Branch" },
    ]}
    formFields={[
      { key: "code", label: "Kode Item / Item Code", type: "text", placeholder: "INV-001" },
      { key: "name", label: "Nama Item / Item Name", type: "text", placeholder: "Kasur Single" },
      { key: "category", label: "Kategori / Category", type: "select", options: [{ value: "Furniture", label: "Furniture" }, { value: "Buku", label: "Buku / Books" }, { value: "Elektronik", label: "Elektronik / Electronics" }, { value: "Ibadah", label: "Ibadah / Worship" }] },
      { key: "quantity", label: "Jumlah / Quantity", type: "number", placeholder: "10" },
      { key: "condition", label: "Kondisi / Condition", type: "select", options: [{ value: "Baik", label: "Baik / Good" }, { value: "Sebagian Rusak", label: "Sebagian Rusak / Partially Damaged" }, { value: "Rusak", label: "Rusak / Damaged" }] },
      { key: "location", label: "Lokasi / Location", type: "text", placeholder: "Asrama 1" },
      { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
    ]}
  />
  );
};

export default Inventory;
