import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, BarChart3, Building, ExternalLink, Info, LayoutList, MessageSquareQuote, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CrudPage, ImageUploadField, type CrudColumn, type CrudFormField } from "@/components/CrudPage";
import { Section } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";
import { getIconComponent } from "@/lib/iconMap";
import { useStore } from "@/lib/store";
import { today } from "@/lib/dates";
import {
  aboutStore, defaultAbout, defaultFacilities, facilitiesStore, facilityItemsStore, normalizeStat, normalizeTestimonial, resolveHomeImage, statsStore,
  testimonialStore, withAboutDefaults, withFacilitiesDefaults, type AboutContent, type FacilitiesContent, type FacilityItem, type HomeStat,
  type Testimonial,
} from "@/data/homeContentData";

// ─── small form helpers ───
function Field({ id, label, hint, children }: { id: string; label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ImagePicker({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className={disabled ? "pointer-events-none opacity-60" : undefined}>
        <ImageUploadField value={value} onChange={onChange} label={label} resolveImage={resolveHomeImage} />
      </div>
    </div>
  );
}

function SaveBar({ dirty, disabled, onSave, onCancel, onReset, what }: {
  dirty: boolean; disabled: boolean; onSave: () => void; onCancel: () => void; onReset: () => void; what: string;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 rounded-xl border bg-card/95 p-3 shadow-card backdrop-blur">
      <Button onClick={onSave} disabled={!dirty || disabled}><Save className="mr-1.5 h-4 w-4" />Simpan perubahan</Button>
      {dirty && <Button variant="ghost" onClick={onCancel}>Batal</Button>}
      <span className="text-xs text-muted-foreground">{dirty ? "Ada perubahan yang belum disimpan" : "Semua perubahan tersimpan · langsung tampil di beranda"}</span>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="sm" className="ml-auto" disabled={disabled}><RotateCcw className="mr-1.5 h-3.5 w-3.5" />Kembalikan bawaan</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kembalikan {what} ke isi bawaan?</AlertDialogTitle>
            <AlertDialogDescription>Teks dan foto yang sudah Anda ubah akan diganti dengan isi awal. Tindakan ini tidak bisa dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={onReset}>Kembalikan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Tentang Kami ───
function AboutEditor({ canManage }: { canManage: boolean }) {
  const saved = withAboutDefaults(useStore(aboutStore));
  const [draft, setDraft] = useState<AboutContent>(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <K extends keyof AboutContent>(k: K, v: AboutContent[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const years = new Date().getFullYear() - Number(draft.foundedYear || 0);
  const highlightOk = !draft.highlight || draft.title.includes(draft.highlight);

  const setMission = (i: number, v: string) => set("missions", draft.missions.map((m, j) => (j === i ? v : m)));
  const moveMission = (i: number, d: number) => {
    const next = [...draft.missions];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    set("missions", next);
  };

  const save = () => {
    const missions = draft.missions.map((m) => m.trim()).filter(Boolean);
    if (!draft.title.trim()) return toast.error("Judul wajib diisi");
    const year = Number(draft.foundedYear);
    if (!(year >= 1900 && year <= new Date().getFullYear())) return toast.error("Tahun berdiri tidak valid");
    if (!draft.mainImage || !draft.insetImage) return toast.error("Kedua foto wajib diisi");
    const next = { ...draft, foundedYear: year, missions };
    aboutStore.set(next);
    setDraft(next);
    toast.success("Bagian Tentang Kami disimpan", { description: "Langsung berlaku di beranda." });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-5">
        <Section title="Teks" description="Judul, paragraf pembuka, visi & misi" className="xl:col-span-3">
          <fieldset disabled={!canManage} className="space-y-4 p-5">
            <Field id="about-title" label="Judul">
              <Input id="about-title" value={draft.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field
              id="about-highlight"
              label="Bagian judul berwarna hijau"
              hint={highlightOk ? "Harus sama persis dengan sebagian teks judul. Kosongkan bila tidak perlu." : <span className="text-destructive">Teks ini tidak ditemukan di judul, jadi tidak akan disorot.</span>}
            >
              <Input id="about-highlight" value={draft.highlight} onChange={(e) => set("highlight", e.target.value)} />
            </Field>
            <Field id="about-intro" label="Paragraf pembuka">
              <Textarea id="about-intro" rows={4} value={draft.intro} onChange={(e) => set("intro", e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="about-year" label="Tahun berdiri" hint={years > 0 ? `Tampil sebagai "${years}+ tahun mendidik sejak ${draft.foundedYear}"` : undefined}>
                <Input id="about-year" type="number" value={draft.foundedYear} onChange={(e) => set("foundedYear", Number(e.target.value))} />
              </Field>
              <Field id="about-button" label="Label tombol">
                <Input id="about-button" value={draft.buttonLabel} onChange={(e) => set("buttonLabel", e.target.value)} />
              </Field>
            </div>
            <Field id="about-vision" label="Visi">
              <Textarea id="about-vision" rows={2} value={draft.vision} onChange={(e) => set("vision", e.target.value)} />
            </Field>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Misi (tampil bernomor)</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => set("missions", [...draft.missions, ""])} disabled={draft.missions.length >= 6}>
                  <Plus className="mr-1 h-3.5 w-3.5" />Tambah misi
                </Button>
              </div>
              <ol className="space-y-2">
                {draft.missions.map((m, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold">{i + 1}</span>
                    <Textarea rows={2} value={m} onChange={(e) => setMission(i, e.target.value)} aria-label={`Misi ${i + 1}`} className="min-h-0" />
                    <div className="flex shrink-0 flex-col gap-1">
                      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => moveMission(i, -1)} aria-label="Naikkan"><ArrowUp className="h-3.5 w-3.5" /></Button>
                      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={i === draft.missions.length - 1} onClick={() => moveMission(i, 1)} aria-label="Turunkan"><ArrowDown className="h-3.5 w-3.5" /></Button>
                    </div>
                    <Button type="button" size="icon" variant="ghost" className="mt-1 h-8 w-8 text-destructive" onClick={() => set("missions", draft.missions.filter((_, j) => j !== i))} aria-label={`Hapus misi ${i + 1}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ol>
            </div>
          </fieldset>
        </Section>

        <Section title="Foto" description="Foto utama tampil di bingkai lengkung" className="xl:col-span-2">
          <div className="space-y-5 p-5">
            <ImagePicker label="Foto utama (potret)" value={draft.mainImage} onChange={(v) => set("mainImage", v)} disabled={!canManage} />
            <Field id="about-main-alt" label="Deskripsi foto utama (pembaca layar)">
              <Input id="about-main-alt" value={draft.mainImageAlt} disabled={!canManage} onChange={(e) => set("mainImageAlt", e.target.value)} />
            </Field>
            <ImagePicker label="Foto kecil (persegi)" value={draft.insetImage} onChange={(v) => set("insetImage", v)} disabled={!canManage} />
            <Field id="about-inset-alt" label="Deskripsi foto kecil">
              <Input id="about-inset-alt" value={draft.insetImageAlt} disabled={!canManage} onChange={(e) => set("insetImageAlt", e.target.value)} />
            </Field>
          </div>
        </Section>
      </div>
      <SaveBar what="Tentang Kami" dirty={dirty} disabled={!canManage} onSave={save} onCancel={() => setDraft(saved)} onReset={() => { aboutStore.set(defaultAbout); setDraft(defaultAbout); toast.success("Tentang Kami dikembalikan ke isi bawaan"); }} />
    </div>
  );
}

// ─── Fasilitas ───
const facilityColumns: CrudColumn<FacilityItem>[] = [
  { key: "order", label: "Urutan", className: "w-16 text-center" },
  {
    key: "iconKey",
    label: "Ikon",
    className: "w-16",
    render: (v) => {
      const Icon = getIconComponent(String(v));
      return <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>;
    },
  },
  { key: "title", label: "Nama fasilitas", className: "font-medium" },
  { key: "desc", label: "Keterangan", className: "max-w-[280px] text-xs text-muted-foreground" },
  {
    key: "status",
    label: "Status",
    render: (v) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{v}</span>,
  },
];

const facilityForm: CrudFormField[] = [
  { key: "title", label: "Nama fasilitas", type: "text", placeholder: "Contoh: Klinik Santri" },
  { key: "desc", label: "Keterangan singkat", type: "textarea", placeholder: "Satu kalimat, misal: Dokter jaga & perawat 24 jam" },
  { key: "iconKey", label: "Ikon", type: "icon_select" },
  { key: "order", label: "Urutan tampil", type: "number" },
  { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif — tampil" }, { value: "Nonaktif", label: "Nonaktif — disembunyikan" }] },
];

function FacilitiesEditor({ canManage }: { canManage: boolean }) {
  const saved = withFacilitiesDefaults(useStore(facilitiesStore));
  const items = useStore(facilityItemsStore);
  const [draft, setDraft] = useState<FacilitiesContent>(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <K extends keyof FacilitiesContent>(k: K, v: FacilitiesContent[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const activeCount = items.filter((i) => i.status === "Aktif").length;

  const save = () => {
    if (!draft.title.trim()) return toast.error("Judul wajib diisi");
    if (!draft.mainImage || !draft.secondaryImage || !draft.roundImage) return toast.error("Ketiga foto wajib diisi");
    facilitiesStore.set(draft);
    toast.success("Bagian Fasilitas disimpan", { description: "Langsung berlaku di beranda." });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-5">
        <Section title="Teks & sorotan" description="Judul bagian dan kartu angka di atas foto" className="xl:col-span-2">
          <fieldset disabled={!canManage} className="space-y-4 p-5">
            <Field id="fac-title" label="Judul">
              <Input id="fac-title" value={draft.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field id="fac-desc" label="Deskripsi">
              <Textarea id="fac-desc" rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <div className="rounded-lg border bg-muted/40 p-3">
              <p className="mb-3 text-xs font-medium text-muted-foreground">Kartu sorotan (kosongkan angka untuk menyembunyikan)</p>
              <div className="grid grid-cols-2 gap-3">
                <Field id="fac-stat" label="Angka">
                  <Input id="fac-stat" value={draft.statValue} onChange={(e) => set("statValue", e.target.value)} placeholder="24" />
                </Field>
                <Field id="fac-unit" label="Satuan">
                  <Input id="fac-unit" value={draft.statUnit} onChange={(e) => set("statUnit", e.target.value)} placeholder="jam" />
                </Field>
              </div>
              <div className="mt-3">
                <Field id="fac-stat-label" label="Keterangan">
                  <Input id="fac-stat-label" value={draft.statLabel} onChange={(e) => set("statLabel", e.target.value)} />
                </Field>
              </div>
            </div>
          </fieldset>
        </Section>

        <Section title="Foto" description="Dua foto potong-daun dan satu foto bulat" className="xl:col-span-3">
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <div className="space-y-3">
              <ImagePicker label="Foto besar" value={draft.mainImage} onChange={(v) => set("mainImage", v)} disabled={!canManage} />
              <Field id="fac-main-cap" label="Label foto besar">
                <Input id="fac-main-cap" value={draft.mainCaption} disabled={!canManage} onChange={(e) => set("mainCaption", e.target.value)} />
              </Field>
            </div>
            <div className="space-y-3">
              <ImagePicker label="Foto kedua" value={draft.secondaryImage} onChange={(v) => set("secondaryImage", v)} disabled={!canManage} />
              <Field id="fac-sec-cap" label="Label foto kedua">
                <Input id="fac-sec-cap" value={draft.secondaryCaption} disabled={!canManage} onChange={(e) => set("secondaryCaption", e.target.value)} />
              </Field>
            </div>
            <ImagePicker label="Foto bulat kecil" value={draft.roundImage} onChange={(v) => set("roundImage", v)} disabled={!canManage} />
          </div>
        </Section>
      </div>
      <SaveBar what="Fasilitas" dirty={dirty} disabled={!canManage} onSave={save} onCancel={() => setDraft(saved)} onReset={() => { facilitiesStore.set(defaultFacilities); setDraft(defaultFacilities); toast.success("Fasilitas dikembalikan ke isi bawaan"); }} />

      <CrudPage<FacilityItem>
        title="Daftar fasilitas"
        subtitle={`${activeCount} fasilitas aktif tampil di beranda · disarankan 4 atau 6 agar kolom rapi`}
        columns={facilityColumns}
        formFields={facilityForm}
        initialData={items}
        onDataChange={(rows) =>
          facilityItemsStore.set(rows.map((r) => ({ ...r, order: Number(r.order) || 0, status: r.status || "Aktif", iconKey: r.iconKey || "Home", createdAt: r.createdAt || today() })))
        }
        searchKeys={["title", "desc"]}
        searchPlaceholder="Cari fasilitas..."
        filters={[{ key: "status", label: "Status" }]}
        idKey="id"
        addLabel="Tambah Fasilitas"
        orderKey="order"
        readOnly={!canManage}
      />
    </div>
  );
}

// ─── Statistik ───
const statColumns: CrudColumn<HomeStat>[] = [
  { key: "order", label: "Urutan", className: "w-16 text-center" },
  {
    key: "iconKey",
    label: "Ikon",
    className: "w-16",
    render: (v) => {
      const Icon = getIconComponent(String(v));
      return <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>;
    },
  },
  {
    key: "value",
    label: "Angka tampil",
    render: (v, row) => (
      <span className="font-semibold tabular-nums">
        {Number(v).toLocaleString("id-ID")}
        <span className="text-accent">{row.suffix}</span>
      </span>
    ),
  },
  { key: "label", label: "Keterangan", className: "font-medium" },
  {
    key: "status",
    label: "Status",
    render: (v) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{v}</span>,
  },
];

const statForm: CrudFormField[] = [
  { key: "value", label: "Angka (bilangan bulat)", type: "number", placeholder: "Contoh: 1250" },
  { key: "suffix", label: "Akhiran setelah angka", type: "text", placeholder: "Contoh: + (kosongkan bila tidak perlu)" },
  { key: "label", label: "Keterangan", type: "text", placeholder: "Contoh: Santri aktif" },
  { key: "iconKey", label: "Ikon", type: "icon_select" },
  { key: "order", label: "Urutan tampil", type: "number" },
  { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif — tampil" }, { value: "Nonaktif", label: "Nonaktif — disembunyikan" }] },
];

function StatsEditor({ canManage }: { canManage: boolean }) {
  const stats = useStore(statsStore);
  const active = stats.filter((s) => s.status === "Aktif").length;
  return (
    <CrudPage<HomeStat>
      title="Angka di bawah hero"
      subtitle={`${active} angka aktif · tampil di kartu tepat di bawah hero dan dihitung naik dari 0 saat halaman dibuka. Disarankan 3–4 angka.`}
      columns={statColumns}
      formFields={statForm}
      initialData={stats}
      normalize={normalizeStat}
      onDataChange={(rows) => statsStore.set(rows.map(normalizeStat))}
      searchKeys={["label"]}
      searchPlaceholder="Cari angka..."
      filters={[{ key: "status", label: "Status" }]}
      idKey="id"
      addLabel="Tambah Angka"
      orderKey="order"
      readOnly={!canManage}
    />
  );
}

const testimonialColumns: CrudColumn<Testimonial>[] = [
  { key: "order", label: "Urutan", className: "w-16 tabular-nums" },
  { key: "name", label: "Nama", className: "font-medium" },
  { key: "role", label: "Peran" },
  { key: "text", label: "Kutipan", render: (v) => <span className="line-clamp-2 max-w-md text-xs text-muted-foreground">{String(v)}</span> },
  {
    key: "status",
    label: "Status",
    render: (v) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{v}</span>,
  },
];

const testimonialForm: CrudFormField[] = [
  { key: "name", label: "Nama", type: "text", placeholder: "Contoh: H. Ahmad Fauzi, S.Pd." },
  { key: "role", label: "Peran", type: "text", placeholder: "Contoh: Wali Santri / Alumni / Santri Kelas 12" },
  { key: "text", label: "Kutipan", type: "textarea", placeholder: "Pendapat singkat, 1–3 kalimat." },
  { key: "order", label: "Urutan tampil", type: "number" },
  { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif — tampil" }, { value: "Nonaktif", label: "Nonaktif — disembunyikan" }] },
];

function TestimonialsEditor({ canManage }: { canManage: boolean }) {
  const rows = useStore(testimonialStore);
  const active = rows.filter((t) => t.status === "Aktif").length;
  return (
    <CrudPage<Testimonial>
      title="Testimoni"
      subtitle={`${active} testimoni aktif · tampil di bagian "Apa Kata Mereka" di beranda. Disarankan 3 atau kelipatannya.`}
      columns={testimonialColumns}
      formFields={testimonialForm}
      initialData={rows}
      normalize={normalizeTestimonial}
      onDataChange={(next) => testimonialStore.set(next.map(normalizeTestimonial))}
      searchKeys={["name", "role", "text"]}
      searchPlaceholder="Cari testimoni..."
      filters={[{ key: "status", label: "Status" }]}
      idKey="id"
      addLabel="Tambah Testimoni"
      orderKey="order"
      readOnly={!canManage}
    />
  );
}

export default function ManageHomeContent() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("content_home.manage");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Konten Beranda</h1>
          <p className="text-sm text-muted-foreground">Angka di bawah hero, profil pesantren beserta visi-misi, fasilitas, dan testimoni di halaman depan.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/#about" target="_blank" rel="noreferrer"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />Lihat di beranda</Link>
        </Button>
      </div>
      {!canManage && (
        <p className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5" />Anda hanya dapat melihat. Perubahan memerlukan izin kelola konten beranda.
        </p>
      )}
      <Tabs defaultValue="stats">
        <TabsList>
          <TabsTrigger value="stats" className="gap-1.5"><BarChart3 className="h-3.5 w-3.5" />Statistik</TabsTrigger>
          <TabsTrigger value="about" className="gap-1.5"><Building className="h-3.5 w-3.5" />Tentang Kami</TabsTrigger>
          <TabsTrigger value="facilities" className="gap-1.5"><LayoutList className="h-3.5 w-3.5" />Fasilitas</TabsTrigger>
          <TabsTrigger value="testimonials" className="gap-1.5"><MessageSquareQuote className="h-3.5 w-3.5" />Testimoni</TabsTrigger>
        </TabsList>
        <TabsContent value="stats" className="mt-4"><StatsEditor canManage={canManage} /></TabsContent>
        <TabsContent value="about" className="mt-4"><AboutEditor canManage={canManage} /></TabsContent>
        <TabsContent value="facilities" className="mt-4"><FacilitiesEditor canManage={canManage} /></TabsContent>
        <TabsContent value="testimonials" className="mt-4"><TestimonialsEditor canManage={canManage} /></TabsContent>
      </Tabs>
    </div>
  );
}
