import { DataHealthBanner } from "@/components/data/DataHealth";
import { useState } from "react";
import {
  BookOpenCheck,
  CalendarDays,
  ClipboardList,
  CreditCard,
  DoorOpen,
  GraduationCap,
  Home,
  LogOut,
  Bell,
  MessageCircle,
  MoreHorizontal,
  PiggyBank,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { LogoBrand } from "@/components/LogoBrand";
import { RouteBoundary } from "@/components/RouteBoundary";
import { useStore } from "@/lib/store";
import { inboxStore, messageStore, threadStore } from "@/data/communicationData";

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Ananda",
    items: [
      { title: "Beranda", url: "/portal", icon: Home, exact: true },
      { title: "Profil Anak", url: "/portal/child", icon: User },
      { title: "Nilai", url: "/portal/grades", icon: GraduationCap },
      { title: "Tahfidz", url: "/portal/tahfidz", icon: BookOpenCheck },
      { title: "Absensi", url: "/portal/attendance", icon: ClipboardList },
      { title: "Kedisiplinan", url: "/portal/discipline", icon: ShieldAlert },
    ],
  },
  {
    label: "Keuangan",
    items: [
      { title: "Tagihan", url: "/portal/bills", icon: Receipt },
      { title: "Tabungan", url: "/portal/savings", icon: PiggyBank },
      { title: "Uang Saku", url: "/portal/pocket-money", icon: CreditCard },
    ],
  },
  {
    label: "Layanan",
    items: [
      { title: "Perizinan", url: "/portal/leave", icon: DoorOpen },
      { title: "Kunjungan", url: "/portal/visits", icon: CalendarDays },
      { title: "Pesan Musyrif", url: "/portal/messages", icon: MessageCircle },
      { title: "Notifikasi", url: "/portal/notifications", icon: Bell },
      { title: "Privasi & Data", url: "/portal/privacy", icon: ShieldCheck },
    ],
  },
];

/** Bottom bar on mobile: the four most-used destinations + "Lainnya". */
const mobilePrimary = ["/portal", "/portal/tahfidz", "/portal/bills", "/portal/messages"];
const allItems = navGroups.flatMap((g) => g.items);

export function GuardianLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const nis = user?.studentId;
  const unreadInbox = useStore(inboxStore).filter((i) => i.nis === nis && !i.read).length;
  const threadIds = new Set(useStore(threadStore).filter((t) => t.nis === nis).map((t) => t.id));
  const unreadChat = useStore(messageStore).filter((m) => threadIds.has(m.threadId) && m.from === "musyrif" && !m.read).length;
  const badge: Record<string, number> = { "/portal/notifications": unreadInbox, "/portal/messages": unreadChat };

  const isActive = (item: NavItem) => (item.exact ? location.pathname === item.url : location.pathname.startsWith(item.url));

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-muted/20 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-xl">
        <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between">
          <Link to="/portal" className="flex items-center">
            <LogoBrand size="sm" subtitleOverride="Portal Wali Santri" />
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/portal/notifications" className="p-2 rounded-md hover:bg-muted transition-colors relative" aria-label={`Notifikasi${unreadInbox ? ` (${unreadInbox} belum dibaca)` : ""}`}>
              <Bell className="h-4 w-4 text-muted-foreground" />
              {unreadInbox > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground flex items-center justify-center">{unreadInbox}</span>
              )}
            </Link>
            <div className="flex items-center gap-2 pl-2 border-l">
              <div className="h-7 w-7 rounded-full gradient-primary flex items-center justify-center">
                <span className="text-[10px] font-semibold text-primary-foreground">{user?.avatar || "WS"}</span>
              </div>
              {user && (
                <div className="hidden sm:block">
                  <p className="text-xs font-medium text-foreground leading-none">{user.name}</p>
                  <p className="text-[10px] text-muted-foreground">Wali Santri</p>
                </div>
              )}
            </div>
            <button onClick={handleLogout} className="p-2 rounded-md hover:bg-muted transition-colors ml-1" title="Keluar" aria-label="Keluar">
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl w-full px-4 flex-1 pb-24 md:pb-6">
        <div className="md:flex md:gap-6 md:pt-6">
          {/* Desktop Sidebar */}
          <aside className="hidden md:block w-52 shrink-0">
            <nav className="bg-card border rounded-xl p-2 sticky top-20 space-y-2">
              {navGroups.map((g) => (
                <div key={g.label}>
                  <p className="px-3 pt-1.5 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground/70">{g.label}</p>
                  {g.items.map((item) => (
                    <Link
                      key={item.url}
                      to={item.url}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                        isActive(item) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted",
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="flex-1">{item.title}</span>
                      {badge[item.url] > 0 && <span className="text-[10px] font-bold bg-destructive text-destructive-foreground rounded-full px-1.5">{badge[item.url]}</span>}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          </aside>

          <main className="flex-1 min-w-0 pt-4 md:pt-0">
            <RouteBoundary>
              <DataHealthBanner />
              <Outlet />
            </RouteBoundary>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card border-t" aria-label="Navigasi utama">
        <div className="grid grid-cols-5 h-16">
          {allItems.filter((i) => mobilePrimary.includes(i.url)).map((item) => (
            <Link
              key={item.url}
              to={item.url}
              className={cn("relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors", isActive(item) ? "text-primary" : "text-muted-foreground")}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.title}</span>
              {badge[item.url] > 0 && <span className="absolute top-2 right-1/4 h-2 w-2 rounded-full bg-destructive" />}
            </Link>
          ))}
          <button onClick={() => setMoreOpen(true)} className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground">
            <MoreHorizontal className="h-5 w-5" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto">
          <SheetHeader><SheetTitle>Menu</SheetTitle></SheetHeader>
          <div className="space-y-4 mt-4">
            {navGroups.map((g) => (
              <div key={g.label}>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">{g.label}</p>
                <div className="grid grid-cols-3 gap-2">
                  {g.items.map((item) => (
                    <Link
                      key={item.url}
                      to={item.url}
                      onClick={() => setMoreOpen(false)}
                      className={cn("flex flex-col items-center gap-1.5 rounded-xl border p-3 text-[11px] text-center", isActive(item) ? "border-primary bg-primary/5 text-primary" : "text-foreground")}
                    >
                      <item.icon className="h-5 w-5" />
                      {item.title}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
