import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, MessageCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DEFAULT_WA_TEMPLATE, fillTemplate, TEMPLATE_FIELDS, withAdmissionDefaults, type AdmissionSettings } from "@/lib/admissionSettings";
import { admissionSettingsStore, outboxStore, waLink, type OutboxMessage } from "@/data/admissionData";

const BANKS = [
  { value: "bsi", label: "BSI" }, { value: "bca", label: "BCA" }, { value: "bni", label: "BNI" },
  { value: "bri", label: "BRI" }, { value: "mandiri", label: "Mandiri" }, { value: "permata", label: "Permata" },
];

const SAMPLE: Record<string, string> = {
  wali: "H. Rahman Fauzi", santri: "Ahmad Fathir Rahman", pesantren: "Pesantren Al-Hikmah", program: "Tahfidz Al-Qur'an", kelas: "VII-A",
  asrama: "Asrama 1 - K.01", nis: "20260001", sandi_santri: "k7Pq2mXa9r", akun_wali: "081234567890", sandi_wali: "Tz4nWb8cQe",
  portal: "https://alhikmah.sch.id/login", bank: "BSI", va: "9347000020260001",
};

/** Admin › Pendaftar › Pengaturan penerimaan: how acceptance names accounts, numbers NIS, opens VAs and words the message. */
export function AdmissionSettingsDialog({ open, onOpenChange, statuses }: { open: boolean; onOpenChange: (o: boolean) => void; statuses: string[] }) {
  const saved = withAdmissionDefaults(useStore(admissionSettingsStore));
  const [form, setForm] = useState<AdmissionSettings>(saved);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- start from the saved values each time it opens
  useEffect(() => { if (open) setForm(saved); }, [open]);
  const set = <K extends keyof AdmissionSettings>(k: K, v: AdmissionSettings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const prefix = form.nisPrefix === "custom" ? form.customPrefix || "…" : String(new Date().getFullYear());
  const preview = useMemo(() => fillTemplate(form.waTemplate || DEFAULT_WA_TEMPLATE, SAMPLE), [form.waTemplate]);

  const save = () => {
    if (form.nisPrefix === "custom" && !/^\d{1,6}$/.test(form.customPrefix.trim())) return toast.error("Awalan NIS harus 1–6 angka.");
    admissionSettingsStore.set(withAdmissionDefaults({ ...form, customPrefix: form.customPrefix.trim() }));
    toast.success("Pengaturan penerimaan disimpan");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Pengaturan penerimaan santri</DialogTitle>
          <DialogDescription>Berlaku untuk setiap pendaftar yang diterima: NIS, akun santri dan wali, virtual account, dan pesan WhatsApp.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="as-status">Status yang berarti "diterima"</Label>
            <Select value={form.acceptedStatus} onValueChange={(v) => set("acceptedStatus", v)}>
              <SelectTrigger id="as-status"><SelectValue /></SelectTrigger>
              <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Memilih status ini di daftar pendaftar membuka dialog "Terima santri".</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="as-bank">Bank virtual account</Label>
            <Select value={form.vaBank} onValueChange={(v) => set("vaBank", v)}>
              <SelectTrigger id="as-bank"><SelectValue /></SelectTrigger>
              <SelectContent>{BANKS.map((b) => <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Satu VA permanen per santri. Santri yang sudah punya VA tidak berubah.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="as-prefix">Awalan NIS</Label>
            <div className="flex gap-2">
              <Select value={form.nisPrefix} onValueChange={(v) => set("nisPrefix", v as AdmissionSettings["nisPrefix"])}>
                <SelectTrigger id="as-prefix" className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="year">Tahun masuk</SelectItem>
                  <SelectItem value="custom">Kode sendiri</SelectItem>
                </SelectContent>
              </Select>
              {form.nisPrefix === "custom" && <Input aria-label="Kode awalan NIS" inputMode="numeric" value={form.customPrefix} onChange={(e) => set("customPrefix", e.target.value)} placeholder="mis. 26" />}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="as-digits">Digit nomor urut</Label>
            <Select value={String(form.nisDigits)} onValueChange={(v) => set("nisDigits", Number(v))}>
              <SelectTrigger id="as-digits"><SelectValue /></SelectTrigger>
              <SelectContent>{[3, 4, 5, 6].map((n) => <SelectItem key={n} value={String(n)}>{n} digit · contoh {prefix}{"1".padStart(n, "0")}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="as-login">Wali masuk dengan</Label>
            <Select value={form.guardianLogin} onValueChange={(v) => set("guardianLogin", v as AdmissionSettings["guardianLogin"])}>
              <SelectTrigger id="as-login"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="phone">Nomor HP (paling mudah diingat)</SelectItem>
                <SelectItem value="email">Email</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Jika sudah dipakai (mis. kakak santri), dibuat "w" + NIS.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="as-pwlen">Panjang kata sandi sementara</Label>
            <Select value={String(form.passwordLength)} onValueChange={(v) => set("passwordLength", Number(v))}>
              <SelectTrigger id="as-pwlen"><SelectValue /></SelectTrigger>
              <SelectContent>{[8, 10, 12, 16].map((n) => <SelectItem key={n} value={String(n)}>{n} karakter</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="as-portal">Alamat portal di pesan</Label>
            <Input id="as-portal" value={form.portalUrl} onChange={(e) => set("portalUrl", e.target.value)} placeholder="Kosongkan untuk memakai alamat situs ini + /login" />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="as-template">Pesan WhatsApp</Label>
              <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => set("waTemplate", DEFAULT_WA_TEMPLATE)}>Kembalikan bawaan</button>
            </div>
            <Textarea id="as-template" rows={14} value={form.waTemplate} onChange={(e) => set("waTemplate", e.target.value)} className="font-mono text-xs" />
            <div className="flex flex-wrap gap-1.5" aria-label="Isian yang tersedia">
              {TEMPLATE_FIELDS.map((f) => (
                <button key={f.key} type="button" title={f.label} onClick={() => set("waTemplate", `${form.waTemplate}{${f.key}}`)} className="rounded-md border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] hover:bg-muted">
                  {`{${f.key}}`}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Pratinjau (contoh data)</p>
            <pre className="max-h-[22rem] overflow-y-auto whitespace-pre-wrap rounded-xl border bg-muted/40 p-3 font-sans text-xs leading-relaxed">{preview}</pre>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={save}>Simpan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_STYLE: Record<OutboxMessage["status"], string> = {
  Menunggu: "bg-warning/10 text-warning",
  Terkirim: "bg-success/10 text-success",
  Gagal: "bg-destructive/10 text-destructive",
  Diganti: "bg-muted text-muted-foreground",
};

/** Messages waiting for the committee to send by hand (no WhatsApp provider is connected yet). */
export function OutboxDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const messages = useStore(outboxStore);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [resend, setResend] = useState<OutboxMessage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = useMemo(
    () => [...messages].filter((m) => filter === "all" || m.status === "Menunggu" || m.status === "Gagal").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [messages, filter],
  );

  const call = async (id: string, path: string, done: string) => {
    setBusy(id);
    try {
      await api(`/admissions/outbox/${encodeURIComponent(id)}/${path}`, { body: {} });
      outboxStore.reset();
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal memproses pesan.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Kotak keluar WhatsApp</DialogTitle>
            <DialogDescription>
              Akun dan VA santri baru untuk wali. Buka WhatsApp untuk mengirim, lalu tandai terkirim: kata sandinya langsung dihapus dari server.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm" role="tablist" aria-label="Saring pesan">
            {(["open", "all"] as const).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("flex-1 rounded-md px-3 py-1.5 font-medium transition-colors", filter === f ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {f === "open" ? `Perlu dikirim (${messages.filter((m) => m.status === "Menunggu" || m.status === "Gagal").length})` : `Semua (${messages.length})`}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{filter === "open" ? "Semua pesan sudah dikirim." : "Belum ada pesan."}</p>
          ) : (
            <ul className="space-y-3">
              {list.map((m) => (
                <li key={m.id} className="rounded-xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{m.recipient} <span className="font-normal text-muted-foreground">· wali {m.student} (NIS {m.nis})</span></p>
                      <p className="text-xs text-muted-foreground">+{m.to || "-"} · {m.purpose} · {new Date(m.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_STYLE[m.status])}>{m.status}</span>
                  </div>
                  {m.error && <p className="mt-2 text-xs text-destructive">{m.error}</p>}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-medium text-primary">Lihat pesan</summary>
                    <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-3 font-sans text-xs leading-relaxed">{m.body}</pre>
                  </details>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(m.status === "Menunggu" || m.status === "Gagal") && (
                      <>
                        {m.to && (
                          <Button asChild size="sm" variant="outline" className="gap-1.5">
                            <a href={waLink(m.to, m.body)} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Buka WhatsApp</a>
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => navigator.clipboard.writeText(m.body).then(() => toast.success("Pesan disalin"))}>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Salin
                        </Button>
                        <Button size="sm" className="gap-1.5" disabled={busy === m.id} onClick={() => call(m.id, "sent", "Ditandai terkirim")}>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Tandai terkirim
                        </Button>
                      </>
                    )}
                    {m.status !== "Diganti" && (
                      <Button size="sm" variant="ghost" className="gap-1.5" disabled={busy === m.id} onClick={() => setResend(m)}>
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Kata sandi baru &amp; kirim ulang
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!resend} onOpenChange={(o) => !o && setResend(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buat kata sandi baru?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun santri dan wali {resend?.student} mendapat kata sandi sementara baru dan keluar dari semua perangkat. Kata sandi lama tidak berlaku lagi. Pakai ini jika pesan hilang atau terkirim ke nomor yang salah.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (resend) void call(resend.id, "resend", "Pesan baru siap dikirim"); setResend(null); }}>Buat &amp; siapkan pesan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
