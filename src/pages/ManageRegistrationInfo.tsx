import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  ListOrdered, Calendar, HelpCircle, DollarSign, Plus, Pencil, Trash2,
  CheckCircle2, ChevronUp, ChevronDown, Eye, EyeOff, GraduationCap,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AdmissionPrograms } from "@/components/admin/AdmissionPrograms";
import { ProgramPicker } from "@/components/forms/ProgramPicker";
import { normalizeProgram, programStore, programTitle } from "@/data/programsData";
import { iconRegistry, iconKeys, getIconComponent, colorPresets } from "@/lib/iconMap";

import {
  registrationStepsStore,
  faqStore,
  requirementStore,
  costStore,
  feeConfigStore,
  type AlurItem,
  type PersyaratanItem,
  type BiayaItem,
  type FAQItem,
  type FeeMode,
} from "@/data/registrationData";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useListFilter, usePagination } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";

// ─── Tab Sections ───
const tabs = [
  { value: "jadwal", label: "Program & Jadwal", icon: Calendar, count: 0 },
  { value: "alur", label: "Alur Pendaftaran", icon: ListOrdered, count: 0 },
  { value: "persyaratan", label: "Persyaratan", icon: CheckCircle2, count: 0 },
  { value: "biaya", label: "Biaya", icon: DollarSign, count: 0 },
  { value: "faq", label: "FAQ", icon: HelpCircle, count: 0 },
];

/** Reads a dynamic field from a typed record (used by the generic ordering helpers). */
const field = (item: object, key: string): unknown => (item as Record<string, unknown>)[key];

const ManageRegistrationInfo = () => {
  // Steps are persisted so the public /registration page follows every change made here.
  const alurRaw = useStore(registrationStepsStore);
  const alur = useMemo(() => [...alurRaw].sort((a, b) => a.step - b.step), [alurRaw]);
  const setAlur = registrationStepsStore.set;
  const persyaratanRaw = useStore(requirementStore);
  const persyaratan = useMemo(() => [...persyaratanRaw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [persyaratanRaw]);
  const setPersyaratan = requirementStore.set;
  const biayaRaw = useStore(costStore);
  const biaya = useMemo(() => [...biayaRaw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [biayaRaw]);
  const setBiaya = costStore.set;
  const faqRaw = useStore(faqStore);
  const faq = useMemo(() => [...faqRaw].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [faqRaw]);
  const setFaq = faqStore.set;
  const feeConfig = useStore(feeConfigStore);
  const setFeeConfig = feeConfigStore.set;

  // One dialog edits five differently-shaped item types, so its draft is loosely typed.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editDialog, setEditDialog] = useState<{ type: string; data: any; isNew: boolean } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ type: string; id: string } | null>(null);

  const programs = useStore(programStore);
  const psbPrograms = useMemo(() => programs.filter((p) => p.admission !== "none" && p.status !== "Nonaktif").sort((a, b) => a.order - b.order), [programs]);

  const showToast = (msg: string) => toast.success(msg, { duration: 2500 });

  // ─── List filters & pagination (15 per page) ───
  const statusFilterDef = <T extends { status?: string }>() => ({ key: "status", label: "Status", get: (i: T) => i.status });
  const fAlur = useListFilter(alur, { search: (i) => `${i.title} ${i.desc}`, searchPlaceholder: "Cari langkah...", filters: [statusFilterDef<AlurItem>()] });
  const fPers = useListFilter(persyaratan, { search: (i) => i.title, searchPlaceholder: "Cari persyaratan...", filters: [statusFilterDef<PersyaratanItem>()] });
  const fBiaya = useListFilter(biaya, { search: (i) => `${i.item} ${i.note}`, searchPlaceholder: "Cari biaya...", filters: [statusFilterDef<BiayaItem>()] });
  const fFaq = useListFilter(faq, { search: (i) => `${i.question} ${i.answer}`, searchPlaceholder: "Cari pertanyaan...", filters: [statusFilterDef<FAQItem>()] });
  const pAlur = usePagination(fAlur.filtered);
  const pPers = usePagination(fPers.filtered);
  const pBiaya = usePagination(fBiaya.filtered);
  const pFaq = usePagination(fFaq.filtered);

  // ─── Generic handlers ───
  const handleDelete = () => {
    if (!deleteDialog) return;
    const { type, id } = deleteDialog;
    if (type === "alur") setAlur((prev) => prev.filter((i) => i.id !== id));
    if (type === "persyaratan") setPersyaratan((prev) => prev.filter((i) => i.id !== id));
    if (type === "biaya") setBiaya((prev) => prev.filter((i) => i.id !== id));
    if (type === "faq") setFaq((prev) => prev.filter((i) => i.id !== id));
    setDeleteDialog(null);
    showToast("Item berhasil dihapus");
  };

  const handleSave = () => {
    if (!editDialog) return;
    const { type, data, isNew } = editDialog;

    const enforceAndSort = <T extends { id: string }>(items: T[], orderField: string, newOrder: number, currentId: string | null): T[] => {
      const conflict = items.find((i) => Number(field(i, orderField)) === newOrder && i.id !== currentId);
      let result = items;
      if (conflict) {
        toast.success(`Urutan ${newOrder} sudah digunakan, item lain digeser otomatis.`, { duration: 3000 });
        result = items.map((i) => {
          if (i.id === currentId) return i;
          if (Number(field(i, orderField)) >= newOrder) return { ...i, [orderField]: Number(field(i, orderField)) + 1 };
          return i;
        });
      }
      return result;
    };

    const sortBy = <T extends object>(items: T[], key: string): T[] =>
      [...items].sort((a, b) => Number(field(a, key)) - Number(field(b, key)));

    if (type === "alur") {
      setAlur((prev) => {
        const shifted = enforceAndSort(prev, "step", Number(data.step), isNew ? null : data.id);
        const updated = isNew ? [...shifted, { ...data, id: `A${Date.now()}` }] : shifted.map((i) => (i.id === data.id ? data : i));
        return sortBy(updated, "step");
      });
    }
    if (type === "persyaratan") {
      setPersyaratan((prev) => {
        const shifted = enforceAndSort(prev, "order", Number(data.order), isNew ? null : data.id);
        const updated = isNew ? [...shifted, { ...data, id: `P${Date.now()}` }] : shifted.map((i) => (i.id === data.id ? data : i));
        return sortBy(updated, "order");
      });
    }
    if (type === "biaya") {
      setBiaya((prev) => {
        const shifted = enforceAndSort(prev, "order", Number(data.order), isNew ? null : data.id);
        const updated = isNew ? [...shifted, { ...data, id: `B${Date.now()}` }] : shifted.map((i) => (i.id === data.id ? data : i));
        return sortBy(updated, "order");
      });
    }
    if (type === "faq") {
      setFaq((prev) => {
        const shifted = enforceAndSort(prev, "order", Number(data.order), isNew ? null : data.id);
        const updated = isNew ? [...shifted, { ...data, id: `F${Date.now()}` }] : shifted.map((i) => (i.id === data.id ? data : i));
        return sortBy(updated, "order");
      });
    }
    setEditDialog(null);
    showToast(isNew ? "Item berhasil ditambahkan" : "Item berhasil diperbarui");
  };

  const toggleStatus = (type: string, id: string) => {
    const toggle = <T extends { status?: string }>(item: T): T => ({ ...item, status: item.status === "Aktif" ? "Nonaktif" : "Aktif" });
    if (type === "alur") setAlur((prev) => prev.map((i) => (i.id === id ? toggle(i) : i)));
    if (type === "persyaratan") setPersyaratan((prev) => prev.map((i) => (i.id === id ? toggle(i) : i)));
    if (type === "biaya") setBiaya((prev) => prev.map((i) => (i.id === id ? toggle(i) : i)));
    if (type === "faq") setFaq((prev) => prev.map((i) => (i.id === id ? toggle(i) : i)));
    showToast("Status berhasil diubah");
  };

  const moveItem = (type: string, id: string, direction: "up" | "down") => {
    const reorder = <T extends { id: string }>(items: T[], orderField: string): T[] => {
      // Work on sorted copies: store rows must never be mutated in place (saves compare old vs new).
      const sorted = [...items].sort((x, y) => Number((x as Record<string, unknown>)[orderField] ?? 0) - Number((y as Record<string, unknown>)[orderField] ?? 0)).map((i) => ({ ...i }));
      const idx = sorted.findIndex((i) => i.id === id);
      if ((direction === "up" && idx === 0) || (direction === "down" && idx === sorted.length - 1)) return items;
      const newItems = sorted;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      const a = newItems[idx] as Record<string, unknown>;
      const b = newItems[swapIdx] as Record<string, unknown>;
      const tempOrder = a[orderField];
      a[orderField] = b[orderField];
      b[orderField] = tempOrder;
      [newItems[idx], newItems[swapIdx]] = [newItems[swapIdx], newItems[idx]];
      return newItems;
    };
    if (type === "persyaratan") setPersyaratan((prev) => reorder(prev, "order"));
    if (type === "biaya") setBiaya((prev) => reorder(prev, "order"));
    if (type === "faq") setFaq((prev) => reorder(prev, "order"));
    showToast("Urutan berhasil diubah");
  };

  // ─── Tab counts ───
  const tabsWithCount = tabs.map((t) => {
    if (t.value === "alur") return { ...t, count: alur.length };
    if (t.value === "jadwal") return { ...t, count: psbPrograms.length };
    if (t.value === "persyaratan") return { ...t, count: persyaratan.length };
    if (t.value === "biaya") return { ...t, count: biaya.length };
    if (t.value === "faq") return { ...t, count: faq.length };
    return t;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Kelola Info Pendaftaran</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Atur program yang menerima pendaftaran beserta gelombangnya, lalu alur, persyaratan, biaya, dan FAQ halaman pendaftaran.
        </p>
      </div>

      <Tabs defaultValue="jadwal" className="space-y-6">
        <TabsList className="w-full flex flex-wrap h-auto gap-1 bg-muted/50 p-1.5 rounded-xl">
          {tabsWithCount.map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
            >
              <tab.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-background/20">{tab.count}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ═══ ALUR PENDAFTARAN ═══ */}
        <TabsContent value="alur" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Kelola langkah-langkah alur pendaftaran yang ditampilkan di halaman depan.</p>
            <Button size="sm" onClick={() => setEditDialog({
              type: "alur", isNew: true,
              data: { step: Math.max(0, ...alur.map(a => a.step)) + 1, title: "", desc: "", details: [], status: "Aktif", iconKey: "ClipboardList", color: "bg-primary/10 text-primary" },
            })}>
              <Plus className="h-4 w-4 mr-1" /> Tambah Langkah
            </Button>
          </div>
          <FilterBar state={fAlur} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pAlur.pageRows.map((item) => {
              const Icon = getIconComponent(item.iconKey);
              return (
                <Card key={item.id} className={`relative group ${item.status === "Nonaktif" ? "opacity-50" : ""}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus("alur", item.id)}>
                          {item.status === "Aktif" ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditDialog({ type: "alur", data: { ...item }, isNew: false })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteDialog({ type: "alur", id: item.id })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs font-bold text-muted-foreground/40">0{item.step}</span>
                      <CardTitle className="text-sm">{item.title}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">{item.desc}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.details.filter(Boolean).map((d, j) => (
                        <span key={j} className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-primary/8 text-primary border border-primary/15 px-2.5 py-1 rounded-full">
                          <CheckCircle2 className="h-3 w-3 shrink-0" /> {d}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <Paginator state={pAlur} unit="langkah" className="border rounded-xl bg-card" />
        </TabsContent>

        {/* ═══ PROGRAM & JADWAL ═══ */}
        <TabsContent value="jadwal" className="space-y-4">
          <AdmissionPrograms />
        </TabsContent>

        {/* ═══ PERSYARATAN ═══ */}
        <TabsContent value="persyaratan" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Kelola daftar persyaratan pendaftaran.</p>
            <Button size="sm" onClick={() => setEditDialog({
              type: "persyaratan", isNew: true,
              data: { title: "", order: Math.max(0, ...persyaratan.map(p => p.order ?? 0)) + 1, status: "Aktif" },
            })}>
              <Plus className="h-4 w-4 mr-1" /> Tambah Syarat
            </Button>
          </div>
          <FilterBar state={fPers} />
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {pPers.pageRows.map((item) => [item, persyaratan.indexOf(item)] as const).map(([item, idx]) => (
                  <div key={item.id} className={cn("flex items-center gap-3 p-4 transition-colors hover:bg-muted/30", item.status === "Nonaktif" && "opacity-50")}>
                    <div className="flex flex-col gap-0.5">
                      <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === 0} onClick={() => moveItem("persyaratan", item.id, "up")}>
                        <ChevronUp className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === persyaratan.length - 1} onClick={() => moveItem("persyaratan", item.id, "down")}>
                        <ChevronDown className="h-3 w-3" />
                      </Button>
                    </div>
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-primary text-xs font-bold shrink-0">{idx + 1}</span>
                    <span className="flex-1 text-sm text-foreground">{item.title}</span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus("persyaratan", item.id)} title={item.status === "Aktif" ? "Sembunyikan" : "Tampilkan"}>
                        {item.status === "Aktif" ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditDialog({ type: "persyaratan", data: { ...item }, isNew: false })}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteDialog({ type: "persyaratan", id: item.id })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
                {persyaratan.length === 0 && (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    Belum ada persyaratan. Klik "Tambah Syarat" untuk memulai.
                  </div>
                )}
              </div>
              <Paginator state={pPers} unit="syarat" />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ BIAYA ═══ */}
        <TabsContent value="biaya" className="space-y-4">
          {/* ═══ BIAYA PENDAFTARAN CONFIG ═══ */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-primary" />
                Biaya Pendaftaran
              </CardTitle>
              <CardDescription className="text-xs">Biaya yang dibayar saat mengisi formulir online.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <RadioGroup
                value={feeConfig.mode}
                onValueChange={(v) => setFeeConfig(prev => ({ ...prev, mode: v as FeeMode }))}
                className="grid gap-3 sm:grid-cols-3"
              >
                {[
                  { value: "free", label: "Gratis", desc: "Tidak ada biaya pendaftaran" },
                  { value: "global", label: "Seragam", desc: "Biaya sama untuk semua program" },
                  { value: "per-program", label: "Per Program", desc: "Biaya berbeda tiap program" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all hover:bg-muted/50",
                      feeConfig.mode === opt.value ? "border-primary bg-primary/5 ring-1 ring-primary" : ""
                    )}
                  >
                    <RadioGroupItem value={opt.value} className="mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </RadioGroup>

              {feeConfig.mode === "global" && (
                <div className="space-y-2 max-w-xs">
                  <label className="text-sm font-medium">Biaya Pendaftaran</label>
                  <Input
                    value={feeConfig.globalAmount}
                    onChange={(e) => setFeeConfig(prev => ({ ...prev, globalAmount: e.target.value }))}
                    placeholder="Rp 350.000"
                  />
                </div>
              )}

              {feeConfig.mode === "per-program" && (
                <div className="space-y-3">
                  <label className="text-sm font-medium">Biaya per Program</label>
                  {psbPrograms.map(prog => (
                    <div key={prog.id} className="flex items-center gap-3">
                      <span className="text-sm text-foreground min-w-[180px]">{prog.title}</span>
                      <Input
                        className="max-w-[200px]"
                        aria-label={`Biaya pendaftaran ${prog.title}`}
                        value={feeConfig.programFees[prog.id] ?? feeConfig.programFees[prog.title] ?? ""}
                        onChange={(e) => setFeeConfig(prev => ({
                          ...prev,
                          programFees: { ...prev.programFees, [prog.id]: e.target.value },
                        }))}
                        placeholder="Rp 0"
                      />
                    </div>
                  ))}
                </div>
              )}

              {feeConfig.mode === "free" && (
                <div className="rounded-lg bg-success/10 p-3 text-sm text-success font-medium flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Pendaftaran gratis — tidak ada biaya yang dikenakan.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2"><GraduationCap className="h-4 w-4 text-primary" /> SPP per program</CardTitle>
              <CardDescription className="text-xs">SPP bulanan tiap program tampil di Rincian Biaya halaman pendaftaran dan dipakai saat membuat tagihan SPP.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {psbPrograms.map((prog) => (
                <div key={prog.id} className="flex items-center gap-3">
                  <span className="text-sm text-foreground min-w-[180px]">{prog.title}</span>
                  <Input
                    className="max-w-[200px]"
                    aria-label={`SPP bulanan ${prog.title}`}
                    value={prog.tuition}
                    onChange={(e) => programStore.set((prev) => prev.map((p) => (p.id === prog.id ? normalizeProgram({ ...p, tuition: e.target.value }) : p)))}
                    placeholder="Ikuti SPP umum"
                  />
                </div>
              ))}
              {psbPrograms.length === 0 && <p className="text-sm text-muted-foreground">Belum ada program yang menerima pendaftaran.</p>}
            </CardContent>
          </Card>

          <div className="pt-2">
            <p className="text-sm font-semibold text-foreground">Rincian biaya</p>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Rincian biaya pendidikan. Batasi ke program tertentu bila biayanya berbeda.</p>
            <Button size="sm" onClick={() => setEditDialog({
              type: "biaya", isNew: true,
              data: { item: "", amount: "", note: "", order: Math.max(0, ...biaya.map(b => b.order ?? 0)) + 1, status: "Aktif" },
            })}>
              <Plus className="h-4 w-4 mr-1" /> Tambah Biaya
            </Button>
          </div>
          <FilterBar state={fBiaya} />
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {pBiaya.pageRows.map((item) => [item, biaya.indexOf(item)] as const).map(([item, idx]) => (
                  <div key={item.id} className={cn("flex items-center gap-3 p-4 transition-colors hover:bg-muted/30", item.status === "Nonaktif" && "opacity-50")}>
                    <div className="flex flex-col gap-0.5">
                      <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === 0} onClick={() => moveItem("biaya", item.id, "up")}>
                        <ChevronUp className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === biaya.length - 1} onClick={() => moveItem("biaya", item.id, "down")}>
                        <ChevronDown className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{item.item}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.note}
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">
                          {item.programs?.length ? item.programs.map((id) => programTitle(programs, id)).join(", ") : "Semua program"}
                        </span>
                      </p>
                    </div>
                    <span className="text-sm font-bold text-primary whitespace-nowrap">{item.amount}</span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus("biaya", item.id)} title={item.status === "Aktif" ? "Sembunyikan" : "Tampilkan"}>
                        {item.status === "Aktif" ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditDialog({ type: "biaya", data: { ...item }, isNew: false })}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteDialog({ type: "biaya", id: item.id })}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
                {biaya.length === 0 && (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    Belum ada biaya. Klik "Tambah Biaya" untuk memulai.
                  </div>
                )}
              </div>
              <Paginator state={pBiaya} unit="biaya" />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ FAQ ═══ */}
        <TabsContent value="faq" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Kelola pertanyaan yang sering diajukan.</p>
            <Button size="sm" onClick={() => setEditDialog({
              type: "faq", isNew: true,
              data: { question: "", answer: "", order: Math.max(0, ...faq.map(f => f.order ?? 0)) + 1, status: "Aktif" },
            })}>
              <Plus className="h-4 w-4 mr-1" /> Tambah FAQ
            </Button>
          </div>
          <FilterBar state={fFaq} />
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {pFaq.pageRows.map((item) => [item, faq.indexOf(item)] as const).map(([item, idx]) => (
                  <div key={item.id} className={cn("p-4 transition-colors hover:bg-muted/30", item.status === "Nonaktif" && "opacity-50")}>
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col gap-0.5 mt-1">
                        <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === 0} onClick={() => moveItem("faq", item.id, "up")}>
                          <ChevronUp className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-5 w-5" disabled={idx === faq.length - 1} onClick={() => moveItem("faq", item.id, "down")}>
                          <ChevronDown className="h-3 w-3" />
                        </Button>
                      </div>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0 mt-0.5">Q</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground">{item.question}</p>
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{item.answer}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleStatus("faq", item.id)} title={item.status === "Aktif" ? "Sembunyikan" : "Tampilkan"}>
                          {item.status === "Aktif" ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditDialog({ type: "faq", data: { ...item }, isNew: false })}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteDialog({ type: "faq", id: item.id })}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
                {faq.length === 0 && (
                  <div className="p-8 text-center text-sm text-muted-foreground">
                    Belum ada FAQ. Klik "Tambah FAQ" untuk memulai.
                  </div>
                )}
              </div>
              <Paginator state={pFaq} unit="FAQ" />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ═══ EDIT DIALOG ═══ */}
      <Dialog open={!!editDialog} onOpenChange={() => setEditDialog(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editDialog?.isNew ? "Tambah" : "Edit"}{" "}
              {editDialog?.type === "alur" ? "Langkah" : editDialog?.type === "persyaratan" ? "Persyaratan" : editDialog?.type === "biaya" ? "Biaya" : "FAQ"}
            </DialogTitle>
          </DialogHeader>

          {editDialog?.type === "alur" && (
            <div className="space-y-4">
              {/* Live Preview */}
              <div className="rounded-xl border bg-muted/30 p-4">
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">Preview</p>
                <div className="flex items-start gap-3">
                  <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl shrink-0", editDialog.data.color || "bg-primary/10 text-primary")}>
                    {(() => { const Ic = getIconComponent(editDialog.data.iconKey || "ClipboardList"); return <Ic className="h-6 w-6" />; })()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-muted-foreground/40">0{editDialog.data.step}</span>
                      <span className="text-sm font-semibold text-foreground">{editDialog.data.title || "Judul langkah..."}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{editDialog.data.desc || "Deskripsi langkah..."}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><label className="text-sm font-medium">Langkah</label><Input type="number" value={editDialog.data.step} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, step: parseInt(e.target.value) || 1 } })} /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Status</label>
                  <Select value={editDialog.data.status} onValueChange={(v) => setEditDialog({ ...editDialog, data: { ...editDialog.data, status: v } })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="Aktif">Aktif</SelectItem><SelectItem value="Nonaktif">Nonaktif</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2"><label className="text-sm font-medium">Judul</label><Input value={editDialog.data.title} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, title: e.target.value } })} /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Deskripsi</label><Textarea value={editDialog.data.desc} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, desc: e.target.value } })} rows={2} /></div>

              {/* Icon Picker */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Ikon</label>
                <div className="grid grid-cols-7 gap-1.5 max-h-32 overflow-y-auto p-1 rounded-lg border bg-background">
                  {iconKeys.map((key) => {
                    const Ic = iconRegistry[key];
                    const isSelected = editDialog.data.iconKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setEditDialog({ ...editDialog, data: { ...editDialog.data, iconKey: key } })}
                        className={cn(
                          "flex flex-col items-center gap-0.5 p-1.5 rounded-lg border transition-all",
                          isSelected
                            ? "border-primary bg-primary/10 text-primary ring-1 ring-primary/30"
                            : "border-transparent hover:border-muted-foreground/20 hover:bg-muted/50 text-muted-foreground"
                        )}
                        title={key}
                      >
                        <Ic className="h-4 w-4" />
                        <span className="text-[8px] truncate w-full text-center leading-none">{key.replace(/([A-Z])/g, ' $1').trim().split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Picker */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Warna</label>
                <div className="grid grid-cols-5 gap-2">
                  {colorPresets.map((preset) => {
                    const isSelected = editDialog.data.color === preset.value;
                    const PreviewIcon = getIconComponent(editDialog.data.iconKey || "ClipboardList");
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setEditDialog({ ...editDialog, data: { ...editDialog.data, color: preset.value } })}
                        className={cn(
                          "flex flex-col items-center gap-1 p-2 rounded-lg border transition-all",
                          isSelected
                            ? "border-primary ring-1 ring-primary/30"
                            : "border-transparent hover:border-muted-foreground/20"
                        )}
                      >
                        <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", preset.value)}>
                          <PreviewIcon className="h-4 w-4" />
                        </div>
                        <span className="text-[9px] text-muted-foreground">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2"><label className="text-sm font-medium">Detail (pisahkan dengan koma)</label>
                <Textarea value={(editDialog.data.details || []).join(", ")} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, details: e.target.value.split(",").map((s: string) => s.trim()) } })} rows={3} placeholder="Isi formulir online, Upload dokumen, Konfirmasi data" />
              </div>
            </div>
          )}

          {editDialog?.type === "persyaratan" && (
            <div className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Persyaratan</label><Input value={editDialog.data.title} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, title: e.target.value } })} placeholder="Contoh: Fotokopi akta kelahiran (2 lembar)" /></div>
            </div>
          )}

          {editDialog?.type === "biaya" && (
            <div className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Nama Biaya</label><Input value={editDialog.data.item} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, item: e.target.value } })} placeholder="Contoh: SPP Bulanan" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><label className="text-sm font-medium">Jumlah</label><Input value={editDialog.data.amount} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, amount: e.target.value } })} placeholder="Rp 1.500.000" /></div>
                <div className="space-y-2"><label className="text-sm font-medium">Keterangan</label><Input value={editDialog.data.note} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, note: e.target.value } })} placeholder="Sekali bayar / Per bulan" /></div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Berlaku untuk</label>
                <ProgramPicker
                  label="Program yang dikenai biaya ini"
                  value={editDialog.data.programs}
                  onChange={(programs) => setEditDialog({ ...editDialog, data: { ...editDialog.data, programs } })}
                  options={psbPrograms.map((p) => ({ value: p.id, label: p.title }))}
                />
              </div>
            </div>
          )}

          {editDialog?.type === "faq" && (
            <div className="space-y-4">
              <div className="space-y-2"><label className="text-sm font-medium">Pertanyaan</label><Input value={editDialog.data.question} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, question: e.target.value } })} placeholder="Contoh: Berapa usia minimal untuk mendaftar?" /></div>
              <div className="space-y-2"><label className="text-sm font-medium">Jawaban</label><Textarea value={editDialog.data.answer} onChange={(e) => setEditDialog({ ...editDialog, data: { ...editDialog.data, answer: e.target.value } })} rows={3} placeholder="Tulis jawaban lengkap di sini..." /></div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(null)}>Batal</Button>
            <Button onClick={handleSave}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ DELETE DIALOG ═══ */}
      <Dialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Konfirmasi Hapus
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Item yang dihapus tidak dapat dikembalikan. Lanjutkan?
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>Batal</Button>
            <Button variant="destructive" onClick={handleDelete}>Hapus</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ManageRegistrationInfo;
