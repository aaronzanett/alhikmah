import { useListFilter, usePagination } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Pencil, Trash2, ChevronDown, ChevronRight, GripVertical,
  BookOpen, Users, GraduationCap, Save, RotateCcw, Eye, EyeOff,
  ArrowUp, ArrowDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  type UserType, type TutorialStepData, type TutorialSectionData, type TutorialData,
  useTutorialData, saveTutorialData, getIconComponent,
  tutorialIconOptions, generateId
} from "@/data/tutorialData";


const userTypeLabels: Record<UserType, { label: string; icon: typeof BookOpen }> = {
  admin: { label: "Administrator", icon: GraduationCap },
  guardian: { label: "Wali Santri", icon: Users },
  student: { label: "Santri", icon: BookOpen },
};

// ─── Step Editor Dialog ───
function StepEditorDialog({ open, onOpenChange, step, onSave }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  step: TutorialStepData | null;
  onSave: (step: TutorialStepData) => void;
}) {
  const [form, setForm] = useState<TutorialStepData>({
    id: "", title: "", description: "", icon: "BookOpen", details: [""], tips: "", isVisible: true
  });

  useEffect(() => {
    if (step) {
      setForm({ ...step, details: step.details.length > 0 ? [...step.details] : [""] });
    } else {
      setForm({ id: generateId(), title: "", description: "", icon: "BookOpen", details: [""], tips: "", isVisible: true });
    }
  }, [step, open]);

  const addDetail = () => setForm(f => ({ ...f, details: [...f.details, ""] }));
  const removeDetail = (i: number) => setForm(f => ({ ...f, details: f.details.filter((_, idx) => idx !== i) }));
  const updateDetail = (i: number, val: string) => setForm(f => ({ ...f, details: f.details.map((d, idx) => idx === i ? val : d) }));

  const handleSave = () => {
    if (!form.title.trim()) { toast.error("Judul wajib diisi"); return; }
    onSave({ ...form, details: form.details.filter(d => d.trim()) });
    onOpenChange(false);
  };

  // Render icon preview
  const PreviewIcon = getIconComponent(form.icon);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step ? "Edit Langkah" : "Tambah Langkah Baru"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Judul / Title *</Label>
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Login ke Dashboard" />
          </div>
          <div className="space-y-2">
            <Label>Deskripsi / Description</Label>
            <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Penjelasan singkat..." rows={2} />
          </div>
          <div className="space-y-2">
            <Label>Ikon / Icon</Label>
            <div className="flex items-center gap-3">
              <Select value={form.icon} onValueChange={v => setForm(f => ({ ...f, icon: v }))}>
                <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {tutorialIconOptions.map(ic => {
                    const IC = getIconComponent(ic);
                    return (
                      <SelectItem key={ic} value={ic}>
                        <span className="flex items-center gap-2"><IC className="h-4 w-4" /> {ic}</span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <PreviewIcon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Detail Langkah / Steps</Label>
              <Button variant="outline" size="sm" onClick={addDetail} className="h-7 text-xs">
                <Plus className="h-3 w-3 mr-1" /> Tambah
              </Button>
            </div>
            <div className="space-y-2">
              {form.details.map((d, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-xs text-muted-foreground mt-2.5 shrink-0 w-5">{i + 1}.</span>
                  <Input value={d} onChange={e => updateDetail(i, e.target.value)} placeholder={`Langkah ${i + 1}...`} className="flex-1" />
                  {form.details.length > 1 && (
                    <Button variant="ghost" size="sm" onClick={() => removeDetail(i)} className="h-9 w-9 p-0 text-destructive hover:text-destructive">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Tips (opsional)</Label>
            <Input value={form.tips || ""} onChange={e => setForm(f => ({ ...f, tips: e.target.value }))} placeholder="Tips tambahan..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={handleSave}><Save className="h-4 w-4 mr-1.5" /> Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Section Editor ───
function SectionEditor({ section, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast }: {
  section: TutorialSectionData;
  onUpdate: (section: TutorialSectionData) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(section.title);
  const [stepDialogOpen, setStepDialogOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<TutorialStepData | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const handleSaveTitle = () => {
    onUpdate({ ...section, title: titleDraft });
    setEditingTitle(false);
    toast.success("Judul seksi diperbarui");
  };

  const handleSaveStep = (step: TutorialStepData) => {
    const exists = section.steps.find(s => s.id === step.id);
    const newSteps = exists
      ? section.steps.map(s => s.id === step.id ? step : s)
      : [...section.steps, step];
    onUpdate({ ...section, steps: newSteps });
    toast.success(exists ? "Langkah diperbarui" : "Langkah ditambahkan");
  };

  const handleDeleteStep = (stepId: string) => {
    onUpdate({ ...section, steps: section.steps.filter(s => s.id !== stepId) });
    toast.success("Langkah dihapus");
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const newSteps = [...section.steps];
    const target = index + direction;
    if (target < 0 || target >= newSteps.length) return;
    [newSteps[index], newSteps[target]] = [newSteps[target], newSteps[index]];
    onUpdate({ ...section, steps: newSteps });
  };

  return (
    <>
      <Card className={`border ${!section.isVisible ? "opacity-60" : ""}`}>
        <CardHeader className="p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button onClick={() => setExpanded(!expanded)} className="shrink-0">
                {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              </button>
              {editingTitle ? (
                <div className="flex items-center gap-2 flex-1">
                  <Input value={titleDraft} onChange={e => setTitleDraft(e.target.value)} className="h-8 text-sm" onKeyDown={e => e.key === "Enter" && handleSaveTitle()} autoFocus />
                  <Button size="sm" variant="ghost" onClick={handleSaveTitle} className="h-8 px-2" aria-label="Simpan judul"><Save className="h-3.5 w-3.5" aria-hidden="true" /></Button>
                </div>
              ) : (
                <CardTitle className="text-sm font-semibold truncate cursor-pointer" onDoubleClick={() => setEditingTitle(true)}>
                  {section.title}
                </CardTitle>
              )}
              <Badge variant="secondary" className="text-[10px] shrink-0">{section.steps.length} langkah</Badge>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => onUpdate({ ...section, isVisible: !section.isVisible })} title={section.isVisible ? "Sembunyikan" : "Tampilkan"}>
                {section.isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={isFirst} onClick={onMoveUp} aria-label="Pindah ke atas"><ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /></Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={isLast} onClick={onMoveDown} aria-label="Pindah ke bawah"><ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /></Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setEditingTitle(true)} aria-label="Ubah judul"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /></Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteConfirm(true)} aria-label="Hapus"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></Button>
            </div>
          </div>
        </CardHeader>

        <AnimatePresence>
          {expanded && (
            <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
              <CardContent className="px-4 pt-0 pb-4 space-y-3">
                <Separator />
                {section.steps.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">Belum ada langkah. Klik tombol di bawah untuk menambahkan.</p>
                ) : (
                  <div className="space-y-2">
                    {section.steps.map((step, idx) => {
                      const StepIcon = getIconComponent(step.icon);
                      return (
                        <div key={step.id} className={`flex items-center gap-3 p-3 rounded-lg border bg-muted/20 ${!step.isVisible ? "opacity-50" : ""}`}>
                          <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <StepIcon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{step.title}</p>
                            <p className="text-xs text-muted-foreground truncate">{step.description}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-[9px]">{step.icon}</Badge>
                              <span className="text-[10px] text-muted-foreground">{step.details.length} detail</span>
                              {step.tips && <span className="text-[10px] text-primary">+ tips</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={idx === 0} onClick={() => moveStep(idx, -1)}><ArrowUp className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={idx === section.steps.length - 1} onClick={() => moveStep(idx, 1)}><ArrowDown className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                              onUpdate({ ...section, steps: section.steps.map(s => s.id === step.id ? { ...s, isVisible: !s.isVisible } : s) });
                            }}>
                              {step.isVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-muted-foreground" />}
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setEditingStep(step); setStepDialogOpen(true); }}><Pencil className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDeleteStep(step.id)}><Trash2 className="h-3 w-3" /></Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <Button variant="outline" size="sm" className="w-full" onClick={() => { setEditingStep(null); setStepDialogOpen(true); }}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Tambah Langkah
                </Button>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      <StepEditorDialog open={stepDialogOpen} onOpenChange={setStepDialogOpen} step={editingStep} onSave={handleSaveStep} />

      <AlertDialog open={deleteConfirm} onOpenChange={setDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Seksi "{section.title}"?</AlertDialogTitle>
            <AlertDialogDescription>Semua langkah dalam seksi ini akan ikut terhapus. Aksi ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={onDelete}>Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ─── FAQ Manager ───
function FaqManager({ faq, onUpdate }: {
  faq: TutorialData["faq"];
  onUpdate: (faq: TutorialData["faq"]) => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<TutorialData["faq"][0] | null>(null);
  const [form, setForm] = useState({ question: "", answer: "" });

  const handleAdd = () => {
    setEditingFaq(null);
    setForm({ question: "", answer: "" });
    setDialogOpen(true);
  };

  const handleEdit = (item: TutorialData["faq"][0]) => {
    setEditingFaq(item);
    setForm({ question: item.question, answer: item.answer });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!form.question.trim() || !form.answer.trim()) { toast.error("Pertanyaan dan jawaban wajib diisi"); return; }
    if (editingFaq) {
      onUpdate(faq.map(f => f.id === editingFaq.id ? { ...f, ...form } : f));
    } else {
      onUpdate([...faq, { id: generateId(), ...form, isVisible: true }]);
    }
    setDialogOpen(false);
    toast.success(editingFaq ? "FAQ diperbarui" : "FAQ ditambahkan");
  };

  const faqFilter = useListFilter(faq, {
    search: (x) => `${x.question} ${x.answer}`,
    searchPlaceholder: "Cari pertanyaan / jawaban...",
    filters: [{ key: "visible", label: "Tampil", get: (x) => (x.isVisible ? "Ditampilkan" : "Disembunyikan") }],
  });
  const faqPager = usePagination(faqFilter.filtered);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">FAQ ({faq.length})</h3>
        <Button variant="outline" size="sm" onClick={handleAdd}><Plus className="h-3.5 w-3.5 mr-1" /> Tambah FAQ</Button>
      </div>
      <FilterBar state={faqFilter} />
      {faq.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Belum ada FAQ.</p>
      ) : (
        <div className="space-y-2">
          {faqPager.pageRows.map(item => (
            <div key={item.id} className={`p-3 rounded-lg border bg-card ${!item.isVisible ? "opacity-50" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{item.question}</p>
                  <p className="text-xs text-muted-foreground mt-1">{item.answer}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => onUpdate(faq.map(f => f.id === item.id ? { ...f, isVisible: !f.isVisible } : f))}>
                    {item.isVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleEdit(item)}><Pencil className="h-3 w-3" /></Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => { onUpdate(faq.filter(f => f.id !== item.id)); toast.success("FAQ dihapus"); }}><Trash2 className="h-3 w-3" /></Button>
                </div>
              </div>
            </div>
          ))}
          <Paginator state={faqPager} unit="FAQ" className="border rounded-xl bg-card" />
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editingFaq ? "Edit FAQ" : "Tambah FAQ"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Pertanyaan</Label>
              <Input value={form.question} onChange={e => setForm(f => ({ ...f, question: e.target.value }))} placeholder="Bagaimana cara...?" />
            </div>
            <div className="space-y-2">
              <Label>Jawaban</Label>
              <Textarea value={form.answer} onChange={e => setForm(f => ({ ...f, answer: e.target.value }))} placeholder="Jawaban..." rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Page ───
/** Filterable, paginated list of tutorial sections; passes the section's index in the full list. */
function PagedSections({ sections, render }: { sections: TutorialSectionData[]; render: (section: TutorialSectionData, idx: number) => React.ReactNode }) {
  const filter = useListFilter(sections, {
    search: (x) => `${x.title} ${x.steps.map((st) => st.title).join(" ")}`,
    searchPlaceholder: "Cari seksi / langkah...",
    filters: [{ key: "visible", label: "Tampil", get: (x) => (x.isVisible ? "Ditampilkan" : "Disembunyikan") }],
  });
  const pager = usePagination(filter.filtered);
  return (
    <>
      <FilterBar state={filter} />
      {pager.pageRows.map((x) => <div key={x.id}>{render(x, sections.indexOf(x))}</div>)}
      <Paginator state={pager} unit="seksi" className="border rounded-xl bg-card" />
    </>
  );
}

const ManageTutorial = () => {
  const [activeTab, setActiveTab] = useState<UserType | "faq">("admin");
  const savedData = useTutorialData();
  const [draft, setData] = useState<TutorialData | null>(null);
  const data = draft ?? savedData;
  const [hasChanges, setHasChanges] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  const updateData = (newData: TutorialData) => {
    setData(newData);
    setHasChanges(true);
  };

  const handleSave = () => {
    saveTutorialData(data);
    setData(null);
    setHasChanges(false);
    toast.success("Data tutorial berhasil disimpan — perubahan langsung tampil di halaman /tutorial");
  };

  const handleReset = () => {
    saveTutorialData(null);
    setData(null);
    setHasChanges(false);
    setResetConfirm(false);
    toast.success("Data tutorial direset ke default");
  };

  const addSection = () => {
    if (activeTab === "faq") return;
    const newSection: TutorialSectionData = {
      id: generateId(),
      title: "Seksi Baru",
      steps: [],
      isVisible: true
    };
    updateData({ ...data, [activeTab]: [...data[activeTab], newSection] });
    toast.success("Seksi baru ditambahkan");
  };

  const updateSection = (index: number, section: TutorialSectionData) => {
    if (activeTab === "faq") return;
    const sections = [...data[activeTab]];
    sections[index] = section;
    updateData({ ...data, [activeTab]: sections });
  };

  const deleteSection = (index: number) => {
    if (activeTab === "faq") return;
    const sections = data[activeTab].filter((_, i) => i !== index);
    updateData({ ...data, [activeTab]: sections });
    toast.success("Seksi dihapus");
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    if (activeTab === "faq") return;
    const sections = [...data[activeTab]];
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updateData({ ...data, [activeTab]: sections });
  };

  // Stats
  const totalSteps = data.admin.reduce((s, sec) => s + sec.steps.length, 0)
    + data.guardian.reduce((s, sec) => s + sec.steps.length, 0)
    + data.student.reduce((s, sec) => s + sec.steps.length, 0);
  const totalSections = data.admin.length + data.guardian.length + data.student.length;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-lg font-bold">Kelola Tutorial / Manage Tutorial</h1>
          <p className="text-sm text-muted-foreground">Perubahan akan tampil langsung di halaman /tutorial setelah disimpan</p>
        </div>
        <div className="flex items-center gap-2">
          {hasChanges && <Badge variant="outline" className="text-[10px] text-warning border-warning">Belum disimpan</Badge>}
          <Button variant="outline" size="sm" onClick={() => setResetConfirm(true)}>
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!hasChanges}>
            <Save className="h-3.5 w-3.5 mr-1.5" /> Simpan
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-card border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total Seksi</p>
          <p className="text-xl font-bold text-foreground">{totalSections}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total Langkah</p>
          <p className="text-xl font-bold text-foreground">{totalSteps}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">FAQ</p>
          <p className="text-xl font-bold text-foreground">{data.faq.length}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Sinkronisasi</p>
          <p className="text-sm font-bold text-primary mt-1">↔ /tutorial</p>
        </div>
      </div>

      <div className="max-w-5xl">
        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as UserType | "faq")}>
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              {(Object.keys(userTypeLabels) as UserType[]).map(type => {
                const config = userTypeLabels[type];
                return (
                  <TabsTrigger key={type} value={type} className="gap-1.5 text-xs">
                    <config.icon className="h-3.5 w-3.5" /> {config.label} ({data[type].length})
                  </TabsTrigger>
                );
              })}
              <TabsTrigger value="faq" className="gap-1.5 text-xs">FAQ ({data.faq.length})</TabsTrigger>
            </TabsList>
          </div>

          {(Object.keys(userTypeLabels) as UserType[]).map(type => (
            <TabsContent key={type} value={type} className="space-y-3 mt-0">
              {data[type].length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-sm text-muted-foreground mb-3">Belum ada seksi tutorial untuk {userTypeLabels[type].label}.</p>
                </div>
              ) : (
                <PagedSections sections={data[type]} render={(section, idx) => (
                  <SectionEditor
                    key={section.id}
                    section={section}
                    onUpdate={s => updateSection(idx, s)}
                    onDelete={() => deleteSection(idx)}
                    onMoveUp={() => moveSection(idx, -1)}
                    onMoveDown={() => moveSection(idx, 1)}
                    isFirst={idx === 0}
                    isLast={idx === data[type].length - 1}
                  />
                )} />
              )}
              <Button variant="outline" className="w-full" onClick={addSection}>
                <Plus className="h-4 w-4 mr-1.5" /> Tambah Seksi Baru
              </Button>
            </TabsContent>
          ))}

          <TabsContent value="faq" className="mt-0">
            <FaqManager faq={data.faq} onUpdate={faq => updateData({ ...data, faq })} />
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={resetConfirm} onOpenChange={setResetConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset semua data tutorial?</AlertDialogTitle>
            <AlertDialogDescription>Semua perubahan akan dihapus dan dikembalikan ke data default. Aksi ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleReset}>Reset</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
};

export default ManageTutorial;
