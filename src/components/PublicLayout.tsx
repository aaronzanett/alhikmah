import { DataHealthBanner } from "@/components/data/DataHealth";
import { useEffect } from "react";
import { Outlet, Link } from "react-router-dom";
import { RouteBoundary } from "@/components/RouteBoundary";
import PublicNavbar from "@/components/PublicNavbar";
import { LogoBrand } from "@/components/LogoBrand";
import MaintenancePage from "@/components/MaintenancePage";
import { useMaintenance } from "@/contexts/MaintenanceContext";
import { ShieldCheck, Instagram, Youtube, Facebook, Twitter, Music2, Globe, Eye } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { siteProfileStore, socialStore } from "@/data/settingsData";
import { useContactGroups } from "@/hooks/use-contact-info";
import { Button } from "@/components/ui/button";

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

// Same destinations as the navbar: the home-page sections, then the separate pages.
const footerLinks = [
  { label: "Tentang", href: "/#about" },
  { label: "Program", href: "/#programs" },
  { label: "Galeri", href: "/#gallery" },
  { label: "Berita", href: "/#news" },
  { label: "Pendaftaran", href: "/registration" },
  { label: "Tutorial", href: "/tutorial" },
  { label: "Kebijakan Privasi", href: "/privacy" },
];


const SOCIAL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Instagram,
  YouTube: Youtube,
  Facebook,
  "Twitter / X": Twitter,
  TikTok: Music2,
  WhatsApp: WhatsAppIcon,
};

/** Load the login screens in the background once the page is idle, so opening them never shows a loader. */
function usePrefetchLogin() {
  useEffect(() => {
    const run = () => {
      void import("@/pages/Login");
      void import("@/pages/AdminLogin");
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(run, 2500);
    return () => clearTimeout(t);
  }, []);
}

export default function PublicLayout() {
  usePrefetchLogin();
  // Footer shows the first active entry of each contact group (edited in Admin › Kontak).
  const contacts = useContactGroups().map((g) => ({ icon: g.icon, value: g.items[0].value, isAddress: g.title === "Alamat" }));
  const { isMaintenanceMode } = useMaintenance();
  const { user } = useAuth();
  const profile = useStore(siteProfileStore);
  // Social links and footer text are edited in Admin › Pengaturan.
  const socials = useStore(socialStore)
    .filter((s) => s.isActive && s.url)
    .map((s) => ({ icon: SOCIAL_ICONS[s.platform] ?? Globe, label: s.platform, username: s.username, href: s.url }));
  // Signed-in staff can still check the site while it is in maintenance; everyone else sees the notice.
  const isStaff = !!user && user.role !== "guardian" && user.role !== "student";

  if (isMaintenanceMode && !isStaff) {
    return <MaintenancePage />;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {isMaintenanceMode && (
        <div role="status" className="flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-center text-xs font-medium text-destructive-foreground">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Mode pemeliharaan aktif — pengunjung melihat halaman pemeliharaan. Anda melihat situs karena masuk sebagai staf.
        </div>
      )}
      <PublicNavbar />
      <main className="flex-1">
        <RouteBoundary>
          <div className="mx-auto max-w-7xl px-4 pt-3 empty:hidden"><DataHealthBanner /></div>
          <Outlet />
        </RouteBoundary>
      </main>

      {/* ─── Footer (matches Settings preview) ─── */}
      <footer className="border-t bg-card">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 py-12">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {/* Brand */}
            <div>
              <LogoBrand size="md" className="mb-4" />
              <p className="text-xs text-muted-foreground leading-relaxed">{profile.description}</p>
            </div>

            {/* Menu */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Menu</h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                {footerLinks.map((link) => (
                  <li key={link.href}>
                    <Link to={link.href} className="hover:text-foreground transition-colors">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Kontak</h4>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                {contacts.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <li key={i} className={`flex ${c.isAddress ? "items-start" : "items-center"} gap-2`}>
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${c.isAddress ? "mt-0.5" : ""}`} />
                      {c.value}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Social Media */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Media Sosial</h4>
              <div className="flex flex-wrap gap-2">
                {socials.map((s) => {
                  const Icon = s.icon;
                  return (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded-md px-2.5 py-1.5 hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{s.label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} Pesantren Al-Hikmah. All rights reserved.</p>
            <Button asChild variant="ghost" size="sm" className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground">
              <Link to="/login/admin">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Login Administrator
              </Link>
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
