import { toast as sonnerToast } from "sonner";
import { uploadImage } from "@/lib/uploads";
import { LoadStateMessage } from "@/components/data/DataHealth";
import { useDataHealth } from "@/lib/store";
import { useState, useMemo, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  Search, Plus, MoreHorizontal, Pencil, Trash2,
  Filter, Upload, ImageIcon, X, Download, Send, FileSpreadsheet, Eye, CheckCircle2,
  CheckSquare, Square, ListFilter,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ProgramPicker } from "@/components/forms/ProgramPicker";
import { iconRegistry, iconKeys, getIconComponent } from "@/lib/iconMap";
import { ALL_BRANCHES, useBranch } from "@/contexts/BranchContext";
import { type AuditModule, diffRecords, useAudit } from "@/lib/audit";
import { DEFAULT_PAGE_SIZE, usePagination } from "@/hooks/use-list-controls";
import { Paginator } from "@/components/data/ListControls";
import { today } from "@/lib/dates";

// Rows are heterogeneous mock records; keeping the cell value loosely typed lets
// each page render its own columns without casting at every call site.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CellValue = any;
export type Row = Record<string, CellValue>;

export interface CrudColumn<T> {
  key: keyof T & string;
  label: string;
  className?: string;
  render?: (value: CellValue, item: T) => React.ReactNode;
}

export interface CrudFormField {
  key: string;
  label: string;
  /** "multi": pick any number of options (stored as string[]; empty = applies to all). */
  type: "text" | "email" | "password" | "number" | "select" | "date" | "textarea" | "image" | "icon_select" | "multi";
  options?: { value: string; label: string }[];
  /** Select options that depend on other fields of the form (e.g. rooms of the chosen branch). */
  getOptions?: (form: Record<string, unknown>) => { value: string; label: string }[];
  /** Label for the "all" choice of a multi field. */
  allLabel?: string;
  /** Short help shown under the field. */
  hint?: string;
  placeholder?: string;
  /** For image fields: map a stored reference (e.g. "asset:key") to a displayable URL. */
  resolveImage?: (value: string) => string;
}

export interface CrudFilter {
  key: string;
  label: string;
  /** Fixed options. When omitted, options are derived from the unique values in the (branch-scoped) data. */
  options?: { value: string; label: string }[];
  /** Custom match for fields that are not plain strings (e.g. a list of programs). */
  match?: (item: Record<string, unknown>, value: string) => boolean;
}

// Excel column mapping for import
export interface ExcelColumnMap {
  excelHeader: string[]; // possible header names in Excel (e.g. ["Nama", "Name", "nama"])
  dataKey: string; // key in data object
}

export interface ExcelConfig<T> {
  enabled: true;
  columnMap: ExcelColumnMap[];
  exportColumns: { header: string; key: keyof T & string }[];
  templateData?: Record<string, string>[];
  fileName?: string;
}

// ─── Image Upload Field Component ───
export function ImageUploadField({
  value,
  onChange,
  label,
  resolveImage = (v: string) => v,
}: {
  value: string;
  onChange: (url: string) => void;
  label: string;
  resolveImage?: (value: string) => string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);

  // The image is stored on the server; the record keeps only its link (/api/files/…).
  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      sonnerToast.error("File ini bukan gambar.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      sonnerToast.error("Gambar terlalu besar (maks. 15 MB sebelum diperkecil).");
      return;
    }
    setUploading(true);
    uploadImage(file)
      .then(onChange)
      .catch((e: unknown) => sonnerToast.error("Gambar gagal diunggah", { description: e instanceof Error ? e.message : "Coba lagi." }))
      .finally(() => setUploading(false));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-2" aria-busy={uploading}>
      {uploading ? (
        <div role="status" className="flex h-40 items-center justify-center gap-2 rounded-lg border bg-muted/20 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Mengunggah gambar…
        </div>
      ) : value ? (
        <div className="relative group">
          <img
            src={resolveImage(value)}
            alt={label}
            className="w-full h-40 object-cover rounded-lg border"
          />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              className="h-8 text-xs"
            >
              <Upload className="h-3 w-3 mr-1" /> Ganti
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => onChange("")}
              className="h-8 text-xs"
            >
              <X className="h-3 w-3 mr-1" /> Hapus
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex flex-col items-center justify-center gap-2 h-40 rounded-lg border-2 border-dashed cursor-pointer transition-colors",
            dragActive
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/30 hover:border-primary/50 bg-muted/20"
          )}
        >
          <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
          <div className="text-center">
            <p className="text-xs font-medium text-muted-foreground">
              Klik atau seret gambar ke sini
            </p>
            <p className="text-[10px] text-muted-foreground/60 mt-0.5">
              PNG, JPG, WebP · diperkecil otomatis
            </p>
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}

export interface DetailField<T> {
  key: keyof T & string;
  label: string;
  render?: (value: CellValue, item: T) => React.ReactNode;
  type?: "text" | "image" | "badge" | "long-text";
  fullWidth?: boolean;
  /** For image fields: map a stored reference (e.g. "asset:key") to a displayable URL. */
  resolveImage?: (value: string) => string;
}

interface CrudPageProps<T extends Row> {
  title: string;
  subtitle: string;
  columns: CrudColumn<T>[];
  initialData: T[];
  formFields: CrudFormField[];
  searchPlaceholder: string;
  searchKeys: (keyof T & string)[];
  idKey: keyof T & string;
  addLabel: string;
  pageSize?: number;
  filters?: CrudFilter[];
  excelConfig?: ExcelConfig<T>;
  orderKey?: keyof T & string;
  detailFields?: DetailField<T>[];
  readOnly?: boolean;
  /**
   * Field holding the row's branch key. When set, rows are limited to the active
   * branch scope, new/imported rows are stamped with that branch, and the branch
   * form field is locked for branch-bound users.
   */
  branchKey?: keyof T & string;
  /** When set, create/update/delete/import actions are written to the audit log. */
  auditModule?: AuditModule;
  /** Called after every mutation with the full (unscoped) dataset — use to persist to a store. */
  onDataChange?: (rows: T[]) => void;
  /** Optional element rendered between the header and the toolbar (e.g. summary cards). */
  headerExtra?: React.ReactNode;
  /** Extra toolbar buttons rendered before the "add" button. */
  toolbarExtra?: React.ReactNode;
  /** Date field (YYYY-MM-DD…) to filter with a from/to range in the filter bar. */
  dateKey?: keyof T & string;
  dateLabel?: string;
  /** Derive computed fields (e.g. bill total) from the form before saving. */
  normalize?: (row: T) => T;
  /** Filters set from outside (e.g. clicking a group card above the table). A new object replaces the filter bar. */
  presetFilters?: Record<string, string>;
  /** Called when the filter bar changes, so outside controls can show what is selected. */
  onFiltersChange?: (filters: Record<string, string>) => void;
  /** Related data and links shown under the fields in the detail window (e.g. a guardian's children). */
  detailExtra?: (item: T) => React.ReactNode;
  /** Heading of the detail window. Defaults to "Detail Data". */
  detailTitle?: (item: T) => string;
}

export function CrudPage<T extends Row>({
  title, subtitle, columns, initialData, formFields, searchPlaceholder,
  searchKeys, idKey, addLabel, pageSize = DEFAULT_PAGE_SIZE, filters = [], excelConfig, orderKey, detailFields, readOnly = false,
  branchKey, auditModule, onDataChange, headerExtra, toolbarExtra, normalize = (r: T) => r, dateKey, dateLabel = "Tanggal", presetFilters, onFiltersChange, detailExtra, detailTitle,
}: CrudPageProps<T>) {
  const { toast } = useToast();
  const { branch, inScope } = useBranch();
  const audit = useAudit();
  const branchLocked = !!branchKey && branch !== ALL_BRANCHES;
  const [data, setDataRaw] = useState<T[]>(initialData);
  const health = useDataHealth();
  // Follow the source list when it changes from outside (e.g. data arriving from the server).
  const lastInitial = useRef(initialData);
  useEffect(() => {
    if (lastInitial.current === initialData) return;
    lastInitial.current = initialData;
    setDataRaw((prev) => (JSON.stringify(prev) === JSON.stringify(initialData) ? prev : initialData));
  }, [initialData]);
  const onDataChangeRef = useRef(onDataChange);
  onDataChangeRef.current = onDataChange;
  const setData = (updater: (prev: T[]) => T[]) => {
    setDataRaw((prev) => {
      const next = updater(prev);
      queueMicrotask(() => onDataChangeRef.current?.(next));
      return next;
    });
  };
  const scopedData = useMemo(
    () => (branchKey ? data.filter((r) => inScope(String(r[branchKey] ?? ""))) : data),
    [data, branchKey, inScope],
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const visibleFilters = useMemo(
    () => (branchLocked ? filters.filter((f) => f.key !== branchKey) : filters).map((f) => ({
      ...f,
      options: f.options ?? [...new Set(scopedData.map((r) => String(r[f.key] ?? "")).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "id", { numeric: true }))
        .map((v) => ({ value: v, label: v })),
    })),
    [filters, branchLocked, branchKey, scopedData],
  );
  const hasDetail = !!detailFields?.length;
  const describe = (item: Row) => String(item.name ?? item.student ?? item.title ?? item[idKey] ?? "");
  const [detailItem, setDetailItem] = useState<T | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  useEffect(() => {
    if (presetFilters) setActiveFilters(presetFilters);
  }, [presetFilters]);
  useEffect(() => {
    onFiltersChange?.(activeFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report changes of the filters only
  }, [activeFilters]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editItem, setEditItem] = useState<T | null>(null);
  const [deleteItem, setDeleteItem] = useState<T | null>(null);
  const [formData, setFormData] = useState<Row>({});

  // Excel states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importData, setImportData] = useState<T[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmImportOpen, setConfirmImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [sendOpen, setSendOpen] = useState(false);
  const [sendMethod, setSendMethod] = useState<"whatsapp" | "email">("whatsapp");
  const [sendTarget, setSendTarget] = useState("");
  const [sendSelectedIds, setSendSelectedIds] = useState<Set<string>>(new Set());
  const [sendFilters, setSendFilters] = useState<Record<string, string>>({});
  const [sendSearch, setSendSearch] = useState("");

  const filtered = useMemo(() => {
    let result = scopedData;
    for (const [key, value] of Object.entries(activeFilters)) {
      if (value && value !== "all") {
        const match = filters.find((f) => f.key === key)?.match;
        result = result.filter((item) => (match ? match(item, value) : String(item[key]) === value));
      }
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((item) =>
        searchKeys.some((key) => String(item[key]).toLowerCase().includes(q))
      );
    }
    if (dateKey && (dateFrom || dateTo)) {
      result = result.filter((item) => {
        const d = String(item[dateKey] ?? "").slice(0, 10);
        return !!d && (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
      });
    }
    // Auto-sort by orderKey when present
    if (orderKey) {
      result = [...result].sort((a, b) => Number(a[orderKey]) - Number(b[orderKey]));
    }
    return result;
  }, [scopedData, search, searchKeys, activeFilters, filters, orderKey, dateKey, dateFrom, dateTo]);

  const pager = usePagination(filtered, pageSize);
  const paginated = pager.pageRows;
  const setPage = pager.setPage;

  const openAdd = () => {
    setEditItem(null);
    const defaults: Row = {};
    formFields.forEach((f) => { defaults[f.key] = f.type === "multi" ? [] : ""; });
    if (branchLocked && branchKey) defaults[branchKey] = branch;
    // Auto-fill next order number
    if (orderKey) {
      const maxOrder = data.reduce((max, item) => Math.max(max, Number(item[orderKey]) || 0), 0);
      defaults[orderKey] = maxOrder + 1;
    }
    setFormData(defaults);
    setDialogOpen(true);
  };

  // Links from other pages: ?q=<text> searches, ?detail=<id> opens that row's details, ?baru=1 opens the add form.
  const [params, setParams] = useSearchParams();
  const linkHandled = useRef(false);
  useEffect(() => {
    if (linkHandled.current) return;
    const q = params.get("q");
    const detailId = params.get("detail");
    const add = params.get("baru");
    if (!q && !detailId && !add) return;
    if (detailId) {
      const hit = data.find((r) => String(r[idKey]) === detailId);
      if (!hit) return; // wait for the data to arrive
      if (detailFields?.length) {
        setDetailItem(hit);
        setDetailOpen(true);
      } else setSearch(detailId);
    }
    if (q) setSearch(q);
    if (add && !readOnly) openAdd();
    linkHandled.current = true;
    const next = new URLSearchParams(params);
    ["q", "detail", "baru"].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs until the linked row is available, then once
  }, [data, params]);

  const openEdit = (item: T) => {
    setEditItem(item);
    setFormData({ ...item });
    setDialogOpen(true);
  };

  const openDelete = (item: T) => {
    setDeleteItem(item);
    setDeleteOpen(true);
  };

  // Helper: enforce unique order by shifting other items
  const enforceUniqueOrder = (items: T[], currentId: string | null, newOrder: number): T[] => {
    if (!orderKey) return items;
    const conflict = items.find(
      (item) => Number(item[orderKey]) === newOrder && item[idKey] !== currentId
    );
    if (!conflict) return items;

    // Shift conflicting items down by 1
    const shifted = items.map((item) => {
      if (item[idKey] === currentId) return item;
      const itemOrder = Number(item[orderKey]);
      if (itemOrder >= newOrder) {
        return { ...item, [orderKey]: itemOrder + 1 } as T;
      }
      return item;
    });

    toast({
      title: "Urutan disesuaikan / Order adjusted",
      description: `Item lain digeser otomatis karena urutan ${newOrder} sudah digunakan.`,
      duration: 3000,
    });

    return shifted;
  };

  const handleSave = () => {
    if (editItem) {
      const newOrder = orderKey ? Number(formData[orderKey]) : 0;
      setData((prev) => {
        const updated = orderKey ? enforceUniqueOrder(prev, editItem[idKey], newOrder) : prev;
        return updated.map((item) =>
          item[idKey] === editItem[idKey] ? normalize({ ...item, ...formData } as T) : item
        );
      });
      if (auditModule) {
        const d = diffRecords(editItem, normalize({ ...editItem, ...formData } as T));
        if (d.changed.length) {
          audit({ module: auditModule, action: "update", recordId: String(editItem[idKey]), summary: `${describe(editItem)}: ${d.changed.join(", ")} diubah`, before: d.before, after: d.after });
        }
      }
      toast({ title: "Data berhasil diperbarui / Data updated", duration: 2500 });
    } else {
      const newItem = normalize({ ...formData, ...(branchLocked && branchKey ? { [branchKey]: branch } : {}), [idKey]: `NEW-${Date.now()}` } as T);
      if (auditModule) audit({ module: auditModule, action: "create", recordId: String(newItem[idKey]), summary: `${describe(newItem)} ditambahkan`, before: null, after: newItem });
      const newOrder = orderKey ? Number(formData[orderKey]) : 0;
      setData((prev) => {
        const updated = orderKey ? enforceUniqueOrder(prev, null, newOrder) : prev;
        return [newItem, ...updated];
      });
      toast({ title: "Data berhasil ditambahkan / Data added", duration: 2500 });
    }
    setDialogOpen(false);
  };

  const handleDelete = () => {
    if (deleteItem) {
      setData((prev) => prev.filter((item) => item[idKey] !== deleteItem[idKey]));
      if (auditModule) audit({ module: auditModule, action: "delete", recordId: String(deleteItem[idKey]), summary: `${describe(deleteItem)} dihapus`, before: deleteItem, after: null });
      toast({ title: "Data berhasil dihapus / Data deleted", duration: 2500 });
    }
    setDeleteOpen(false);
  };

  // ─── Excel Functions ───
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!excelConfig) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const binaryData = evt.target?.result;
      const workbook = XLSX.read(binaryData, { type: "binary" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);

      const parsed: T[] = json.map((row, i) => {
        const obj: Row = { [idKey]: `IMP-${Date.now()}-${i}` };
        for (const map of excelConfig.columnMap) {
          const foundKey = map.excelHeader.find((h) => row[h] !== undefined);
          const raw = foundKey ? String(row[foundKey]).trim() : "";
          const isNumber = formFields.some((f) => f.key === map.dataKey && f.type === "number");
          obj[map.dataKey] = isNumber && raw !== "" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
        }
        if (branchLocked && branchKey) obj[branchKey] = branch;
        return obj as T;
      });

      setImportData(parsed);
      setPreviewOpen(true);
    };
    reader.readAsBinaryString(file);
    e.target.value = "";
  };

  const confirmImport = () => {
    setData((prev) => [...importData, ...prev]);
    if (auditModule) audit({ module: auditModule, action: "import", recordId: importFileName, summary: `${importData.length} baris diimpor dari ${importFileName}`, before: null, after: { rows: importData.length } });
    toast({ title: `${importData.length} data berhasil diimpor`, duration: 2500 });
    setImportData([]);
    setPreviewOpen(false);
    setConfirmImportOpen(false);
  };

  const downloadExcel = (items: T[]) => {
    if (!excelConfig) return;
    const exportData = items.map((item) => {
      const row: Row = {};
      for (const col of excelConfig.exportColumns) {
        row[col.header] = String(item[col.key] ?? "");
      }
      return row;
    });
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data");
    const fileName = excelConfig.fileName || "data-export";
    XLSX.writeFile(wb, `${fileName}-${today()}.xlsx`);
    toast({ title: "File Excel berhasil diunduh", duration: 2500 });
  };

  const downloadTemplate = () => {
    if (!excelConfig?.templateData) return;
    const ws = XLSX.utils.json_to_sheet(excelConfig.templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, `template-import-${excelConfig.fileName || "data"}.xlsx`);
    toast({ title: "Template Excel berhasil diunduh", duration: 2500 });
  };

  // Filtered data for send dialog
  const sendFiltered = useMemo(() => {
    let result = scopedData;
    for (const [key, value] of Object.entries(sendFilters)) {
      if (value && value !== "all") {
        result = result.filter((item) => String(item[key]) === value);
      }
    }
    if (sendSearch) {
      const q = sendSearch.toLowerCase();
      result = result.filter((item) =>
        searchKeys.some((key) => String(item[key]).toLowerCase().includes(q))
      );
    }
    return result;
  }, [scopedData, sendFilters, sendSearch, searchKeys]);

  const sendFinalItems = useMemo(() => {
    if (sendSelectedIds.size === 0) return sendFiltered;
    return sendFiltered.filter((item) => sendSelectedIds.has(String(item[idKey])));
  }, [sendFiltered, sendSelectedIds, idKey]);

  const toggleSendSelect = (id: string) => {
    setSendSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSendSelectAll = () => {
    if (sendSelectedIds.size === sendFiltered.length) {
      setSendSelectedIds(new Set());
    } else {
      setSendSelectedIds(new Set(sendFiltered.map((item) => String(item[idKey]))));
    }
  };

  const openSendDialog = () => {
    setSendTarget("");
    setSendSearch("");
    setSendFilters({});
    setSendSelectedIds(new Set());
    setSendOpen(true);
  };

  const handleSend = () => {
    const itemsToSend = sendFinalItems;
    if (itemsToSend.length === 0) {
      toast({ title: "Tidak ada data untuk dikirim", variant: "destructive", duration: 2500 });
      return;
    }
    downloadExcel(itemsToSend);

    if (sendMethod === "whatsapp") {
      const message = encodeURIComponent(
        `📋 *Data ${title}*\n\nFile Excel berisi ${itemsToSend.length} data telah disiapkan.\nSilakan cek file yang terunduh.`
      );
      const url = sendTarget
        ? `https://wa.me/${sendTarget.replace(/[^0-9]/g, "")}?text=${message}`
        : `https://wa.me/?text=${message}`;
      window.open(url, "_blank");
    } else {
      const subject = encodeURIComponent(`Data ${title}`);
      const body = encodeURIComponent(
        `Assalamu'alaikum,\n\nTerlampir file Excel berisi data ${title.toLowerCase()}.\nTotal: ${itemsToSend.length} data.\n\nJazakumullah khairan.`
      );
      window.open(`mailto:${sendTarget}?subject=${subject}&body=${body}`, "_self");
    }

    setSendOpen(false);
    toast({ title: `${itemsToSend.length} data berhasil dikirim via ${sendMethod === "whatsapp" ? "WhatsApp" : "Email"}`, duration: 2500 });
  };

  const renderFormField = (field: CrudFormField) => {
    const value = formData[field.key] ?? "";
    if (branchLocked && field.key === branchKey) {
      return <Input value={branch} disabled aria-readonly title="Terkunci ke cabang aktif / Locked to active branch" />;
    }
    switch (field.type) {
      case "image":
        return (
          <ImageUploadField
            value={value}
            onChange={(url) => setFormData((p) => ({ ...p, [field.key]: url }))}
            label={field.label}
            resolveImage={field.resolveImage}
          />
        );
      case "icon_select": {
        const SelectedIcon = getIconComponent(value);
        return (
          <div className="space-y-2">
            {value && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 w-fit">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <SelectedIcon className="h-5 w-5" />
                </div>
                <span className="text-sm font-medium">{value}</span>
              </div>
            )}
            <div className="grid grid-cols-6 gap-1.5 max-h-40 overflow-y-auto p-1">
              {iconKeys.map((key) => {
                const Ic = iconRegistry[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormData((p) => ({ ...p, [field.key]: key }))}
                    className={cn(
                      "flex flex-col items-center gap-0.5 p-2 rounded-lg border transition-all text-[10px]",
                      value === key
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-transparent hover:border-muted-foreground/20 hover:bg-muted/50 text-muted-foreground"
                    )}
                    title={key}
                  >
                    <Ic className="h-4 w-4" />
                    <span className="truncate w-full text-center">{key.replace(/([A-Z])/g, ' $1').trim().split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
      case "multi":
        return (
          <ProgramPicker
            label={field.label}
            allLabel={field.allLabel}
            value={Array.isArray(value) ? value.map(String) : []}
            onChange={(next) => setFormData((p) => ({ ...p, [field.key]: next }))}
            options={field.options ?? []}
          />
        );
      case "select":
        return (
          <Select value={String(value)} onValueChange={(v) => setFormData((p) => ({ ...p, [field.key]: v }))}>
            <SelectTrigger><SelectValue placeholder={field.placeholder || "Pilih..."} /></SelectTrigger>
            <SelectContent>
              {(field.getOptions?.(formData) ?? field.options)?.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "textarea":
        return (
          <Textarea
            value={value}
            onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
            placeholder={field.placeholder}
          />
        );
      case "number":
        return (
          <Input
            type="number"
            inputMode="decimal"
            value={value}
            // Stored as a number (empty stays empty), so totals and sorting never see "10" vs 10.
            onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value === "" ? "" : Number(e.target.value) }))}
            placeholder={field.placeholder}
          />
        );
      case "password":
      case "email":
        return (
          <Input
            type={field.type}
            autoComplete={field.type === "password" ? "new-password" : "off"}
            value={value}
            onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
            placeholder={field.placeholder}
          />
        );
      case "date":
        return (
          <Input
            type="date"
            value={value}
            onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
          />
        );
      default:
        return (
          <Input
            type="text"
            value={value}
            onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
            placeholder={field.placeholder}
          />
        );
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-6">
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>

      {headerExtra && <div className="mb-4">{headerExtra}</div>}

      <div className="flex flex-col gap-3 mb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border bg-card pl-9 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {excelConfig && (
              <>
                {excelConfig.templateData && (
                  <Button size="sm" variant="outline" onClick={downloadTemplate}>
                    <FileSpreadsheet className="h-4 w-4 mr-1" /> Template
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" /> Import
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadExcel(filtered)}>
                  <Download className="h-4 w-4 mr-1" /> Download
                </Button>
                <Button size="sm" variant="outline" onClick={openSendDialog}>
                  <Send className="h-4 w-4 mr-1" /> Kirim
                </Button>
              </>
            )}
            {toolbarExtra}
            {!readOnly && (
              <Button size="sm" onClick={openAdd}>
                <Plus className="h-4 w-4 mr-1" />
                {addLabel}
              </Button>
            )}
          </div>
        </div>
        {(visibleFilters.length > 0 || dateKey) && (
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            {visibleFilters.map((filter) => (
              <Select
                key={filter.key}
                value={activeFilters[filter.key] || "all"}
                onValueChange={(v) => {
                  setActiveFilters((prev) => ({ ...prev, [filter.key]: v }));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs">
                  <SelectValue placeholder={filter.label} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua {filter.label}</SelectItem>
                  {filter.options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ))}
            {dateKey && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">{dateLabel}</span>
                <Input type="date" className="h-8 w-[140px] text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label={`${dateLabel} dari`} />
                <span className="text-xs text-muted-foreground">–</span>
                <Input type="date" className="h-8 w-[140px] text-xs" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} aria-label={`${dateLabel} sampai`} />
              </div>
            )}
            {(Object.values(activeFilters).some((v) => v && v !== "all") || dateFrom || dateTo) && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-muted-foreground"
                onClick={() => { setActiveFilters({}); setDateFrom(""); setDateTo(""); setPage(1); }}
              >
                Reset Filter
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Hidden file input for Excel import */}
      {excelConfig && (
        <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileUpload} />
      )}

      <div className="bg-card border rounded-xl shadow-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((col) => (
                <TableHead key={col.key} className={cn("text-xs", col.className)}>
                  {col.label}
                </TableHead>
              ))}
              {(!readOnly || hasDetail) && <TableHead className="text-xs w-20"><span className="sr-only">Aksi</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + 1} className="text-center text-sm text-muted-foreground py-8">
                  {data.length === 0 ? <LoadStateMessage compact /> : null}
                  {(data.length > 0 || !health.loading.length && !health.failed.length) && "Tidak ada data / No data found"}
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((item) => (
                <TableRow key={String(item[idKey])}>
                  {columns.map((col) => (
                    <TableCell key={col.key} className={cn("text-sm", col.className)}>
                      {col.render ? col.render(item[col.key], item) : item[col.key] === undefined || item[col.key] === null || item[col.key] === "" ? <span className="text-muted-foreground" aria-label="kosong">-</span> : String(item[col.key])}
                    </TableCell>
                  ))}
                  {(!readOnly || hasDetail) && (
                    <TableCell className="whitespace-nowrap text-right">
                      {hasDetail && (
                        <button
                          type="button"
                          onClick={() => { setDetailItem(item); setDetailOpen(true); }}
                          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-primary/10"
                          aria-label={`Lihat detail ${describe(item)}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" /> <span className="hidden xl:inline">Detail</span>
                        </button>
                      )}
                      {!readOnly && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" className="p-1 rounded hover:bg-muted" aria-label="Aksi baris">
                            <MoreHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(item)}>
                            <Pencil className="h-4 w-4 mr-2" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openDelete(item)} className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" /> Hapus / Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Paginator state={pager} />
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Data" : "Tambah Data / Add Data"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {formFields.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label>{field.label}</Label>
                {renderFormField(field)}
                {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal / Cancel</Button>
            <Button onClick={handleSave}>Simpan / Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Data / Delete Data</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan. / Are you sure? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal / Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Hapus / Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── Import Preview Dialog ─── */}
      {excelConfig && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" /> Preview Import: {importFileName}
              </DialogTitle>
              <DialogDescription>
                {importData.length} data terdeteksi. Periksa sebelum mengkonfirmasi.
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((col) => (
                      <TableHead key={col.key} className="text-xs">{col.label}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importData.map((row, idx) => (
                    <TableRow key={idx}>
                      {columns.map((col) => (
                        <TableCell key={col.key} className="text-sm">
                          {col.render ? col.render(row[col.key], row) : String(row[col.key] ?? "")}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={() => { setPreviewOpen(false); setImportData([]); }}>
                <X className="h-4 w-4 mr-1" /> Batal
              </Button>
              <Button onClick={() => { setPreviewOpen(false); setConfirmImportOpen(true); }}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Konfirmasi Import
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* ─── Confirm Import Dialog ─── */}
      {excelConfig && (
        <AlertDialog open={confirmImportOpen} onOpenChange={setConfirmImportOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Konfirmasi Import Data</AlertDialogTitle>
              <AlertDialogDescription>
                Anda akan mengimpor <strong>{importData.length} data</strong> baru. Lanjutkan?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={confirmImport}>Ya, Import Sekarang</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* ─── Send Dialog ─── */}
      {excelConfig && (
        <Dialog open={sendOpen} onOpenChange={setSendOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" /> Kirim Data via WhatsApp / Email
              </DialogTitle>
              <DialogDescription>
                Pilih data yang ingin dikirim, atau kirim semua hasil filter.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 flex-1 overflow-hidden flex flex-col">
              {/* Send method tabs */}
              <Tabs value={sendMethod} onValueChange={(v) => setSendMethod(v as "whatsapp" | "email")}>
                <TabsList className="w-full">
                  <TabsTrigger value="whatsapp" className="flex-1">WhatsApp</TabsTrigger>
                  <TabsTrigger value="email" className="flex-1">Email</TabsTrigger>
                </TabsList>
                <TabsContent value="whatsapp" className="mt-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Nomor WhatsApp / Grup (opsional)</Label>
                    <Input
                      placeholder="6281234567890"
                      value={sendTarget}
                      onChange={(e) => setSendTarget(e.target.value)}
                    />
                    <p className="text-[11px] text-muted-foreground">Kosongkan untuk memilih kontak di WhatsApp</p>
                  </div>
                </TabsContent>
                <TabsContent value="email" className="mt-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Alamat Email</Label>
                    <Input
                      type="email"
                      placeholder="admin@pesantren.id"
                      value={sendTarget}
                      onChange={(e) => setSendTarget(e.target.value)}
                    />
                  </div>
                </TabsContent>
              </Tabs>

              {/* Filter bar inside send dialog */}
              <div className="flex flex-wrap items-center gap-2 border rounded-lg p-2 bg-muted/30">
                <ListFilter className="h-4 w-4 text-muted-foreground" />
                <div className="relative flex-1 min-w-[140px]">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  <input
                    type="text"
                    value={sendSearch}
                    onChange={(e) => setSendSearch(e.target.value)}
                    placeholder="Cari..."
                    className="w-full rounded border bg-background pl-7 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
                {visibleFilters.map((filter) => (
                  <Select
                    key={filter.key}
                    value={sendFilters[filter.key] || "all"}
                    onValueChange={(v) => {
                      setSendFilters((prev) => ({ ...prev, [filter.key]: v }));
                      setSendSelectedIds(new Set());
                    }}
                  >
                    <SelectTrigger className="h-7 w-auto min-w-[100px] text-xs">
                      <SelectValue placeholder={filter.label} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua {filter.label}</SelectItem>
                      {filter.options.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ))}
                {(sendSearch || Object.values(sendFilters).some((v) => v && v !== "all")) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[11px] text-muted-foreground"
                    onClick={() => { setSendFilters({}); setSendSearch(""); setSendSelectedIds(new Set()); }}
                  >
                    Reset
                  </Button>
                )}
              </div>

              {/* Summary */}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {sendSelectedIds.size > 0
                    ? `${sendSelectedIds.size} dari ${sendFiltered.length} dipilih`
                    : `${sendFiltered.length} data (semua akan dikirim)`}
                </span>
                <Button variant="ghost" size="sm" className="h-6 text-[11px]" onClick={toggleSendSelectAll}>
                  {sendSelectedIds.size === sendFiltered.length && sendFiltered.length > 0 ? (
                    <><CheckSquare className="h-3 w-3 mr-1" /> Batal Pilih Semua</>
                  ) : (
                    <><Square className="h-3 w-3 mr-1" /> Pilih Semua</>
                  )}
                </Button>
              </div>

              {/* Selectable data table */}
              <div className="flex-1 overflow-auto border rounded-lg max-h-[280px]">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-8 text-xs"></TableHead>
                      {columns.slice(0, 5).map((col) => (
                        <TableHead key={col.key} className="text-xs">{col.label}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sendFiltered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-6">
                          Tidak ada data sesuai filter
                        </TableCell>
                      </TableRow>
                    ) : (
                      sendFiltered.map((item) => {
                        const itemId = String(item[idKey]);
                        const isSelected = sendSelectedIds.has(itemId);
                        return (
                          <TableRow
                            key={itemId}
                            className={cn("cursor-pointer", isSelected && "bg-primary/5")}
                            onClick={() => toggleSendSelect(itemId)}
                          >
                            <TableCell className="w-8 pr-0">
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4 text-primary" />
                              ) : (
                                <Square className="h-4 w-4 text-muted-foreground/40" />
                              )}
                            </TableCell>
                            {columns.slice(0, 5).map((col) => (
                              <TableCell key={col.key} className="text-xs">
                                {col.render ? col.render(item[col.key], item) : String(item[col.key] ?? "")}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            <DialogFooter className="border-t pt-3">
              <Button variant="outline" onClick={() => setSendOpen(false)}>Batal</Button>
              <Button onClick={handleSend} disabled={sendFinalItems.length === 0}>
                <Send className="h-4 w-4 mr-1" /> Kirim {sendFinalItems.length} Data
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Detail Modal */}
      {detailFields && detailItem && (
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-base">{detailTitle ? detailTitle(detailItem) : "Detail Data"}</DialogTitle>
              <DialogDescription className="text-xs">Informasi lengkap dan data terkait.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-2">
              {detailFields.map((field) => {
                const value = detailItem[field.key];
                const isFullWidth = field.fullWidth || field.type === "image" || field.type === "long-text";
                return (
                  <div key={field.key} className={cn("space-y-1", isFullWidth && "sm:col-span-2")}>
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{field.label}</p>
                    {field.render ? (
                      <div>{field.render(value, detailItem)}</div>
                    ) : field.type === "image" ? (
                      value ? (
                        <img src={field.resolveImage ? field.resolveImage(String(value)) : String(value)} alt={field.label} className="w-full max-h-56 object-cover rounded-lg border" />
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )
                    ) : field.type === "badge" ? (
                      <span className="inline-block text-xs font-medium bg-primary/10 text-primary px-2.5 py-1 rounded-full">{String(value || "-")}</span>
                    ) : field.type === "long-text" ? (
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{String(value || "-")}</p>
                    ) : (
                      <p className="text-sm text-foreground font-medium">{String(value || "-")}</p>
                    )}
                  </div>
                );
              })}
            </div>
            {detailExtra && <div className="mt-2 border-t pt-4">{detailExtra(detailItem)}</div>}
            <DialogFooter className="mt-4">
              {!readOnly && (
                <Button variant="outline" size="sm" onClick={() => { setDetailOpen(false); openEdit(detailItem); }}>
                  <Pencil className="h-3.5 w-3.5 mr-1.5" /> Edit
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setDetailOpen(false)}>Tutup</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </motion.div>
  );
}
