import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/api";

/**
 * Accounts created for someone else (a new santri and their wali, or after a password reset) arrive with a
 * temporary password sent over WhatsApp. Until it is replaced the server refuses every other request, and this
 * screen covers the app.
 */
export function ForcePasswordChange() {
  const { user, changePassword, logout } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!user?.mustChangePassword) return null;

  const tooShort = next.length > 0 && next.length < 8;
  const mismatch = confirm.length > 0 && confirm !== next;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (next.length < 8) return setError("Kata sandi baru minimal 8 karakter.");
    if (next !== confirm) return setError("Konfirmasi kata sandi tidak sama.");
    setBusy(true);
    try {
      await changePassword(current, next);
      toast.success("Kata sandi berhasil diganti");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengganti kata sandi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fpc-title" className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-background/95 p-4 backdrop-blur">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 id="fpc-title" className="mt-4 text-lg font-bold">Buat kata sandi Anda</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Assalamu'alaikum, {user.name}. Akun ini masih memakai kata sandi sementara dari pesan WhatsApp. Ganti dulu dengan kata sandi milik Anda sendiri.
        </p>
        <div className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fpc-current">Kata sandi sementara</Label>
            <Input id="fpc-current" type={show ? "text" : "password"} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fpc-next">Kata sandi baru</Label>
            <div className="relative">
              <Input id="fpc-next" type={show ? "text" : "password"} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={tooShort} aria-describedby="fpc-hint" className="pr-11" required />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground">
                {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
            <p id="fpc-hint" className={tooShort ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>Minimal 8 karakter. Jangan sama dengan kata sandi sementara.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fpc-confirm">Ulangi kata sandi baru</Label>
            <Input id="fpc-confirm" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={mismatch} required />
            {mismatch && <p className="text-xs text-destructive">Belum sama dengan kata sandi baru.</p>}
          </div>
          {error && <p role="alert" className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}
        </div>
        <Button type="submit" className="mt-6 h-11 w-full gap-1.5" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Simpan &amp; lanjutkan
        </Button>
        <Button type="button" variant="ghost" className="mt-2 h-10 w-full gap-1.5 text-muted-foreground" onClick={() => void logout()}>
          <LogOut className="h-4 w-4" aria-hidden="true" /> Keluar
        </Button>
      </form>
    </div>
  );
}
