import { CrudPage, CrudColumn, CrudFormField, DetailField } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { newsStore, type NewsItem, resolveContentImage } from "@/data/schoolData";



const columns: CrudColumn<NewsItem>[] = [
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
  { key: "title", label: "Judul / Title", className: "max-w-[250px]",
    render: (val) => <span className="font-medium line-clamp-1">{val}</span>,
  },
  { key: "category", label: "Kategori / Category",
    render: (val) => (
      <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full">{val}</span>
    ),
  },
  { key: "author", label: "Penulis / Author" },
  { key: "date", label: "Tanggal / Date" },
  { key: "status", label: "Status",
    render: (val) => (
      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${val === "Terbit" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
        {val}
      </span>
    ),
  },
];

const formFields: CrudFormField[] = [
  { key: "title", label: "Judul / Title", type: "text", placeholder: "Masukkan judul berita" },
  { key: "category", label: "Kategori / Category", type: "select", options: [
    { value: "Prestasi", label: "Prestasi / Achievement" },
    { value: "Pengumuman", label: "Pengumuman / Announcement" },
    { value: "Kegiatan", label: "Kegiatan / Activity" },
    { value: "Berita", label: "Berita / News" },
  ]},
  { key: "imageUrl", label: "Gambar Utama / Featured Image", type: "image", resolveImage: resolveContentImage },
  { key: "excerpt", label: "Ringkasan / Excerpt", type: "textarea", placeholder: "Ringkasan singkat berita..." },
  { key: "content", label: "Konten / Content", type: "textarea", placeholder: "Isi berita lengkap..." },
  { key: "author", label: "Penulis / Author", type: "text", placeholder: "Nama penulis" },
  { key: "readTime", label: "Waktu Baca / Read Time", type: "text", placeholder: "3 menit" },
  { key: "date", label: "Tanggal / Date", type: "date" },
  { key: "status", label: "Status", type: "select", options: [
    { value: "Terbit", label: "Terbit / Published" },
    { value: "Draft", label: "Draft" },
  ]},
];

const detailFields: DetailField<NewsItem>[] = [
  { key: "imageUrl", label: "Gambar Utama / Featured Image", type: "image", fullWidth: true, resolveImage: resolveContentImage },
  { key: "id", label: "ID" },
  { key: "title", label: "Judul / Title" },
  { key: "category", label: "Kategori / Category", type: "badge" },
  { key: "status", label: "Status", render: (val) => (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${val === "Terbit" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{val}</span>
  )},
  { key: "author", label: "Penulis / Author" },
  { key: "date", label: "Tanggal / Date" },
  { key: "readTime", label: "Waktu Baca / Read Time" },
  { key: "excerpt", label: "Ringkasan / Excerpt", type: "long-text", fullWidth: true },
  { key: "content", label: "Konten / Content", type: "long-text", fullWidth: true },
];

export default function ManageNews() {
  const rows = useStore(newsStore);
  return (
    <CrudPage<NewsItem>
      title="Kelola Berita / Manage News"
      subtitle="Kelola berita dan pengumuman yang ditampilkan di website."
      columns={columns}
      initialData={rows}
      onDataChange={(next) => newsStore.set(next)}
      dateKey="date"
      formFields={formFields}
      searchPlaceholder="Cari berita... / Search news..."
      searchKeys={["title", "category", "author"]}
      idKey="id"
      addLabel="Tambah Berita / Add News"
      detailFields={detailFields}
      filters={[
        { key: "category", label: "Kategori", options: [{ value: "Prestasi", label: "Prestasi" }, { value: "Pengumuman", label: "Pengumuman" }, { value: "Kegiatan", label: "Kegiatan" }, { value: "Berita", label: "Berita" }] },
        { key: "status", label: "Status", options: [{ value: "Terbit", label: "Terbit" }, { value: "Draft", label: "Draft" }] },
      ]}
    />
  );
}
