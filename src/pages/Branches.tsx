import { useMemo } from "react";
import { CrudPage } from "@/components/CrudPage";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { branchStore, roomStore } from "@/data/schoolData";
import { studentStore } from "@/data/studentStore";

const Branches = () => {
  const branches = useStore(branchStore);
  const students = useStore(studentStore);
  const rooms = useStore(roomStore);
  // Santri and room counts are derived, not stored.
  const branchData = useMemo(
    () =>
      branches.map((b) => ({
        ...b,
        students: String(students.filter((s) => s.branch === b.key && s.status === "Aktif").length),
        rooms: String(rooms.filter((r) => r.branch === b.key).length),
      })),
    [branches, students, rooms],
  );

  return (
    <CrudPage
      title="Cabang / Branches"
      subtitle="Kelola cabang pesantren"
      idKey="id"
      searchPlaceholder="Cari cabang... / Search branches..."
      searchKeys={["name", "location"]}
      addLabel="Tambah Cabang"
      initialData={branchData}
      onDataChange={(rows) => branchStore.set(rows.map(({ students: _s, rooms: _r, ...b }) => b))}
      filters={[
        { key: "status", label: "Status", options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
        { key: "location", label: "Lokasi" },
      ]}
      columns={[
        { key: "name", label: "Nama / Name", className: "font-medium" },
        { key: "location", label: "Lokasi / Location" },
        { key: "students", label: "Santri" },
        { key: "rooms", label: "Kamar" },
        { key: "status", label: "Status", render: (val) => <Badge variant={val === "Aktif" ? "default" : "secondary"} className="text-[10px]">{val}</Badge> },
      ]}
      formFields={[
        { key: "name", label: "Nama Cabang / Branch Name", type: "text", placeholder: "Nama cabang" },
        { key: "key", label: "Kode Cabang (dipakai di seluruh aplikasi)", type: "text", placeholder: "Contoh: Cabang 12" },
        { key: "location", label: "Lokasi / Location", type: "text", placeholder: "Kota, Provinsi" },
        { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
      ]}
    />
  );
};

export default Branches;
