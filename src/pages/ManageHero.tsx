import { Images, Info, Quote } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HeroQuotesManager } from "@/components/home/HeroQuotesManager";
import { Link } from "react-router-dom";
import { CrudPage, type CrudColumn, type CrudFormField, type CrudFilter } from "@/components/CrudPage";
import { useStore } from "@/lib/store";
import { activeHeroSlides, heroSlideStore, resolveHeroImage, type HeroSlide } from "@/data/heroData";
import { today } from "@/lib/dates";

const columns: CrudColumn<HeroSlide>[] = [
  {
    key: "imageUrl",
    label: "Foto",
    className: "w-24",
    render: (val) =>
      val ? (
        <img src={resolveHeroImage(String(val))} alt="" className="h-14 w-12 rounded-t-full object-cover border" />
      ) : (
        <span className="text-xs text-muted-foreground">-</span>
      ),
  },
  { key: "caption", label: "Keterangan / Caption", className: "font-medium" },
  { key: "alt", label: "Teks alternatif (aksesibilitas)", className: "max-w-[260px] text-xs text-muted-foreground" },
  { key: "order", label: "Urutan", className: "w-16 text-center" },
  {
    key: "status",
    label: "Status",
    render: (val) => (
      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${val === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
        {val}
      </span>
    ),
  },
  { key: "createdAt", label: "Tanggal" },
];

const formFields: CrudFormField[] = [
  { key: "imageUrl", label: "Foto (potret, min. 800×1000 px)", type: "image", resolveImage: resolveHeroImage },
  { key: "caption", label: "Keterangan singkat di foto", type: "text", placeholder: "Contoh: Masjid pesantren" },
  { key: "alt", label: "Teks alternatif untuk pembaca layar", type: "textarea", placeholder: "Jelaskan isi foto, misal: Santri mengikuti halaqah tahfidz di masjid" },
  { key: "order", label: "Urutan / Order", type: "number", placeholder: "1, 2, 3..." },
  {
    key: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "Aktif", label: "Aktif — tampil di beranda" },
      { value: "Nonaktif", label: "Nonaktif — disembunyikan" },
    ],
  },
];

const filters: CrudFilter[] = [{ key: "status", label: "Status" }];

export default function ManageHero() {
  const slides = useStore(heroSlideStore);
  const active = activeHeroSlides(slides);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold">Hero Beranda / Homepage Hero</h1>
        <p className="text-sm text-muted-foreground">Foto di bingkai lengkung dan kutipan yang berganti di bagian atas halaman depan.</p>
      </div>
      <Tabs defaultValue="photos">
        <TabsList>
          <TabsTrigger value="photos" className="gap-1.5"><Images className="h-3.5 w-3.5" />Foto</TabsTrigger>
          <TabsTrigger value="quotes" className="gap-1.5"><Quote className="h-3.5 w-3.5" />Kutipan</TabsTrigger>
        </TabsList>
        <TabsContent value="quotes" className="mt-4">
          <HeroQuotesManager />
        </TabsContent>
        <TabsContent value="photos" className="mt-4">
        <CrudPage<HeroSlide>
          title="Foto hero"
          subtitle="Foto yang berganti di bingkai lengkung pada bagian atas halaman depan website."
          columns={columns}
          formFields={formFields}
          initialData={slides}
          onDataChange={(rows) => heroSlideStore.set(rows.map((r) => ({ ...r, order: Number(r.order) || 0, createdAt: r.createdAt || today() })))}
          dateKey="createdAt"
          filters={filters}
          searchKeys={["caption", "alt"]}
          searchPlaceholder="Cari foto..."
          idKey="id"
          addLabel="Tambah Foto"
          orderKey="order"
          headerExtra={
            <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Images className="h-5 w-5" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold">{active.length} foto aktif tampil di beranda</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Info className="h-3 w-3" /> Berganti otomatis tiap 7 detik · gunakan foto potret agar pas di bingkai lengkung
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5 sm:ml-auto">
                {active.slice(0, 6).map((s) => (
                  <img key={s.id} src={s.src} alt="" title={s.caption} className="h-12 w-10 rounded-t-full border object-cover" />
                ))}
              </div>
              <Link to="/" target="_blank" className="text-xs font-medium text-primary hover:underline">Lihat beranda ↗</Link>
            </div>
          }
        />
        </TabsContent>
      </Tabs>
    </div>
  );
}
