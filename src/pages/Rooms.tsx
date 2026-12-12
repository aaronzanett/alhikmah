import { useMemo } from "react";
import { CrudPage } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { roomStore, useBranchOptions } from "@/data/schoolData";
import { useProgramScope } from "@/hooks/use-program-scope";
import { studentStore } from "@/data/studentStore";

const Rooms = () => {
  const rooms = useStore(roomStore);
  const students = useStore(studentStore);
  // Occupancy is derived from active santri; it is not stored.
  const roomData = useMemo(
    () => rooms.map((r) => ({ ...r, occupied: String(students.filter((s) => s.room === r.name && s.status === "Aktif").length) })),
    [rooms, students],
  );
  const branchOptions = useBranchOptions();
  const scope = useProgramScope();

  return (
    <CrudPage
      title="Kamar / Rooms"
      subtitle="Kelola kamar asrama"
      idKey="id"
      searchPlaceholder="Cari kamar... / Search rooms..."
      searchKeys={["name", "branch"]}
      addLabel="Tambah Kamar"
      initialData={roomData}
      onDataChange={(rows) => roomStore.set(rows.map(({ occupied: _o, ...r }) => r))}
      branchKey="branch"
      filters={[
        { key: "branch", label: "Cabang", options: branchOptions },
        { key: "floor", label: "Lantai" },
        { key: "capacity", label: "Kapasitas" },
        scope.filter(),
      ]}
      columns={[
        { key: "name", label: "Nama Kamar / Room", className: "font-medium" },
        { key: "branch", label: "Cabang / Branch" },
        { key: "floor", label: "Lantai / Floor" },
        { key: "capacity", label: "Kapasitas / Capacity" },
        { key: "occupied", label: "Terisi / Occupied" },
        scope.column(),
      ]}
      formFields={[
        { key: "name", label: "Nama Kamar / Room Name", type: "text", placeholder: "Asrama 1 - K.01" },
        { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
        { key: "floor", label: "Lantai / Floor", type: "number", placeholder: "1" },
        { key: "capacity", label: "Kapasitas / Capacity", type: "number", placeholder: "8" },
        scope.field("programs", "Untuk santri program", "Mis. asrama khusus Tahfidz. Kosongkan bila kamar dipakai semua program."),
      ]}
    />
  );
};

export default Rooms;
