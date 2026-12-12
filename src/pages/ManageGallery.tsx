import { CrudPage, CrudColumn, CrudFormField, DetailField } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { galleryStore, type GalleryItem, resolveContentImage } from "@/data/schoolData";



const columns: CrudColumn<GalleryItem>[] = [
  { key: "id", label: "ID", className: "w-20" },
  {
    key: "imageUrl",
    label: "Gambar",
    className: "w-20",
    render: (val) =>
      val ? (
        <img src={resolveContentImage(String(val))} alt="" className="h-10 w-16 rounded object-cover border" />
      ) : (
        <span className="text-xs text-muted-foreground">-</span>
      ),
  },
  { key: "title", label: "Judul / Title" },
  { key: "category", label: "Kategori / Category",
    render: (val) => (
      <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full">{val}</span>
    ),
  },
  { key: "description", label: "Deskripsi / Description", className: "max-w-[200px]",
    render: (val) => <span className="line-clamp-2 text-xs text-muted-foreground">{val}</span>,
  },
  { key: "status", label: "Status",
    render: (val) => (
      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${val === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
        {val}
      </span>
    ),
  },
  { key: "createdAt", label: "Tanggal / Date" },
];

const formFields: CrudFormField[] = [
  { key: "title", label: "Judul / Title", type: "text", placeholder: "Masukkan judul foto" },
  { key: "category", label: "Kategori / Category", type: "select", options: [
    { value: "Akademik", label: "Akademik" },
    { value: "Fasilitas", label: "Fasilitas" },
    { value: "Kegiatan", label: "Kegiatan" },
  ]},
  { key: "imageUrl", label: "Gambar / Image", type: "image", resolveImage: resolveContentImage },
  { key: "description", label: "Deskripsi / Description", type: "textarea", placeholder: "Deskripsi foto..." },
  { key: "status", label: "Status", type: "select", options: [
    { value: "Aktif", label: "Aktif / Active" },
    { value: "Nonaktif", label: "Nonaktif / Inactive" },
  ]},
];

const detailFields: DetailField<GalleryItem>[] = [
  { key: "imageUrl", label: "Gambar / Image", type: "image", fullWidth: true, resolveImage: resolveContentImage },
  { key: "id", label: "ID" },
  { key: "title", label: "Judul / Title" },
  { key: "category", label: "Kategori / Category", type: "badge" },
  { key: "status", label: "Status", render: (val) => (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${val === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{val}</span>
  )},
  { key: "createdAt", label: "Tanggal / Date" },
  { key: "description", label: "Deskripsi / Description", type: "long-text", fullWidth: true },
];

export default function ManageGallery() {
  const rows = useStore(galleryStore);
  return (
    <CrudPage<GalleryItem>
      title="Kelola Galeri / Manage Gallery"
      subtitle="Kelola foto dan media yang ditampilkan di halaman galeri website."
      columns={columns}
      initialData={rows}
      onDataChange={(next) => galleryStore.set(next)}
      dateKey="createdAt"
      formFields={formFields}
      searchPlaceholder="Cari foto... / Search photos..."
      searchKeys={["title", "category", "description"]}
      idKey="id"
      addLabel="Tambah Foto / Add Photo"
      detailFields={detailFields}
      filters={[
        { key: "category", label: "Kategori", options: [{ value: "Akademik", label: "Akademik" }, { value: "Fasilitas", label: "Fasilitas" }, { value: "Kegiatan", label: "Kegiatan" }] },
        { key: "status", label: "Status", options: [{ value: "Aktif", label: "Aktif" }, { value: "Nonaktif", label: "Nonaktif" }] },
      ]}
    />
  );
}
