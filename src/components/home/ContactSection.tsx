import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { newId } from "@/lib/store";
import { useContactGroups } from "@/hooks/use-contact-info";
import { FieldError, FormField } from "@/components/forms/FormField";
import { emailError, focusFirstError, isValid, requiredError, type FieldErrors } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { ContactInfo, ContactMessage } from "@/data/schoolData";
import { today } from "@/lib/dates";

const empty = { name: "", phone: "", email: "", subject: "", message: "" };
type Field = keyof typeof empty;
const IDS: Record<Field, string> = { name: "contact-name", phone: "contact-phone", email: "contact-email", subject: "contact-subject", message: "contact-message" };

/** What the committee needs to reply: a name, a message, and an email or phone number. */
function validate(f: typeof empty): FieldErrors<Field> {
  const noContact = !f.email.trim() && !f.phone.trim();
  const phoneDigits = f.phone.replace(/\D/g, "");
  return {
    name: requiredError(f.name, "Tuliskan nama Anda.") ?? undefined,
    email: noContact ? "Isi email atau nomor telepon agar kami bisa membalas." : emailError(f.email, { required: false }) ?? undefined,
    phone: f.phone.trim() && (phoneDigits.length < 9 || phoneDigits.length > 15) ? "Nomor telepon tampaknya belum lengkap (9–15 angka)." : undefined,
    message: requiredError(f.message, "Tuliskan pesan Anda.") ?? undefined,
  };
}

export function ContactSection() {
  const groups = useContactGroups();
  const [form, setForm] = useState(empty);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Field>>({});
  const [attempted, setAttempted] = useState(false);
  const set = (k: Field) => (e: { target: { value: string } }) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    // After the first try, messages update as the visitor fixes each field.
    if (attempted) setFieldErrors(validate(next));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setAttempted(true);
    const errors = validate(form);
    setFieldErrors(errors);
    if (!isValid(errors)) {
      focusFirstError(errors, IDS, ["name", "phone", "email", "message"]);
      return;
    }
    setState("sending");
    const msg: ContactMessage = {
      id: newId("MSG"),
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      subject: form.subject.trim() || "Pesan dari website",
      message: form.message.trim(),
      date: today(),
      status: "Belum Dibaca",
    };
    try {
      // Visitors can submit but never read messages, so this posts directly instead of going through a store.
      await api("/collections/contact_messages/sync", { body: { upsert: [msg], delete: [] } });
      setForm(empty);
      setFieldErrors({});
      setAttempted(false);
      setState("sent");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Pesan gagal terkirim. Coba lagi.");
      setState("idle");
    }
  };

  return (
    <section id="contact" className="py-20 lg:py-28 bg-muted/30 islamic-pattern">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-primary mb-3 block">Kontak</span>
            <h2 className="mb-5 text-balance font-display text-3xl font-bold leading-[1.15] text-foreground lg:text-4xl">Hubungi Kami</h2>
            <p className="text-muted-foreground mb-8 leading-relaxed">
              Silakan hubungi kami untuk informasi pendaftaran, kunjungan, atau pertanyaan lainnya.
            </p>
            <div className="space-y-5">
              {groups.map((g) => (
                <div key={g.title} className="flex gap-4 items-start">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <g.icon className="h-5 w-5 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{g.title}</h3>
                    <p className="text-sm text-muted-foreground">{g.items.map((c: ContactInfo) => c.value).join(" · ")}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border bg-card p-6 md:p-8 shadow-card">
            <h3 className="font-bold text-foreground mb-5">Kirim Pesan</h3>
            {state === "sent" ? (
              <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
                <CheckCircle2 className="h-10 w-10 text-success" aria-hidden="true" />
                <p className="font-semibold text-foreground">Pesan terkirim. Jazakumullah khairan.</p>
                <p className="text-sm text-muted-foreground">Panitia akan membalas melalui email atau telepon yang Anda berikan.</p>
                <Button variant="outline" onClick={() => setState("idle")}>Kirim pesan lain</Button>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={submit} noValidate>
                {error && (
                  <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id={IDS.name} label="Nama Lengkap" autoComplete="name" maxLength={120} value={form.name} onChange={set("name")} placeholder="Masukkan nama" error={fieldErrors.name} />
                  <FormField id={IDS.phone} label="No. Telepon" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={set("phone")} placeholder="08xx-xxxx-xxxx" error={fieldErrors.phone} />
                </div>
                <FormField id={IDS.email} label="Email" type="email" inputMode="email" autoComplete="email" maxLength={200} value={form.email} onChange={set("email")} placeholder="email@example.com" error={fieldErrors.email} />
                <FormField id={IDS.subject} label="Perihal" maxLength={150} value={form.subject} onChange={set("subject")} placeholder="Contoh: Informasi pendaftaran" />
                <div>
                  <label htmlFor={IDS.message} className="text-xs font-medium text-muted-foreground mb-1.5 block">Pesan</label>
                  <textarea
                    id={IDS.message}
                    rows={4}
                    maxLength={4000}
                    value={form.message}
                    onChange={set("message")}
                    placeholder="Tulis pesan Anda..."
                    aria-invalid={fieldErrors.message ? true : undefined}
                    aria-describedby={fieldErrors.message ? `${IDS.message}-error` : undefined}
                    className={cn(
                      "w-full resize-none rounded-lg border bg-card px-4 py-2.5 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus:border-primary/40 focus:ring-2 focus:ring-ring/40",
                      fieldErrors.message && "border-destructive/60 bg-destructive/[0.03] focus:border-destructive/60 focus:ring-destructive/20",
                    )}
                  />
                  <FieldError id={`${IDS.message}-error`} message={fieldErrors.message} />
                </div>
                <Button type="submit" className="w-full" disabled={state === "sending"}>
                  {state === "sending" ? "Mengirim…" : "Kirim Pesan"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
