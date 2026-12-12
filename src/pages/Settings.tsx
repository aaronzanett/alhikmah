import { useListFilter, usePagination } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";
import { useState, useRef, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { paymentStore } from "@/data/schoolData";
import { DEFAULT_SERVICE_FEE, ledgerByMonth, parseRupiah } from "@/lib/finance";
import { usePaymentConfig } from "@/lib/payments/client";
import { newId as makeId, useStore } from "@/lib/store";
import { siteProfileStore, socialStore, systemSettingsStore } from "@/data/settingsData";
import { contactInfoStore } from "@/data/schoolData";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { uploadDataUrl } from "@/lib/uploads";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Phone, Mail, MapPin, Clock, Instagram, Youtube, Facebook, Twitter, Globe, Music2, ShieldCheck, Upload, ImageIcon, Info, AlertTriangle, Power, Palette, Check, TrendingUp, ArrowDownRight, Wallet } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { useAuth } from "@/contexts/AuthContext";
import { useThemeColor, themePresets } from "@/contexts/ThemeColorContext";
import { useLogo } from "@/contexts/LogoContext";
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

// ─── WhatsApp SVG icon component ───
const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

// ─── Types ───
interface ContactInfo {
  id: string;
  type: string;
  label: string;
  value: string;
  isActive: boolean;
}

interface SocialMedia {
  id: string;
  platform: string;
  username: string;
  url: string;
  isActive: boolean;
}

// ─── Social media platforms ───
const socialPlatforms = [
  { value: "Instagram", icon: Instagram },
  { value: "YouTube", icon: Youtube },
  { value: "Facebook", icon: Facebook },
  { value: "Twitter / X", icon: Twitter },
  { value: "TikTok", icon: Music2 },
  { value: "WhatsApp", icon: WhatsAppIcon },
  { value: "Website", icon: Globe },
];

const getSocialIcon = (platform: string) => {
  const found = socialPlatforms.find(p => p.value === platform);
  return found ? found.icon : Globe;
};

// ─── Contact types ───
const contactTypes = [
  { value: "Telepon", label: "Telepon / Phone" },
  { value: "Email", label: "Email" },
  { value: "Jam Operasional", label: "Jam Operasional / Hours" },
];

const getContactIcon = (type: string) => {
  switch (type) {
    case "Telepon": return Phone;
    case "Email": return Mail;
    case "Jam Operasional": return Clock;
    default: return Phone;
  }
};

// ─── Initial data ───




// ─── Logo format options ───
const imageFormats = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPG" },
  { value: "image/webp", label: "WebP" },
];

// ─── Finance (from the Payments ledger) ───
const formatCurrency = (val: number) => `Rp ${val.toLocaleString("id-ID")}`;
const LEDGER_TONE: Record<string, "default" | "secondary" | "destructive"> = { Sukses: "default", Pending: "secondary", Gagal: "destructive" };

/**
 * Money received through the app, read from the Payments ledger (`payments`), which the payment server writes.
 * Payouts from the gateway to the pondok's bank are made in the gateway's own dashboard and are not recorded here.
 */
function FinanceDashboard() {
  const ledger = useStore(paymentStore);
  const { config } = usePaymentConfig();
  const [selectedMonth, setSelectedMonth] = useState("all");

  const months = useMemo(() => ledgerByMonth(ledger), [ledger]);
  const latest = months[0];
  const totalReceived = months.reduce((s, m) => s + m.received, 0);
  const totalFee = months.reduce((s, m) => s + m.fee, 0);
  const totalCount = months.reduce((s, m) => s + m.count, 0);
  const pending = ledger.filter((p) => p.status === "Pending").length;
  const rows = useMemo(
    () =>
      ledger.map((p) => {
        const fee = parseRupiah(p.fee);
        const amount = p.amount ? parseRupiah(p.amount) : parseRupiah(p.base) + fee;
        return { id: p.orderId || p.id, date: p.date, status: p.status, student: p.student, method: p.method, amount, fee };
      }),
    [ledger],
  );

  const txFilterState = useListFilter(rows, {
    search: (tx) => `${tx.id} ${tx.student}`,
    searchPlaceholder: "Cari ID / santri...",
    filters: [
      { key: "status", label: "Status", get: (tx) => tx.status },
      { key: "method", label: "Metode", get: (tx) => tx.method },
    ],
    dateRange: { get: (tx) => tx.date },
  });
  const filtered = txFilterState.filtered;
  const txPager = usePagination(filtered);
  const shownMonths = selectedMonth === "all" ? months : months.filter((m) => m.month === selectedMonth);

  const cards = [
    { title: "Total Diterima / Received", value: formatCurrency(totalReceived), note: `${totalCount} pembayaran sukses`, icon: Wallet },
    { title: latest ? `Diterima ${latest.label}` : "Diterima bulan terakhir", value: formatCurrency(latest?.received ?? 0), note: latest ? `${latest.count} pembayaran` : "Belum ada pembayaran", icon: ArrowDownRight },
    { title: "Biaya Layanan / Service Fee", value: formatCurrency(totalFee), note: "Dibayar wali di atas tagihan", icon: TrendingUp },
    { title: "Menunggu / Pending", value: String(pending), note: "Belum dibayar atau menunggu verifikasi", icon: Clock },
  ];

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.title} className="bg-card border rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-muted-foreground font-medium">{c.title}</p>
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <c.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
            </div>
            <p className="text-xl font-bold text-foreground">{c.value}</p>
            <p className="text-[10px] text-muted-foreground mt-1">{c.note}</p>
          </div>
        ))}
      </div>

      <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Ringkasan Bulanan / Monthly Summary</h3>
            <p className="text-xs text-muted-foreground">Pembayaran sukses per bulan, dari data Pembayaran.</p>
          </div>
          <Select value={selectedMonth} onValueChange={setSelectedMonth}>
            <SelectTrigger className="w-[160px] h-8 text-xs" aria-label="Pilih bulan">
              <SelectValue placeholder="Semua Bulan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Bulan</SelectItem>
              {months.map((m) => (
                <SelectItem key={m.month} value={m.month}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Bulan / Month</TableHead>
                <TableHead className="text-xs text-right">Diterima / Received</TableHead>
                <TableHead className="text-xs text-right">Biaya Layanan</TableHead>
                <TableHead className="text-xs text-right">Untuk Pondok</TableHead>
                <TableHead className="text-xs text-right">Transaksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shownMonths.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center text-xs text-muted-foreground py-8">Belum ada pembayaran sukses.</TableCell></TableRow>
              ) : (
                shownMonths.map((m) => (
                  <TableRow key={m.month}>
                    <TableCell className="text-xs font-medium">{m.label}</TableCell>
                    <TableCell className="text-xs text-right text-primary font-medium">{formatCurrency(m.received)}</TableCell>
                    <TableCell className="text-xs text-right">{formatCurrency(m.fee)}</TableCell>
                    <TableCell className="text-xs text-right font-bold">{formatCurrency(m.received - m.fee)}</TableCell>
                    <TableCell className="text-xs text-right">{m.count.toLocaleString("id-ID")}</TableCell>
                  </TableRow>
                ))
              )}
              {selectedMonth === "all" && months.length > 1 && (
                <TableRow className="bg-muted/30 font-bold">
                  <TableCell className="text-xs">Total</TableCell>
                  <TableCell className="text-xs text-right text-primary">{formatCurrency(totalReceived)}</TableCell>
                  <TableCell className="text-xs text-right">{formatCurrency(totalFee)}</TableCell>
                  <TableCell className="text-xs text-right">{formatCurrency(totalReceived - totalFee)}</TableCell>
                  <TableCell className="text-xs text-right">{totalCount.toLocaleString("id-ID")}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
        <h3 className="text-sm font-semibold">Riwayat Transaksi / Transaction History</h3>
        <FilterBar state={txFilterState} />
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">ID</TableHead>
                <TableHead className="text-xs">Tanggal</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                <TableHead className="text-xs">Santri</TableHead>
                <TableHead className="text-xs">Metode</TableHead>
                <TableHead className="text-xs text-right">Jumlah</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-xs text-muted-foreground py-8">Tidak ada transaksi ditemukan</TableCell></TableRow>
              ) : txPager.pageRows.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell className="text-xs font-mono">{tx.id}</TableCell>
                  <TableCell className="text-xs">{tx.date}</TableCell>
                  <TableCell className="text-xs"><Badge variant={LEDGER_TONE[tx.status] ?? "secondary"} className="text-[10px]">{tx.status}</Badge></TableCell>
                  <TableCell className="text-xs">{tx.student}</TableCell>
                  <TableCell className="text-xs">{tx.method}</TableCell>
                  <TableCell className="text-xs text-right font-medium">{formatCurrency(tx.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Paginator state={txPager} unit="transaksi" className="px-0" />
      </div>

      <div className="bg-card border rounded-xl p-5 shadow-card space-y-3">
        <h3 className="text-sm font-semibold">Gateway & Biaya Layanan / Gateway & Fee</h3>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Payment gateway aktif</dt>
            <dd className="font-medium flex items-center gap-2">
              {config ? config.providerLabel : "Memuat…"}
              {config?.sandbox && <Badge variant="secondary" className="text-[10px]">Sandbox</Badge>}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Biaya layanan per transaksi</dt>
            <dd className="font-medium">
              {formatCurrency(DEFAULT_SERVICE_FEE.flat)} + {DEFAULT_SERVICE_FEE.percent}% (min {formatCurrency(DEFAULT_SERVICE_FEE.min)}, maks {formatCurrency(DEFAULT_SERVICE_FEE.max)})
              {config && !config.payerPaysFee && <span className="text-xs text-muted-foreground"> · ditanggung pondok</span>}
            </dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">
          Gateway dipilih lewat konfigurasi server (variabel lingkungan). Metode pembayaran, rekening dan siapa yang menanggung biaya diatur di{" "}
          <Link to="/payments" className="text-primary underline underline-offset-2">Pembayaran</Link>. Pencairan dana dari gateway ke rekening pondok dilakukan di dashboard gateway dan tidak tercatat di sini.
        </p>
      </div>
    </>
  );
}

// ─── Crop helper ───
function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number) {
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 80 }, aspect, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

function getCroppedImage(image: HTMLImageElement, crop: PixelCrop, format: string): Promise<string> {
  const canvas = document.createElement("canvas");
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  canvas.width = crop.width * scaleX;
  canvas.height = crop.height * scaleY;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(
    image,
    crop.x * scaleX,
    crop.y * scaleY,
    crop.width * scaleX,
    crop.height * scaleY,
    0, 0,
    canvas.width,
    canvas.height
  );
  // Return a data URL (not a blob URL) so the logo can be saved in the database
  return Promise.resolve(canvas.toDataURL(format, 0.85));
}

/**
 * `general` (/settings): institution profile, contacts, socials, branding.
 * `developer` (/developer, Developer role only): platform micro-fee revenue and system switches.
 */
const Settings = ({ section = "general" }: { section?: "general" | "developer" }) => {
  const { isMaintenanceMode, maintenanceMessage, estimatedEnd, setMaintenanceMode, setMaintenanceMessage, setEstimatedEnd } = useMaintenance();
  const { activeTheme, customColor, applyTheme } = useThemeColor();
  const { logoMode, logoUrl, institutionName, tagline, setLogoMode, setLogoUrl, setInstitutionName, setTagline } = useLogo();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const cropImageRef = useRef<HTMLImageElement>(null);

  // Maintenance confirmation dialog
  const [maintenanceConfirmOpen, setMaintenanceConfirmOpen] = useState(false);
  const [maintenancePendingState, setMaintenancePendingState] = useState(false);

  // Theme color local state (applied on save)
  const [pendingTheme, setPendingTheme] = useState(activeTheme);
  const [pendingCustomColor, setPendingCustomColor] = useState(customColor);

  // ─── Institution info state ───
  // Public profile (footer) and internal system options are stored in the database.
  const profile = useStore(siteProfileStore);
  const system = useStore(systemSettingsStore);
  const settings = { ...profile, ...system };

  // ─── Logo crop state ───
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState<string>("");
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [logoFormat, setLogoFormat] = useState("image/png");

  // ─── Contacts state ───
  // Phone, email and hours are the same records as Admin › Kontak (contact_info).
  const contactRows = useStore(contactInfoStore);
  const contacts: ContactInfo[] = contactRows
    .filter((c) => contactTypes.some((t) => t.value === c.type))
    .map((c) => ({ id: c.id, type: c.type, label: c.label, value: c.value, isActive: c.isActive === "Aktif" }));
  const setContacts = (fn: (prev: ContactInfo[]) => ContactInfo[]) => {
    const next = fn(contacts);
    contactInfoStore.set((rows) => {
      const editable = new Set(contacts.map((c) => c.id));
      const kept = rows.filter((r) => !editable.has(r.id));
      const mapped = next.map((c) => {
        const old = rows.find((r) => r.id === c.id);
        const icon = c.type === "Email" ? "Mail" : c.type === "Jam Operasional" ? "Clock" : "Phone";
        return { ...(old ?? { icon }), id: c.id, type: c.type, label: c.label, value: c.value, isActive: c.isActive ? "Aktif" : "Nonaktif" };
      });
      return [...kept, ...mapped];
    });
  };
  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactInfo | null>(null);
  const [contactForm, setContactForm] = useState({ type: "Telepon", label: "", value: "", isActive: true });

  // ─── Social media state ───
  const socials: SocialMedia[] = useStore(socialStore);
  const setSocials = socialStore.set;
  const contactFilter = useListFilter(contacts, {
    search: (c) => `${c.label} ${c.value}`,
    searchPlaceholder: "Cari label / nilai kontak...",
    filters: [
      { key: "type", label: "Tipe", get: (c) => c.type },
      { key: "active", label: "Status", get: (c) => (c.isActive ? "Aktif" : "Nonaktif") },
    ],
  });
  const contactPager = usePagination(contactFilter.filtered);
  const socialFilter = useListFilter(socials, {
    search: (x) => `${x.platform} ${x.username} ${x.url}`,
    searchPlaceholder: "Cari platform / username...",
    filters: [
      { key: "platform", label: "Platform", get: (x) => x.platform },
      { key: "active", label: "Status", get: (x) => (x.isActive ? "Aktif" : "Nonaktif") },
    ],
  });
  const socialPager = usePagination(socialFilter.filtered);
  const [socialDialogOpen, setSocialDialogOpen] = useState(false);
  const [editingSocial, setEditingSocial] = useState<SocialMedia | null>(null);
  const [socialForm, setSocialForm] = useState({ platform: "Instagram", username: "", url: "", isActive: true });

  // The developer section (platform revenue, system switches) is for the Developer role; the server enforces the
  // same permission on every write.
  const { hasPermission } = useAuth();
  const canManageSystem = hasPermission("developer.access");

  const update = (key: string, value: string) => {
    if (key === "description" || key === "address") siteProfileStore.set((p) => ({ ...p, [key]: value }));
    else systemSettingsStore.set((p) => ({ ...p, [key]: value }));
  };

  // ─── Logo handlers ───
  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCropSrc(reader.result as string);
        setCrop(undefined);
        setCompletedCrop(undefined);
        setCropDialogOpen(true);
      };
      reader.readAsDataURL(file);
    }
    // Reset input so same file can be re-selected
    e.target.value = "";
  };

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    setCrop(centerAspectCrop(width, height, 1));
  }, []);

  const handleCropConfirm = async () => {
    if (cropImageRef.current && completedCrop) {
      // Revoke old blob URL to prevent pile-up
      if (logoUrl && logoUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoUrl);
      }
      const croppedUrl = await getCroppedImage(cropImageRef.current, completedCrop, logoFormat);
      try {
        // Stored as a file on the server; the setting keeps only the link.
        setLogoUrl(await uploadDataUrl(croppedUrl));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Logo gagal diunggah. Coba lagi.");
        return;
      }
      setCropDialogOpen(false);
      toast.success("Logo berhasil di-crop dan disimpan / Logo cropped & saved", { duration: 4000 });
    }
  };

  const handleSave = () => {
    toast.success("Pengaturan berhasil disimpan / Settings saved successfully", { duration: 4000 });
  };

  const handleSystemSave = () => {
    applyTheme(pendingTheme, pendingTheme === 'custom' ? pendingCustomColor : undefined);
    toast.success("Pengaturan sistem berhasil disimpan / System settings saved", { duration: 4000 });
  };

  // ─── Contact handlers ───
  const handleAddContact = () => {
    setEditingContact(null);
    setContactForm({ type: "Telepon", label: "", value: "", isActive: true });
    setContactDialogOpen(true);
  };
  const handleEditContact = (c: ContactInfo) => {
    setEditingContact(c);
    setContactForm({ type: c.type, label: c.label, value: c.value, isActive: c.isActive });
    setContactDialogOpen(true);
  };
  const handleSaveContact = () => {
    if (editingContact) {
      setContacts(prev => prev.map(c => c.id === editingContact.id ? { ...c, ...contactForm } : c));
      toast.success("Kontak diperbarui / Contact updated", { duration: 4000 });
    } else {
      const newId = makeId("C");
      setContacts(prev => [...prev, { id: newId, ...contactForm }]);
      toast.success("Kontak ditambahkan / Contact added", { duration: 4000 });
    }
    setContactDialogOpen(false);
  };
  const handleDeleteContact = (id: string) => {
    setContacts(prev => prev.filter(c => c.id !== id));
    toast.success("Kontak dihapus / Contact deleted", { duration: 4000 });
  };

  // ─── Social media handlers ───
  const handleAddSocial = () => {
    setEditingSocial(null);
    setSocialForm({ platform: "Instagram", username: "", url: "", isActive: true });
    setSocialDialogOpen(true);
  };
  const handleEditSocial = (s: SocialMedia) => {
    setEditingSocial(s);
    setSocialForm({ platform: s.platform, username: s.username, url: s.url, isActive: s.isActive });
    setSocialDialogOpen(true);
  };
  const handleSaveSocial = () => {
    if (editingSocial) {
      setSocials(prev => prev.map(s => s.id === editingSocial.id ? { ...s, ...socialForm } : s));
      toast.success("Media sosial diperbarui / Social media updated", { duration: 4000 });
    } else {
      const newId = makeId("S");
      setSocials(prev => [...prev, { id: newId, ...socialForm }]);
      toast.success("Media sosial ditambahkan / Social media added", { duration: 4000 });
    }
    setSocialDialogOpen(false);
  };
  const handleDeleteSocial = (id: string) => {
    setSocials(prev => prev.filter(s => s.id !== id));
    toast.success("Media sosial dihapus / Social media deleted", { duration: 4000 });
  };

  // ─── Derived data for footer preview ───
  const activeContacts = contacts.filter(c => c.isActive);
  const activeSocials = socials.filter(s => s.isActive);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-6">
        {section === "developer" ? (
          <>
            <h1 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" /> Panel Developer</h1>
            <p className="text-sm text-muted-foreground">Pendapatan micro-fee platform, pengaturan keuangan dan sistem. Hanya terlihat oleh peran Developer.</p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold">Pengaturan / Settings</h1>
            <p className="text-sm text-muted-foreground">Profil, kontak, media sosial dan tampilan pesantren</p>
          </>
        )}
      </div>

      <Tabs value={section} className="max-w-5xl">

        {/* ═══════════ GENERAL TAB ═══════════ */}
        <TabsContent value="general" className="space-y-6 mt-4">
          {/* ── Institution Profile with Logo ── */}
          <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
            <h3 className="text-sm font-semibold">Profil Pesantren / Institution Profile</h3>

            {/* Logo Mode Toggle */}
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">Mode Logo / Logo Mode</p>
                  <p className="text-xs text-muted-foreground">
                    {logoMode === "complete"
                      ? "Logo sudah lengkap (gambar berisi nama & tagline)"
                      : "Logo terpisah (gambar + nama & tagline manual)"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs ${logoMode === "manual" ? "text-foreground font-medium" : "text-muted-foreground"}`}>Manual</span>
                  <Switch
                    checked={logoMode === "complete"}
                    onCheckedChange={(checked) => setLogoMode(checked ? "complete" : "manual")}
                  />
                  <span className={`text-xs ${logoMode === "complete" ? "text-foreground font-medium" : "text-muted-foreground"}`}>Lengkap</span>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-md bg-info/10 p-3">
                <Info className="h-4 w-4 text-info shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  {logoMode === "complete"
                    ? "Gunakan mode ini jika logo Anda sudah menyertakan nama dan tagline dalam satu gambar. Nama & tagline tidak akan ditampilkan di navbar."
                    : "Gunakan mode ini jika logo hanya berupa ikon/simbol. Nama pesantren dan tagline akan ditampilkan di samping logo."}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-5">
              {/* Logo upload & preview */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`relative ${logoMode === "complete" ? "h-28 w-48" : "h-28 w-28"} rounded-xl border-2 border-dashed border-muted-foreground/30 bg-muted/30 flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary/50 transition-all`}
                  onClick={() => logoInputRef.current?.click()}
                >
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" className="h-full w-full object-contain p-1" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <ImageIcon className="h-8 w-8" />
                      <span className="text-[10px]">{logoMode === "complete" ? "Logo Lengkap" : "Logo Ikon"}</span>
                    </div>
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoSelect}
                />
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="text-xs h-7" onClick={() => logoInputRef.current?.click()}>
                    <Upload className="h-3 w-3 mr-1" /> Unggah Logo
                  </Button>
                  {logoUrl && (
                    <Button variant="ghost" size="sm" className="text-xs h-7 text-destructive hover:text-destructive" onClick={() => { setLogoUrl(null); toast.success("Logo dihapus / Logo removed", { duration: 4000 }); }}>
                      <Trash2 className="h-3 w-3 mr-1" /> Hapus
                    </Button>
                  )}
                </div>
              </div>

              {/* Profile fields */}
              <div className="flex-1 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nama Pesantren / Institution Name</Label>
                    <Input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} />
                    {logoMode === "complete" && (
                      <p className="text-[10px] text-muted-foreground">Tidak ditampilkan di navbar (sudah ada di logo)</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Tagline</Label>
                    <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
                    {logoMode === "complete" && (
                      <p className="text-[10px] text-muted-foreground">Tidak ditampilkan di navbar (sudah ada di logo)</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Deskripsi / Description</Label>
                  <Textarea value={settings.description} onChange={(e) => update("description", e.target.value)} rows={2} />
                </div>
                <div className="space-y-2">
                  <Label>Alamat / Address</Label>
                  <Textarea value={settings.address} onChange={(e) => update("address", e.target.value)} rows={2} />
                </div>
              </div>
            </div>

            {/* Preview */}
            <div className="rounded-lg border bg-muted/20 p-4">
              <p className="text-xs font-medium text-muted-foreground mb-3">Preview Navbar Logo</p>
              <div className="flex items-center gap-3 bg-background rounded-lg border p-3 w-fit">
                {logoUrl ? (
                  logoMode === "complete" ? (
                    <img src={logoUrl} alt="Logo" className="h-9 object-contain" />
                  ) : (
                    <>
                      <img src={logoUrl} alt="Logo" className="h-9 w-9 rounded-lg object-contain" />
                      <div>
                        <span className="text-sm font-bold text-foreground leading-none block">{institutionName}</span>
                        <span className="text-[10px] text-muted-foreground leading-tight block">{tagline}</span>
                      </div>
                    </>
                  )
                ) : (
                  <>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-gold shadow-md">
                      <span className="text-sm font-bold text-accent-foreground">B</span>
                    </div>
                    {logoMode === "manual" && (
                      <div>
                        <span className="text-sm font-bold text-foreground leading-none block">{institutionName}</span>
                        <span className="text-[10px] text-muted-foreground leading-tight block">{tagline}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* ── Contacts ── */}
          <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Kontak / Contacts</h3>
              <Dialog open={contactDialogOpen} onOpenChange={setContactDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={handleAddContact}><Plus className="h-4 w-4 mr-1" /> Tambah / Add</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingContact ? "Edit Kontak" : "Tambah Kontak / Add Contact"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Tipe / Type</Label>
                      <Select value={contactForm.type} onValueChange={(v) => setContactForm(p => ({ ...p, type: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {contactTypes.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Label</Label>
                      <Input value={contactForm.label} onChange={(e) => setContactForm(p => ({ ...p, label: e.target.value }))} placeholder="Nama label kontak" />
                    </div>
                    <div className="space-y-2">
                      <Label>Nilai / Value</Label>
                      <Input value={contactForm.value} onChange={(e) => setContactForm(p => ({ ...p, value: e.target.value }))} placeholder="Informasi kontak" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label>Status</Label>
                      <Select value={contactForm.isActive ? "active" : "inactive"} onValueChange={(v) => setContactForm(p => ({ ...p, isActive: v === "active" }))}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Aktif / Active</SelectItem>
                          <SelectItem value="inactive">Nonaktif / Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end">
                      <Button onClick={handleSaveContact}>Simpan / Save</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <FilterBar state={contactFilter} className="mb-3" />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipe / Type</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Nilai / Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contactPager.pageRows.map((c) => {
                  const Icon = getContactIcon(c.type);
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <Badge variant="secondary" className="text-xs">{c.type}</Badge>
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{c.label}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[250px] truncate">{c.value}</TableCell>
                      <TableCell>
                        <Badge variant={c.isActive ? "default" : "outline"} className="text-xs">{c.isActive ? "Aktif" : "Nonaktif"}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditContact(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteContact(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Paginator state={contactPager} unit="kontak" className="px-0" />
          </div>

          {/* ── Social Media ── */}
          <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">Media Sosial / Social Media</h3>
                <p className="text-xs text-muted-foreground">Akun yang aktif tampil di kolom "Media Sosial" pada footer situs.</p>
              </div>
              <Dialog open={socialDialogOpen} onOpenChange={setSocialDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={handleAddSocial}><Plus className="h-4 w-4 mr-1" /> Tambah / Add</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingSocial ? "Edit Media Sosial" : "Tambah Media Sosial / Add Social Media"}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Platform</Label>
                      <Select value={socialForm.platform} onValueChange={(v) => setSocialForm(p => ({ ...p, platform: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {socialPlatforms.map(p => {
                            const PIcon = p.icon;
                            return (
                              <SelectItem key={p.value} value={p.value}>
                                <span className="flex items-center gap-2"><PIcon className="h-4 w-4" />{p.value}</span>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Username / Nama Akun</Label>
                      <Input value={socialForm.username} onChange={(e) => setSocialForm(p => ({ ...p, username: e.target.value }))} placeholder="@namaakun" />
                    </div>
                    <div className="space-y-2">
                      <Label>URL</Label>
                      <Input value={socialForm.url} onChange={(e) => setSocialForm(p => ({ ...p, url: e.target.value }))} placeholder="https://..." />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label>Status</Label>
                      <Select value={socialForm.isActive ? "active" : "inactive"} onValueChange={(v) => setSocialForm(p => ({ ...p, isActive: v === "active" }))}>
                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Aktif / Active</SelectItem>
                          <SelectItem value="inactive">Nonaktif / Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end">
                      <Button onClick={handleSaveSocial}>Simpan / Save</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <FilterBar state={socialFilter} className="mb-3" />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Platform</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {socialPager.pageRows.map((s) => {
                  const SIcon = getSocialIcon(s.platform);
                  return (
                    <TableRow key={s.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <SIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium">{s.platform}</span>
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{s.username}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">{s.url}</TableCell>
                      <TableCell>
                        <Badge variant={s.isActive ? "default" : "outline"} className="text-xs">{s.isActive ? "Aktif" : "Nonaktif"}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditSocial(s)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteSocial(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Paginator state={socialPager} unit="akun" className="px-0" />
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave}>Simpan Semua / Save All</Button>
          </div>

          {/* ═══════════ FOOTER PREVIEW ═══════════ */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">Preview Footer</h3>
            <div className="border rounded-xl overflow-hidden">
              <footer className="bg-card border-t">
                <div className="px-6 py-8">
                  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Column 1: Brand */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        {logoUrl ? (
                          <img src={logoUrl} alt="Logo" className="h-7 w-7 rounded-md object-contain" />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                            <span className="text-[9px] font-bold text-primary-foreground">B</span>
                          </div>
                        )}
                        <div>
                          <span className="text-xs font-bold text-foreground block leading-none">{institutionName}</span>
                          <span className="text-[9px] text-muted-foreground">{tagline}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{settings.description}</p>
                    </div>

                    {/* Column 2: Menu */}
                    <div>
                      <h4 className="text-xs font-semibold text-foreground mb-3">Menu</h4>
                      <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                        <li>Tentang</li>
                        <li>Program</li>
                        <li>Galeri</li>
                        <li>Berita</li>
                        <li>Pendaftaran</li>
                        <li>Tutorial</li>
                        <li>Kebijakan Privasi</li>
                      </ul>
                    </div>

                    {/* Column 3: Contact */}
                    <div>
                      <h4 className="text-xs font-semibold text-foreground mb-3">Kontak</h4>
                      <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                        {settings.address && (
                          <li className="flex items-start gap-1.5"><MapPin className="h-3 w-3 mt-0.5 shrink-0" /> {settings.address}</li>
                        )}
                        {activeContacts.map(c => {
                          const CIcon = getContactIcon(c.type);
                          return (
                            <li key={c.id} className="flex items-center gap-1.5"><CIcon className="h-3 w-3 shrink-0" /> {c.value}</li>
                          );
                        })}
                      </ul>
                    </div>

                    {/* Column 4: Social Media */}
                    <div>
                      <h4 className="text-xs font-semibold text-foreground mb-3">Media Sosial</h4>
                      {activeSocials.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {activeSocials.map(s => {
                            const SIcon = getSocialIcon(s.platform);
                            return (
                              <div key={s.id} className="flex items-center gap-1.5 text-[11px] text-muted-foreground bg-muted/50 rounded-md px-2 py-1">
                                <SIcon className="h-3.5 w-3.5" />
                                <span>{s.platform}</span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground italic">Belum ada media sosial aktif</p>
                      )}
                    </div>
                  </div>

                  <div className="border-t mt-6 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <p className="text-[10px] text-muted-foreground">© {new Date().getFullYear()} {institutionName}. All rights reserved.</p>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <ShieldCheck className="h-3 w-3" /> Login Administrator
                    </div>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        </TabsContent>


        {/* ═══════════ DEVELOPER TAB ═══════════ */}
        <TabsContent value="developer" className="space-y-6 mt-4">
          {canManageSystem && (
            <>
              {/* Developer Sub-tabs */}
              <Tabs defaultValue="dev-finance" className="w-full">
                <TabsList className="mb-4">
                  <TabsTrigger value="dev-finance" className="text-xs">Keuangan / Finance</TabsTrigger>
                  <TabsTrigger value="dev-system" className="text-xs">Sistem / System</TabsTrigger>
                </TabsList>

                <TabsContent value="dev-finance" className="space-y-6 mt-0">
                  <FinanceDashboard />
                </TabsContent>

                <TabsContent value="dev-system" className="space-y-6 mt-0">
                  {/* Maintenance Mode */}
                  <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isMaintenanceMode ? "bg-destructive/10" : "bg-success/10"}`}>
                          <Power className={`h-5 w-5 ${isMaintenanceMode ? "text-destructive" : "text-success"}`} />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold">Status Website / Website Status</h3>
                          <p className="text-xs text-muted-foreground">
                            {isMaintenanceMode ? "Website sedang dalam mode pemeliharaan (maintenance)" : "Website aktif dan dapat diakses publik"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium ${isMaintenanceMode ? "text-destructive" : "text-success"}`}>
                          {isMaintenanceMode ? "Maintenance" : "Aktif"}
                        </span>
                        <Switch
                          checked={isMaintenanceMode}
                          onCheckedChange={(checked) => {
                            setMaintenancePendingState(checked);
                            setMaintenanceConfirmOpen(true);
                          }}
                        />
                      </div>
                    </div>
                    {isMaintenanceMode && (
                      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                          <span className="text-sm font-medium text-destructive">Mode Pemeliharaan Aktif</span>
                        </div>
                        <div className="space-y-2">
                          <Label>Pesan Maintenance / Maintenance Message</Label>
                          <Textarea
                            value={maintenanceMessage}
                            onChange={(e) => setMaintenanceMessage(e.target.value)}
                            rows={2}
                            placeholder="Pesan yang ditampilkan kepada pengunjung..."
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Estimasi Selesai / Estimated End</Label>
                          <Input
                            value={estimatedEnd}
                            onChange={(e) => setEstimatedEnd(e.target.value)}
                            placeholder="Contoh: 1 April 2026, 18:00 WIB"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* System Settings */}
                  <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
                    <h3 className="text-sm font-semibold">Sistem / System</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Bahasa / Language</Label>
                        <Select value={settings.language} onValueChange={(v) => update("language", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="bilingual">Bilingual (ID/EN)</SelectItem>
                            <SelectItem value="id">Bahasa Indonesia</SelectItem>
                            <SelectItem value="en">English</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Zona Waktu / Timezone</Label>
                        <Select value={settings.timezone} onValueChange={(v) => update("timezone", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Asia/Jakarta">WIB (Asia/Jakarta)</SelectItem>
                            <SelectItem value="Asia/Makassar">WITA (Asia/Makassar)</SelectItem>
                            <SelectItem value="Asia/Jayapura">WIT (Asia/Jayapura)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Theme Color */}
                  <div className="bg-card border rounded-xl p-5 shadow-card space-y-4">
                    <div className="flex items-center gap-2">
                      <Palette className="h-4 w-4 text-primary" />
                      <h3 className="text-sm font-semibold">Warna Tema / Theme Color</h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Pilih warna tema sesuai identitas pesantren. Perubahan berlaku setelah menekan Simpan.
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {themePresets.map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => setPendingTheme(preset.id)}
                          className={`relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 transition-all hover:shadow-md ${
                            pendingTheme === preset.id ? "border-primary shadow-md ring-2 ring-primary/20" : "border-border"
                          }`}
                        >
                          <div
                            className="h-8 w-8 rounded-full border-2 border-background shadow-sm"
                            style={{ backgroundColor: preset.preview }}
                          />
                          {pendingTheme === preset.id && (
                            <div className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                              <Check className="h-3 w-3 text-primary-foreground" />
                            </div>
                          )}
                          <span className="text-[10px] font-medium text-foreground text-center leading-tight">{preset.name}</span>
                        </button>
                      ))}
                      {/* Custom option */}
                      <button
                        onClick={() => setPendingTheme("custom")}
                        className={`relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 transition-all hover:shadow-md ${
                          pendingTheme === "custom" ? "border-primary shadow-md ring-2 ring-primary/20" : "border-border"
                        }`}
                      >
                        <div
                          className="h-8 w-8 rounded-full border-2 border-background shadow-sm overflow-hidden"
                          style={{ background: `conic-gradient(red, yellow, lime, aqua, blue, magenta, red)` }}
                        />
                        {pendingTheme === "custom" && (
                          <div className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                            <Check className="h-3 w-3 text-primary-foreground" />
                          </div>
                        )}
                        <span className="text-[10px] font-medium text-foreground text-center leading-tight">Custom</span>
                      </button>
                    </div>
                    {pendingTheme === "custom" && (
                      <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                        <Label className="text-xs shrink-0">Pilih Warna:</Label>
                        <input
                          type="color"
                          value={pendingCustomColor}
                          onChange={(e) => setPendingCustomColor(e.target.value)}
                          className="h-9 w-14 rounded-md border cursor-pointer"
                        />
                        <span className="text-xs text-muted-foreground font-mono">{pendingCustomColor}</span>
                        <div className="h-6 w-6 rounded-full border" style={{ backgroundColor: pendingCustomColor }} />
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <Button onClick={handleSystemSave}>Simpan / Save</Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
           )}
        </TabsContent>
      </Tabs>

      {/* ═══════════ MAINTENANCE CONFIRMATION ═══════════ */}
      <AlertDialog open={maintenanceConfirmOpen} onOpenChange={setMaintenanceConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {maintenancePendingState ? "Aktifkan Mode Pemeliharaan?" : "Nonaktifkan Mode Pemeliharaan?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {maintenancePendingState
                ? "Website akan tidak dapat diakses oleh publik. Pengunjung akan melihat halaman pemeliharaan. Dashboard admin tetap berfungsi normal."
                : "Website akan kembali aktif dan dapat diakses oleh publik. Pastikan semua pemeliharaan telah selesai."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal / Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={maintenancePendingState ? "bg-destructive hover:bg-destructive/90" : ""}
              onClick={() => {
                setMaintenanceMode(maintenancePendingState);
                toast.success(
                  maintenancePendingState ? "Website dalam mode Maintenance" : "Website kembali Aktif",
                  {
                    description: maintenancePendingState
                      ? "Pengunjung akan melihat halaman pemeliharaan."
                      : "Website dapat diakses kembali oleh publik.",
                    duration: 4000,
                  }
                );
              }}
            >
              {maintenancePendingState ? "Ya, Aktifkan Maintenance" : "Ya, Aktifkan Kembali"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={cropDialogOpen} onOpenChange={setCropDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop Logo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Label>Format Output</Label>
              <Select value={logoFormat} onValueChange={setLogoFormat}>
                <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {imageFormats.map(f => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {cropSrc && (
              <div className="flex justify-center bg-muted/30 rounded-lg p-2 max-h-[400px] overflow-auto">
                <ReactCrop
                  crop={crop}
                  onChange={(c) => setCrop(c)}
                  onComplete={(c) => setCompletedCrop(c)}
                  aspect={1}
                  circularCrop={false}
                >
                  <img
                    ref={cropImageRef}
                    src={cropSrc}
                    alt="Crop preview"
                    onLoad={onImageLoad}
                    className="max-h-[350px] object-contain"
                  />
                </ReactCrop>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCropDialogOpen(false)}>Batal / Cancel</Button>
              <Button onClick={handleCropConfirm} disabled={!completedCrop}>Terapkan / Apply</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default Settings;
