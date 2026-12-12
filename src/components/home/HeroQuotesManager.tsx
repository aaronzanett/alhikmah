import { useState } from "react";
import { BookOpenText, Eye, Save, Timer } from "lucide-react";
import { toast } from "sonner";
import { CrudPage, type CrudColumn, type CrudFormField } from "@/components/CrudPage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Section } from "@/components/kit";
import { QuoteRotator } from "@/components/home/QuoteRotator";
import { useStore } from "@/lib/store";
import { activeHeroQuotes, heroQuoteSettingsStore, heroQuoteStore, type HeroQuote, type HeroQuoteSettings } from "@/data/heroData";

const KINDS = ["Al-Qur'an", "Hadits", "Mahfudzat"] as const;

const columns: CrudColumn<HeroQuote>[] = [
  { key: "order", label: "Urutan", className: "w-16 text-center" },
  {
    key: "kind",
    label: "Jenis",
    render: (v) => <span className="whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{v}</span>,
  },
  { key: "arabic", label: "Teks Arab", render: (v) => <span lang="ar" dir="rtl" className="block max-w-[260px] truncate font-arabic text-base">{v}</span> },
  { key: "translation", label: "Terjemahan", render: (v) => <span className="line-clamp-2 max-w-[320px] text-xs">{v}</span> },
  { key: "source", label: "Sumber", className: "whitespace-nowrap text-xs font-medium" },
  {
    key: "status",
    label: "Status",
    render: (v) => (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v === "Aktif" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{v}</span>
    ),
  },
];

const formFields: CrudFormField[] = [
  { key: "kind", label: "Jenis", type: "select", options: KINDS.map((k) => ({ value: k, label: k })) },
  { key: "arabic", label: "Teks Arab (lengkap dengan harakat)", type: "textarea", placeholder: "وَقُلْ رَبِّ زِدْنِي عِلْمًا" },
  { key: "latin", label: "Transliterasi (opsional, untuk kutipan pendek)", type: "text", placeholder: "Man jadda wajada" },
  { key: "translation", label: "Terjemahan", type: "textarea", placeholder: "Dan katakanlah, \"Ya Tuhanku, tambahkanlah ilmu kepadaku.\"" },
  { key: "source", label: "Sumber / rujukan", type: "text", placeholder: "QS. Taha: 114 · HR. Bukhari no. 5027" },
  { key: "order", label: "Urutan tampil", type: "number" },
  { key: "status", label: "Status", type: "select", options: [{ value: "Aktif", label: "Aktif — tampil" }, { value: "Nonaktif", label: "Nonaktif — disembunyikan" }] },
];

/** Settings + preview + list for the rotating quotes in the homepage hero. */
export function HeroQuotesManager() {
  const quotes = useStore(heroQuoteStore);
  const saved = useStore(heroQuoteSettingsStore);
  const [draft, setDraft] = useState<HeroQuoteSettings>(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const active = activeHeroQuotes(quotes);

  const save = () => {
    const intervalSec = Math.round(Number(draft.intervalSec));
    if (!(intervalSec >= 5 && intervalSec <= 60)) return toast.error("Durasi harus 5–60 detik");
    heroQuoteSettingsStore.set({ ...draft, intervalSec });
    setDraft((d) => ({ ...d, intervalSec }));
    toast.success("Pengaturan kutipan disimpan", { description: "Langsung berlaku di beranda." });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-5">
        <Section
          title={<span className="flex items-center gap-2"><Timer className="h-4 w-4" />Pengaturan kutipan</span>}
          description="Kutipan berganti dengan animasi kata demi kata"
          className="lg:col-span-2"
        >
          <div className="space-y-4 p-5">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Tampilkan kutipan di hero</span>
                <span className="block text-xs text-muted-foreground">Nonaktifkan untuk menyembunyikan seluruh blok kutipan</span>
              </span>
              <Switch checked={draft.enabled} onCheckedChange={(v) => setDraft((d) => ({ ...d, enabled: v }))} />
            </label>
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Tampilkan teks Arab</span>
                <span className="block text-xs text-muted-foreground">Jika mati, hanya terjemahan & sumber</span>
              </span>
              <Switch checked={draft.showArabic} onCheckedChange={(v) => setDraft((d) => ({ ...d, showArabic: v }))} />
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="quote-interval">Durasi tiap kutipan (detik)</Label>
              <Input
                id="quote-interval"
                type="number"
                min={5}
                max={60}
                value={draft.intervalSec}
                onChange={(e) => setDraft((d) => ({ ...d, intervalSec: Number(e.target.value) }))}
                className="w-32"
              />
              <p className="text-[11px] text-muted-foreground">Bawaan 10 detik. Rotasi berhenti sementara saat kursor berada di atas kutipan.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={save} disabled={!dirty}><Save className="mr-1 h-4 w-4" />Simpan</Button>
              {dirty && <Button size="sm" variant="ghost" onClick={() => setDraft(saved)}>Batal</Button>}
              <span className="ml-auto text-xs text-muted-foreground">{active.length} kutipan aktif</span>
            </div>
          </div>
        </Section>

        <Section
          title={<span className="flex items-center gap-2"><Eye className="h-4 w-4" />Pratinjau</span>}
          description={dirty ? "Menampilkan pengaturan yang belum disimpan" : "Sama seperti di beranda"}
          className="lg:col-span-3"
        >
          <div className="relative overflow-hidden bg-primary p-6 text-primary-foreground">
            {draft.enabled && active.length ? (
              <QuoteRotator settingsOverride={draft} />
            ) : (
              <p className="flex items-center gap-2 text-sm text-primary-foreground/80"><BookOpenText className="h-4 w-4" />Blok kutipan disembunyikan.</p>
            )}
          </div>
        </Section>
      </div>

      <CrudPage<HeroQuote>
        title="Daftar kutipan"
        subtitle="Ayat Al-Qur'an, hadits, dan mahfudzat — pastikan teks dan sumber telah diperiksa ustadz sebelum ditampilkan."
        idKey="id"
        initialData={quotes}
        onDataChange={(rows) =>
          heroQuoteStore.set(rows.map((r) => ({ ...r, order: Number(r.order) || 0, status: r.status || "Aktif", kind: r.kind || "Al-Qur'an" })))
        }
        columns={columns}
        formFields={formFields}
        orderKey="order"
        searchKeys={["arabic", "translation", "source", "latin"]}
        searchPlaceholder="Cari kutipan / sumber..."
        addLabel="Tambah Kutipan"
        filters={[{ key: "kind", label: "Jenis" }, { key: "status", label: "Status" }]}
        detailFields={[
          { key: "kind", label: "Jenis" },
          { key: "source", label: "Sumber" },
          { key: "arabic", label: "Teks Arab", type: "long-text", render: (v) => <p lang="ar" dir="rtl" className="font-arabic text-2xl leading-loose">{v}</p> },
          { key: "latin", label: "Transliterasi" },
          { key: "translation", label: "Terjemahan", type: "long-text" },
        ]}
      />
    </div>
  );
}
