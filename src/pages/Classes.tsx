import { CrudPage } from "@/components/CrudPage";
import { TierEditor } from "@/components/students/TierEditor";
import { educationTierStore } from "@/data/admissionData";
import { allLevels } from "@/lib/educationTiers";
import { useStore } from "@/lib/store";
import { classStore, useBranchOptions } from "@/data/schoolData";
import { useProgramScope } from "@/hooks/use-program-scope";


const Classes = () => {
  const classes = useStore(classStore);
  const branchOptions = useBranchOptions();
  const scope = useProgramScope();
  // Levels come from the tiers (Jenjang & tingkat), which also drive year-end promotion.
  const tiers = useStore(educationTierStore);
  const levels = allLevels(tiers).map((l) => ({ value: l.level, label: `${l.level} · ${l.tier}` }));
  for (const c of classes) if (c.level && !levels.some((l) => l.value === c.level)) levels.push({ value: c.level, label: `${c.level} · jenjang belum diatur` });

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <TierEditor />
      </div>
      <CrudPage
        title="Kelas / Classes"
        subtitle="Kelola kelas dan jadwal"
        idKey="id"
        searchPlaceholder="Cari kelas... / Search classes..."
        searchKeys={["name", "branch", "teacher"]}
        addLabel="Tambah Kelas"
        initialData={classes}
        onDataChange={(rows) => classStore.set(rows)}
        branchKey="branch"
        filters={[
          { key: "branch", label: "Cabang" },
          { key: "level", label: "Tingkat", options: levels },
          { key: "year", label: "Tahun Ajaran" },
          { key: "teacher", label: "Wali Kelas" },
          scope.filter(),
        ]}
        columns={[
          { key: "name", label: "Nama Kelas / Class", className: "font-medium" },
          { key: "branch", label: "Cabang / Branch" },
          { key: "level", label: "Tingkat / Level" },
          scope.column(),
          { key: "year", label: "Tahun Ajaran / Year" },
          { key: "teacher", label: "Wali Kelas / Teacher" },
          { key: "students", label: "Santri" },
          { key: "lastModifiedBy", label: "Diubah Oleh / Modified By", className: "text-xs text-muted-foreground" },
          { key: "lastModifiedAt", label: "Terakhir Diubah / Last Modified", className: "text-xs text-muted-foreground" },
        ]}
        formFields={[
          { key: "name", label: "Nama Kelas / Class Name", type: "text", placeholder: "X-A" },
          { key: "branch", label: "Cabang / Branch", type: "select", options: branchOptions },
          { key: "level", label: "Tingkat / Level", type: "select", options: levels },
          scope.field("programs", "Program kelas", "Santri hanya bisa ditempatkan di kelas yang sesuai programnya."),
          { key: "year", label: "Tahun Ajaran / Academic Year", type: "text", placeholder: "2024/2025" },
          { key: "teacher", label: "Wali Kelas / Homeroom Teacher", type: "text", placeholder: "Nama guru" },
          { key: "students", label: "Jumlah Santri / Students", type: "number", placeholder: "30" },
        ]}
      />
    </div>
  );
};

export default Classes;
