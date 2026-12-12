import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, CheckCircle2, Copy, CreditCard, KeyRound, Loader2, MessageCircle, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, ApiError } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { waNumber, withAdmissionDefaults } from "@/lib/admissionSettings";
import { tierOfClass } from "@/lib/educationTiers";
import { admissionSettingsStore, educationTierStore, outboxStore, virtualAccountStore, waLink, type AcceptResult } from "@/data/admissionData";
import { branchStore, classStore, guardianStore, registrationStore, roomStore, type RegistrationItem } from "@/data/schoolData";
import { studentStore } from "@/data/studentStore";
import { programStore } from "@/data/programsData";
import { useBranch } from "@/contexts/BranchContext";

const BANK_NAMES: Record<string, string> = { bca: "BCA", bni: "BNI", bri: "BRI", mandiri: "Mandiri", bsi: "BSI", permata: "Permata" };
const NO_ROOM = "__none";
const digits = (s: string) => s.replace(/\D/g, "");

/**
 * "Terima santri": one confirmation turns an accepted registrant into an enrolled santri. The server creates the
 * santri record and NIS, links or creates the guardian, makes both logins and the virtual account, and queues the
 * WhatsApp message (server/admissions.ts). The second step shows the message so the committee can send it.
 */
export function AcceptStudentDialog({ registration, onClose }: { registration: RegistrationItem | null; onClose: () => void }) {
  const settings = withAdmissionDefaults(useStore(admissionSettingsStore));
  const branches = useStore(branchStore).filter((b) => b.status !== "Nonaktif");
  const classes = useStore(classStore);
  const rooms = useStore(roomStore);
  const students = useStore(studentStore);
  const guardians = useStore(guardianStore);
  const programs = useStore(programStore).filter((p) => p.admission !== "none");
  const tiers = useStore(educationTierStore);
  const { branch: activeBranch } = useBranch();

  const [branch, setBranch] = useState("");
  const [programId, setProgramId] = useState("");
  const [className, setClassName] = useState("");
  const [room, setRoom] = useState(NO_ROOM);
  const [guardianMode, setGuardianMode] = useState<"link" | "new">("link");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AcceptResult | null>(null);
  const [sent, setSent] = useState(false);

  // Fresh form for each registrant.
  useEffect(() => {
    if (!registration) return;
    setResult(null);
    setSent(false);
    setBusy(false);
    setBranch(activeBranch !== "all" ? activeBranch : branches[0]?.key ?? "");
    setProgramId((registration as RegistrationItem & { programId?: string }).programId ?? programs.find((p) => p.title === registration.program)?.id ?? "");
    setClassName("");
    setRoom(NO_ROOM);
    setGuardianMode("link");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when a different registrant is opened
  }, [registration?.id]);

  // Santri store the class by name, so offer each name once (its newest academic year), not every year's copy.
  const branchClasses = [...classes
    .filter((c) => c.branch === branch)
    .reduce((m, c) => (String(c.year ?? "") >= String(m.get(c.name)?.year ?? "") ? m.set(c.name, c) : m), new Map<string, (typeof classes)[number]>())
    .values()]
    .sort((a, b) => a.name.localeCompare(b.name, "id", { numeric: true }));
  const occupancy = useMemo(() => {
    const m = new Map<string, number>();
    students.filter((s) => s.status === "Aktif").forEach((s) => m.set(s.room, (m.get(s.room) ?? 0) + 1));
    return m;
  }, [students]);
  const branchRooms = rooms.filter((r) => r.branch === branch);

  const phone = registration?.guardianPhone ?? "";
  const sibling = registration && guardians.find((g) => (digits(phone) && digits(g.phone ?? "") === digits(phone)) || (registration.guardianEmail && g.email?.toLowerCase() === registration.guardianEmail.toLowerCase()));
  const duplicate = registration && students.find((s) => s.name.toLowerCase() === registration.studentName.toLowerCase() && registration.birthDate && (s as { birthDate?: string }).birthDate === registration.birthDate);
  const prefix = settings.nisPrefix === "custom" && settings.customPrefix ? settings.customPrefix : "tahun masuk";
  const guardianLogin = settings.guardianLogin === "email" && registration?.guardianEmail ? registration.guardianEmail : digits(phone) || "w + NIS";
  const linked = !!sibling && guardianMode === "link";

  const accept = async () => {
    if (!registration) return;
    setBusy(true);
    try {
      const r = await api<AcceptResult>(`/admissions/${encodeURIComponent(registration.id)}/accept`, {
        body: { branch, className, room: room === NO_ROOM ? "" : room, programId: programId || undefined, guardian: sibling ? guardianMode : "link" },
      });
      setResult(r);
      // The server changed these; reload them so every page shows the new santri, accounts and message.
      [registrationStore, studentStore, guardianStore, virtualAccountStore, outboxStore].forEach((s) => s.reset());
      toast.success(`${r.student} diterima · NIS ${r.nis}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menerima santri.");
      if (e instanceof ApiError && e.status === 409) registrationStore.reset();
    } finally {
      setBusy(false);
    }
  };

  const markSent = async () => {
    if (!result) return;
    try {
      await api(`/admissions/outbox/${encodeURIComponent(result.outbox.id)}/sent`, { body: {} });
      setSent(true);
      outboxStore.reset();
      toast.success("Ditandai terkirim. Kata sandi tidak lagi disimpan di server.");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menandai pesan.");
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).then(() => toast.success("Pesan disalin"), () => toast.error("Tidak dapat menyalin"));
  };

  return (
    <Dialog open={!!registration} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        {registration && !result && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><UserPlus className="h-5 w-5 text-primary" aria-hidden="true" /> Terima santri</DialogTitle>
              <DialogDescription>
                {registration.studentName} · {registration.program} · {registration.wave}. Tentukan penempatan, lalu sistem membuat semua akun sekaligus.
              </DialogDescription>
            </DialogHeader>

            {duplicate && (
              <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Santri dengan nama dan tanggal lahir yang sama sudah terdaftar (NIS {duplicate.nis}). Periksa data sebelum melanjutkan.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="acc-branch">Cabang</Label>
                <Select value={branch} onValueChange={(v) => { setBranch(v); setClassName(""); setRoom(NO_ROOM); }}>
                  <SelectTrigger id="acc-branch"><SelectValue placeholder="Pilih cabang" /></SelectTrigger>
                  <SelectContent>{branches.map((b) => <SelectItem key={b.key} value={b.key}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-program">Program</Label>
                <Select value={programId} onValueChange={setProgramId}>
                  <SelectTrigger id="acc-program"><SelectValue placeholder="Pilih program" /></SelectTrigger>
                  <SelectContent>{programs.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-class">Kelas</Label>
                <Select value={className} onValueChange={setClassName} disabled={!branch}>
                  <SelectTrigger id="acc-class"><SelectValue placeholder={branchClasses.length ? "Pilih kelas" : "Belum ada kelas di cabang ini"} /></SelectTrigger>
                  <SelectContent>
                    {branchClasses.map((c) => (
                      <SelectItem key={c.id} value={c.name}>
                        {c.name} <span className="text-muted-foreground">· {tierOfClass(tiers, c.name)?.name ?? "jenjang belum diatur"} · {c.year}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-room">Kamar asrama</Label>
                <Select value={room} onValueChange={setRoom} disabled={!branch}>
                  <SelectTrigger id="acc-room"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_ROOM}>Belum ditentukan</SelectItem>
                    {branchRooms.map((r) => {
                      const used = occupancy.get(r.name) ?? 0;
                      const full = used >= r.capacity;
                      return (
                        <SelectItem key={r.id} value={r.name} disabled={full}>
                          {r.name} <span className="text-muted-foreground">· {used}/{r.capacity}{full ? " penuh" : ""}</span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {sibling && (
              <fieldset className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
                <legend className="px-1 text-sm font-medium">Data wali dengan kontak yang sama sudah ada</legend>
                <p className="text-xs text-muted-foreground">
                  Pendaftar menulis wali <strong className="text-foreground">{registration.guardianName || "-"}</strong> ({phone || registration.guardianEmail}). Kontak ini sudah dipakai wali <strong className="text-foreground">{sibling.name}</strong> (anak: {sibling.children || "-"}).
                </p>
                <RadioGroup value={guardianMode} onValueChange={(v) => setGuardianMode(v as "link" | "new")} className="mt-2.5 gap-2">
                  <Label htmlFor="acc-g-link" className="flex cursor-pointer items-start gap-2.5 rounded-md border bg-background p-2.5 font-normal has-[:checked]:border-primary">
                    <RadioGroupItem id="acc-g-link" value="link" className="mt-0.5" />
                    <span><span className="font-medium">Saudara kandung, tautkan ke {sibling.name}</span><span className="block text-xs text-muted-foreground">Satu data wali untuk semua anak, tanpa duplikat.</span></span>
                  </Label>
                  <Label htmlFor="acc-g-new" className="flex cursor-pointer items-start gap-2.5 rounded-md border bg-background p-2.5 font-normal has-[:checked]:border-primary">
                    <RadioGroupItem id="acc-g-new" value="new" className="mt-0.5" />
                    <span><span className="font-medium">Orang berbeda, buat data wali baru</span><span className="block text-xs text-muted-foreground">Mis. nomor keluarga dipakai bersama.</span></span>
                  </Label>
                </RadioGroup>
              </fieldset>
            )}
            <div className="rounded-xl border bg-muted/30 p-4">
              <p className="text-sm font-semibold">Dibuat otomatis saat Anda menekan "Terima"</p>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" /><span>Data santri dengan <strong>NIS baru</strong> ({prefix} + {settings.nisDigits} digit urut). Status pendaftar menjadi "{settings.acceptedStatus}".</span></li>
                <li className="flex gap-2.5"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span><strong>Akun santri</strong> (masuk dengan NIS) dan <strong>akun wali</strong> (masuk dengan <span className="font-mono text-xs">{guardianLogin}</span>, atau <span className="font-mono text-xs">w{"<NIS>"}</span> bila sudah dipakai). Kata sandi sementara wajib diganti saat pertama masuk.</span></li>
                <li className="flex gap-2.5"><Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>{linked ? <>Ditautkan ke data wali <strong>{sibling!.name}</strong> (anak: {sibling!.children || "-"}). Wali mendapat akun portal kedua khusus santri ini.</> : <>Data wali baru: <strong>{registration.guardianName}</strong>.</>}</span></li>
                <li className="flex gap-2.5"><CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span><strong>Virtual Account {BANK_NAMES[settings.vaBank] ?? settings.vaBank}</strong> permanen untuk semua tagihan santri ini.</span></li>
                <li className="flex gap-2.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" /><span>Pesan WhatsApp berisi akun dan VA untuk wali ke <span className="font-mono text-xs">{phone ? `+${waNumber(phone)}` : "nomor kosong"}</span>.</span></li>
              </ul>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
              <Button onClick={accept} disabled={busy || !branch || !className || !!duplicate} className="gap-1.5">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UserPlus className="h-4 w-4" aria-hidden="true" />}
                Terima &amp; buat akun
              </Button>
            </DialogFooter>
          </>
        )}

        {result && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" /> {result.student} diterima</DialogTitle>
              <DialogDescription>Kirim pesan di bawah ke wali. Setelah ditandai terkirim, kata sandi dihapus dari server.</DialogDescription>
            </DialogHeader>
            <dl className="grid gap-x-6 gap-y-3 rounded-xl border p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">NIS · akun santri</dt><dd className="font-mono font-semibold">{result.nis}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Akun wali</dt><dd className="font-mono font-semibold">{result.guardianLogin}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Kelas · kamar</dt><dd className="font-medium">{result.className} · {result.room || "belum ditentukan"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Virtual Account</dt><dd className="font-mono font-semibold">{result.va ? `${result.va.bankName} ${result.va.vaNumber}` : "Belum tersedia"}</dd></div>
              {result.siblingOf && <div className="sm:col-span-2 text-xs text-muted-foreground">Ditautkan ke wali yang sama dengan: {result.siblingOf}</div>}
            </dl>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-sm font-medium">Pesan untuk wali · +{result.outbox.to || "-"}</p>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", sent || result.outbox.status === "Terkirim" ? "bg-success/10 text-success" : "bg-warning/10 text-warning")}>
                  {sent || result.outbox.status === "Terkirim" ? "Terkirim" : "Menunggu dikirim"}
                </span>
              </div>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border bg-muted/40 p-3 font-sans text-sm leading-relaxed">{result.outbox.body}</pre>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
              <Button variant="outline" onClick={() => copy(result.outbox.body)} className="gap-1.5"><Copy className="h-4 w-4" aria-hidden="true" /> Salin pesan</Button>
              {!sent && result.outbox.status !== "Terkirim" && result.outbox.to && (
                <Button asChild variant="outline" className="gap-1.5">
                  <a href={waLink(result.outbox.to, result.outbox.body)} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" aria-hidden="true" /> Buka WhatsApp</a>
                </Button>
              )}
              {!sent && result.outbox.status !== "Terkirim" ? (
                <Button onClick={markSent} className="gap-1.5"><Check className="h-4 w-4" aria-hidden="true" /> Tandai terkirim</Button>
              ) : (
                <Button onClick={onClose}>Selesai</Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

