import { motion } from "framer-motion";
import { useState } from "react";
import { Users, GraduationCap, ArrowLeft } from "lucide-react";
import { FormField } from "@/components/forms/FormField";
import { emailError, focusFirstError, isValid, requiredError, type FieldErrors } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { LoginError, DevAccountsHint } from "@/components/auth/LoginFeedback";
import { useToast } from "@/hooks/use-toast";
import { LogoBrand } from "@/components/LogoBrand";
import { AuthMobileGreeting, AuthWelcomePanel } from "@/components/auth/AuthWelcomePanel";

type Role = "guardian" | "student";

const roleConfig: Record<Role, { title: string; subtitle: string; icon: React.ElementType; placeholder: string; inputType: string; inputLabel: string }> = {
  guardian: {
    title: "Wali Santri",
    subtitle: "Pantau perkembangan dan tagihan anak Anda",
    icon: Users,
    // Guardian logins can be an e-mail, a phone number or w<NIS> (Pengaturan penerimaan), so this is a text field.
    placeholder: "Email, nomor HP, atau username",
    inputType: "text",
    inputLabel: "Email / No. HP / Username",
  },
  student: {
    title: "Santri",
    subtitle: "Lihat jadwal, nilai, dan informasi akademik",
    icon: GraduationCap,
    placeholder: "Masukkan NIS atau username",
    inputType: "text",
    inputLabel: "NIS / Username",
  },
};

/** Staggered entrance delay for a block of the form column. */
const rise = (ms: number) => ({ "--rise-delay": `${ms}ms` }) as React.CSSProperties;

const Login = () => {
  const [activeRole, setActiveRole] = useState<Role>("guardian");
  const [switched, setSwitched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();

  const config = roleConfig[activeRole];

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"identifier" | "password">>({});
  const [attempted, setAttempted] = useState(false);
  const checkIdentifier = (v: string) =>
    activeRole === "guardian" ? emailError(v) : requiredError(v, "Masukkan NIS atau username santri.");
  const checkPassword = (v: string) => requiredError(v, "Masukkan kata sandi.");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAttempted(true);
    const errors = { identifier: checkIdentifier(email) ?? undefined, password: checkPassword(password) ?? undefined };
    setFieldErrors(errors);
    if (!isValid(errors)) {
      focusFirstError(errors, { identifier: "family-identifier", password: "family-password" }, ["identifier", "password"]);
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email, password, "family");
      toast({ title: "Berhasil masuk", description: `Selamat datang, ${user.name}` });
      navigate(user.role === "student" ? "/student" : "/portal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <AuthWelcomePanel audience={activeRole} />

      {/* Right panel */}
      <div className="relative flex-1 flex items-center justify-center bg-background px-6 pb-10 pt-20 lg:py-6">
        <Link
          to="/"
          style={{ "--rise-delay": "350ms" } as React.CSSProperties}
          className="auth-fade absolute left-4 top-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:left-6 sm:top-6"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke Beranda
        </Link>
        <div className="w-full max-w-sm">
          <div className="auth-rise lg:hidden mb-6">
            <LogoBrand size="md" />
          </div>
          <div className="auth-rise" style={rise(60)}>
            <AuthMobileGreeting />
          </div>

          {/* Role Switcher */}
          <div className="auth-rise flex rounded-lg border bg-muted p-1 mb-6" style={rise(140)}>
            {(["guardian", "student"] as Role[]).map((role) => {
              const Icon = roleConfig[role].icon;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={activeRole === role}
                  onClick={() => { setActiveRole(role); setError(null); setSwitched(true); setFieldErrors({}); setAttempted(false); }}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-md py-2.5 text-sm font-medium transition-all ${
                    activeRole === role
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {roleConfig[role].title}
                </button>
              );
            })}
          </div>

          <motion.div
            key={activeRole}
            className={switched ? undefined : "auth-rise"}
            style={switched ? undefined : rise(220)}
            initial={switched ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className="text-lg font-bold text-foreground mb-1">Masuk — {config.title}</h2>
            <p className="text-xs text-muted-foreground mb-5">{config.subtitle}</p>

            <form onSubmit={handleLogin} noValidate className="space-y-4">
              <LoginError message={error} />
              <FormField
                id="family-identifier"
                label={config.inputLabel}
                type={config.inputType}
                inputMode={activeRole === "guardian" ? "email" : "text"}
                autoComplete="username"
                placeholder={config.placeholder}
                value={email}
                error={fieldErrors.identifier}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (attempted) setFieldErrors((f) => ({ ...f, identifier: checkIdentifier(e.target.value) ?? undefined }));
                }}
              />
              <FormField
                id="family-password"
                label="Kata Sandi"
                revealable
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                error={fieldErrors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (attempted) setFieldErrors((f) => ({ ...f, password: checkPassword(e.target.value) ?? undefined }));
                }}
              />

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-muted-foreground cursor-pointer">
                  <input type="checkbox" className="rounded border" />
                  Ingat saya
                </label>
                <a href="#" className="text-primary font-medium hover:underline">Lupa sandi?</a>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Memeriksa…" : `Masuk sebagai ${config.title}`}
              </Button>
            </form>
          </motion.div>

          <div className="auth-rise" style={rise(300)}>
            <DevAccountsHint portal="family" />
          </div>

          <p className="auth-fade text-xs text-center text-muted-foreground mt-6" style={rise(420)}>
            Hubungi administrator jika Anda belum memiliki akun.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
