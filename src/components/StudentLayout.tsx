import { DataHealthBanner } from "@/components/data/DataHealth";
import {
  GraduationCap,
  ClipboardList,
  Receipt,
  PiggyBank,
  User,
  Home,
  LogOut,
  Calendar,
  BookOpenCheck,
} from "lucide-react";
import { RouteBoundary } from "@/components/RouteBoundary";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { LogoBrand } from "@/components/LogoBrand";

const navItems = [
  { title: "Beranda", url: "/student", icon: Home, exact: true },
  { title: "Profil", url: "/student/profile", icon: User },
  { title: "Jadwal", url: "/student/schedule", icon: Calendar },
  { title: "Nilai", url: "/student/grades", icon: GraduationCap },
  { title: "Tahfidz", url: "/student/tahfidz", icon: BookOpenCheck },
  { title: "Absensi", url: "/student/attendance", icon: ClipboardList },
  { title: "Tagihan", url: "/student/bills", icon: Receipt },
  { title: "Tabungan", url: "/student/savings", icon: PiggyBank },
];

export function StudentLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-muted/20 flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-xl">
        <div className="mx-auto max-w-4xl px-4 h-14 flex items-center justify-between">
          <Link to="/student" className="flex items-center">
            <LogoBrand size="sm" subtitleOverride="Portal Santri" />
          </Link>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full gradient-primary flex items-center justify-center">
                <span className="text-[10px] font-semibold text-primary-foreground">
                  {user?.avatar || "S"}
                </span>
              </div>
              {user && (
                <div className="hidden sm:block">
                  <p className="text-xs font-medium text-foreground leading-none">{user.name}</p>
                  <p className="text-[10px] text-muted-foreground">Santri</p>
                </div>
              )}
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-md hover:bg-muted transition-colors ml-1"
              title="Keluar"
            >
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl w-full px-4 flex-1 pb-24 md:pb-6">
        <div className="md:flex md:gap-6 md:pt-6">
          {/* Desktop Sidebar */}
          <aside className="hidden md:block w-52 shrink-0">
            <nav className="bg-card border rounded-xl p-2 sticky top-20">
              {navItems.map((item) => {
                const isActive = item.exact
                  ? location.pathname === item.url
                  : location.pathname.startsWith(item.url);
                return (
                  <Link
                    key={item.url}
                    to={item.url}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.title}
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0 pt-4 md:pt-0">
            <RouteBoundary>
              <DataHealthBanner />
              <Outlet />
            </RouteBoundary>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card border-t">
        <div className="grid grid-cols-8 h-16">
          {navItems.map((item) => {
            const isActive = item.exact
              ? location.pathname === item.url
              : location.pathname.startsWith(item.url);
            return (
              <Link
                key={item.url}
                to={item.url}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground"
                )}
              >
                <item.icon className={cn("h-5 w-5", isActive && "text-primary")} />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
