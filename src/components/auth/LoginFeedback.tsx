import { AlertCircle, Info } from "lucide-react";

/** Inline, announced error above the login fields. */
export function LoginError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

const DEV_ACCOUNTS = {
  staff: [
    ["Super Admin", "superadmin@pesantren.id"],
    ["Admin Cabang", "branchadmin@pesantren.id"],
    ["Bendahara", "treasurer@pesantren.id"],
    ["Staf Akademik", "academic@pesantren.id"],
    ["Musyrif", "musyrif@pesantren.id"],
  ],
  family: [
    ["Wali Santri", "wali@gmail.com"],
    ["Santri (NIS)", "2024031"],
  ],
} as const;

/** Development-only list of the seeded demo accounts. Never rendered in a production build. */
export function DevAccountsHint({ portal }: { portal: keyof typeof DEV_ACCOUNTS }) {
  if (!import.meta.env.DEV) return null;
  return (
    <div className="mt-6 rounded-lg border bg-muted/50 p-3 text-xs text-muted-foreground">
      <p className="mb-1.5 flex items-center gap-1.5 font-medium text-foreground">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        Akun demo (mode pengembangan)
      </p>
      <ul className="space-y-0.5">
        {DEV_ACCOUNTS[portal].map(([label, id]) => (
          <li key={id}>
            {label}: <span className="font-mono text-foreground">{id}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5">Kata sandi: nilai <span className="font-mono">SEED_PASSWORD</span> di file <span className="font-mono">.env</span>.</p>
    </div>
  );
}
