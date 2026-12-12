import { DataHealthBanner } from "@/components/data/DataHealth";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { BranchSwitcher } from "@/components/BranchSwitcher";
import { RouteBoundary } from "@/components/RouteBoundary";
import { Bell } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { roleDisplayNames } from "@/types/auth";
import { useStore } from "@/lib/store";
import { messageStore } from "@/data/communicationData";
import { leaveStore } from "@/data/leaveData";

export function DashboardLayout() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const unreadMessages = useStore(messageStore).filter((m) => m.from === "wali" && !m.read).length;
  const pendingLeaves = useStore(leaveStore).filter((l) => l.status === "Menunggu").length;
  const alerts = (can("messages.view") ? unreadMessages : 0) + (can("leave.view") ? pendingLeaves : 0);
  const bellTarget = can("leave.view") && pendingLeaves ? "/leave" : can("messages.view") ? "/messages" : can("notifications.view") ? "/notifications" : "/dashboard";

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 w-0">
          <header className="h-14 flex items-center justify-between gap-2 border-b bg-card/95 backdrop-blur-sm px-4 shrink-0 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <SidebarTrigger />
              <BranchSwitcher />
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={bellTarget}
                className="p-2 rounded-md hover:bg-muted transition-colors relative"
                aria-label={alerts ? `${alerts} perlu ditindaklanjuti` : "Notifikasi"}
                title={`${pendingLeaves} izin menunggu · ${unreadMessages} pesan wali belum dibaca`}
              >
                <Bell className="h-4 w-4 text-muted-foreground" />
                {alerts > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground flex items-center justify-center">
                    {alerts > 9 ? "9+" : alerts}
                  </span>
                )}
              </Link>
              <div className="ml-2 flex items-center gap-2.5 pl-2 border-l">
                <div className="h-8 w-8 rounded-full gradient-primary flex items-center justify-center">
                  <span className="text-xs font-semibold text-primary-foreground">
                    {user?.avatar || user?.name?.slice(0, 2).toUpperCase() || "??"}
                  </span>
                </div>
                {user && (
                  <div className="hidden sm:block">
                    <p className="text-xs font-semibold text-foreground leading-none">{user.name}</p>
                    <p className="text-[10px] text-muted-foreground leading-tight">
                      {roleDisplayNames[user.role].id}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-4 md:p-6">
            <RouteBoundary>
              <DataHealthBanner />
              <Outlet />
            </RouteBoundary>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
