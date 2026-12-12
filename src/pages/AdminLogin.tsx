import { useState } from "react";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { FormField } from "@/components/forms/FormField";
import { emailError, focusFirstError, isValid, requiredError, type FieldErrors } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { roleDisplayNames } from "@/types/auth";
import { useToast } from "@/hooks/use-toast";
import { LogoBrand } from "@/components/LogoBrand";
import { AuthMobileGreeting, AuthWelcomePanel } from "@/components/auth/AuthWelcomePanel";
import { LoginError, DevAccountsHint } from "@/components/auth/LoginFeedback";

/** Staggered entrance delay for a block of the form column. */
const rise = (ms: number) => ({ "--rise-delay": `${ms}ms` }) as React.CSSProperties;

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const { login } = useAuth();
  const { toast } = useToast();

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors<"email" | "password">>({});
  const [attempted, setAttempted] = useState(false);
  const checkEmail = (v: string) => emailError(v);
  const checkPassword = (v: string) => requiredError(v, "Masukkan kata sandi.");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAttempted(true);
    const errors = { email: checkEmail(email) ?? undefined, password: checkPassword(password) ?? undefined };
    setFieldErrors(errors);
    if (!isValid(errors)) {
      focusFirstError(errors, { email: "admin-email", password: "admin-password" }, ["email", "password"]);
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(email, password, "staff");
      toast({
        title: "Berhasil masuk",
        description: `Selamat datang, ${user.name} (${roleDisplayNames[user.role].id})`,
      });
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <AuthWelcomePanel audience={"staff"} />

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

          <div className="auth-rise flex items-center gap-3 mb-6" style={rise(140)}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Masuk — Administrator</h2>
              <p className="text-xs text-muted-foreground">Akses dashboard pesantren</p>
            </div>
          </div>

          <form onSubmit={handleLogin} noValidate className="auth-rise space-y-4" style={rise(220)}>
            <LoginError message={error} />
            <FormField
              id="admin-email"
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="admin@pesantren.id"
              value={email}
              error={fieldErrors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (attempted) setFieldErrors((f) => ({ ...f, email: checkEmail(e.target.value) ?? undefined }));
              }}
            />
            <FormField
              id="admin-password"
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
              {submitting ? "Memeriksa…" : "Masuk"}
            </Button>
          </form>

          <div className="auth-rise" style={rise(300)}>
            <DevAccountsHint portal="staff" />
          </div>

          <p className="auth-fade text-xs text-center text-muted-foreground mt-4" style={rise(420)}>
            Hubungi super admin jika Anda belum memiliki akun administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
