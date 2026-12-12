import { CrudPage } from "@/components/CrudPage";
import { OptionsManager, useManagedOptions } from "@/components/OptionsManager";
import { useStore } from "@/lib/store";
import { subjectStore } from "@/data/schoolData";
import { useProgramScope } from "@/hooks/use-program-scope";


const DEFAULT_CATEGORIES = [
  { value: "Agama", label: "Agama" },
  { value: "Umum", label: "Umum" },
  { value: "Bahasa", label: "Bahasa" },
];

const Subjects = () => {
  const subjects = useStore(subjectStore);
  const scope = useProgramScope();
  const [categories, setCategories] = useManagedOptions("subject_categories_options", DEFAULT_CATEGORIES);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <OptionsManager
          title="Kelola Kategori Mapel / Manage Subject Categories"
          description="Kategori yang Anda tambahkan akan muncul di dropdown filter dan form mata pelajaran."
          triggerLabel="Kelola Kategori"
          options={categories}
          onChange={setCategories}
        />
      </div>
      <CrudPage
        title="Mata Pelajaran / Subjects"
        subtitle="Kelola mata pelajaran"
        idKey="id"
        searchPlaceholder="Cari mata pelajaran... / Search subjects..."
        searchKeys={["name", "code", "category"]}
        addLabel="Tambah Mapel"
        initialData={subjects}
        onDataChange={(rows) => subjectStore.set(rows)}
        filters={[
          { key: "category", label: "Kategori", options: categories },
          { key: "hoursPerWeek", label: "Jam/Pekan" },
          scope.filter(),
        ]}
        columns={[
          { key: "code", label: "Kode / Code", className: "font-mono text-xs" },
          { key: "name", label: "Nama / Name", className: "font-medium" },
          { key: "category", label: "Kategori / Category" },
          { key: "hoursPerWeek", label: "Jam/Minggu / Hrs/Week" },
          scope.column(),
          { key: "lastModifiedBy", label: "Diubah Oleh / Modified By", className: "text-xs text-muted-foreground" },
          { key: "lastModifiedAt", label: "Terakhir Diubah / Last Modified", className: "text-xs text-muted-foreground" },
        ]}
        formFields={[
          { key: "code", label: "Kode Mapel / Subject Code", type: "text", placeholder: "FQH" },
          { key: "name", label: "Nama Mapel / Subject Name", type: "text", placeholder: "Fiqih" },
          { key: "category", label: "Kategori / Category", type: "select", options: categories },
          { key: "hoursPerWeek", label: "Jam per Minggu / Hours per Week", type: "number", placeholder: "4" },
          scope.field("programs", "Diajarkan di program", "Pilih program yang memakai mapel ini, atau Semua program."),
        ]}
      />
    </div>
  );
};

export default Subjects;
