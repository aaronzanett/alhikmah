import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  BedDouble,
  Wallet,
  Receipt,
  BookOpen,
  ClipboardList,
  Package,
  PiggyBank,
  Settings,
  LogOut,
  ChevronDown,
  UserCog,
  Image,
  Newspaper,
  MessageSquare,
  Layers,
  FileCheck,
  ClipboardList as ClipboardListIcon,
  PanelTop,
  Building,
  BookOpenCheck,
  BookMarked,
  ShieldAlert,
  DoorOpen,
  Stethoscope,
  UsersRound,
  UserSquare2,
  CalendarClock,
  GraduationCap as Toga,
  CreditCard,
  Banknote,
  Bell,
  MessagesSquare,
  FileClock,
  DatabaseBackup,
  ShieldCheck,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { Permission, roleDisplayNames } from "@/types/auth";
import { useNavigate } from "react-router-dom";
import { useLogo } from "@/contexts/LogoContext";

interface MenuItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
}

const mainItems: MenuItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
];

const managementItems: MenuItem[] = [
  { title: "Cabang / Branches", url: "/branches", icon: Building2, permission: "branches.view" },
  { title: "Santri / Students", url: "/students", icon: Users, permission: "students.view" },
  { title: "Wali / Guardians", url: "/guardians", icon: Users, permission: "guardians.view" },
  { title: "Pengguna / Users", url: "/users", icon: UserCog, permission: "users.view" },
];

const academicItems: MenuItem[] = [
  { title: "Kelas / Classes", url: "/classes", icon: GraduationCap, permission: "classes.view" },
  { title: "Mata Pelajaran / Subjects", url: "/subjects", icon: BookOpen, permission: "subjects.view" },
  { title: "Nilai / Grades", url: "/grades", icon: ClipboardList, permission: "grades.view" },
  { title: "Format Rapor / Report Card", url: "/report-card", icon: FileCheck, permission: "grades.view" },
  { title: "Absensi / Attendance", url: "/attendance", icon: ClipboardList, permission: "attendance.view" },
  { title: "Tahfidz", url: "/tahfidz", icon: BookMarked, permission: "tahfidz.view" },
  { title: "Guru / Teachers", url: "/teachers", icon: UserSquare2, permission: "teachers.view" },
  { title: "Tutup Tahun Ajaran", url: "/academic-year", icon: CalendarClock, permission: "academic_year.manage" },
  { title: "Alumni", url: "/alumni", icon: Toga, permission: "alumni.view" },
];

const studentAffairsItems: MenuItem[] = [
  { title: "Kedisiplinan / Discipline", url: "/discipline", icon: ShieldAlert, permission: "discipline.view" },
  { title: "Perizinan / Leave", url: "/leave", icon: DoorOpen, permission: "leave.view" },
  { title: "Klinik / Clinic", url: "/clinic", icon: Stethoscope, permission: "clinic.view" },
  { title: "Kunjungan / Visitors", url: "/visitors", icon: UsersRound, permission: "visitors.view" },
];

const communicationItems: MenuItem[] = [
  { title: "Notifikasi / Notifications", url: "/notifications", icon: Bell, permission: "notifications.view" },
  { title: "Pesan Wali / Messages", url: "/messages", icon: MessagesSquare, permission: "messages.view" },
];

const systemItems: MenuItem[] = [
  { title: "Log Audit / Audit Trail", url: "/audit-log", icon: FileClock, permission: "audit.view" },
  { title: "Backup", url: "/backup", icon: DatabaseBackup, permission: "backup.manage" },
  { title: "Pelindungan Data (PDP)", url: "/data-protection", icon: ShieldCheck, permission: "privacy.manage" },
];

const dormitoryItems: MenuItem[] = [
  { title: "Kamar / Rooms", url: "/rooms", icon: BedDouble, permission: "rooms.view" },
  { title: "Inventaris / Inventory", url: "/inventory", icon: Package, permission: "inventory.view" },
];

const financeItems: MenuItem[] = [
  { title: "Tagihan / Bills", url: "/bills", icon: Receipt, permission: "bills.view" },
  { title: "Pembayaran / Payments", url: "/payments", icon: Wallet, permission: "payments.view" },
  { title: "Pengeluaran / Expenses", url: "/expenses", icon: Receipt, permission: "expenses.view" },
  { title: "Tabungan / Savings", url: "/savings", icon: PiggyBank, permission: "savings.view" },
  { title: "Uang Saku / Pocket Money", url: "/pocket-money", icon: CreditCard, permission: "pocket_money.view" },
  { title: "Honorarium / Payroll", url: "/payroll", icon: Banknote, permission: "payroll.view" },
];

const contentItems: MenuItem[] = [
  { title: "Hero Beranda", url: "/content/hero", icon: PanelTop, permission: "content_hero.view" },
  { title: "Konten Beranda", url: "/content/home", icon: Building, permission: "content_home.view" },
  { title: "Program / Programs", url: "/content/programs", icon: Layers, permission: "content_programs.view" },
  { title: "Pendaftaran / Registration", url: "/content/registration", icon: FileCheck, permission: "content_registration.view" },
  { title: "Galeri / Gallery", url: "/content/gallery", icon: Image, permission: "content_gallery.view" },
  { title: "Berita / News", url: "/content/news", icon: Newspaper, permission: "content_news.view" },
  { title: "Pesan Masuk / Messages", url: "/content/messages", icon: MessageSquare, permission: "content_messages.view" },
];

const registrationItems: MenuItem[] = [
  { title: "Data Pendaftar / Registrations", url: "/registrations", icon: ClipboardListIcon, permission: "registrations.view" },
];

const developerItems: MenuItem[] = [
  { title: "Panel Developer", url: "/developer", icon: ShieldCheck, permission: "developer.access" },
  { title: "Kelola Tutorial / Manage Tutorial", url: "/manage-tutorial", icon: BookOpenCheck, permission: "developer.access" },
];

interface NavGroupProps {
  label: string;
  items: MenuItem[];
  collapsed: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function NavGroup({ label, items, collapsed, open, onOpenChange }: NavGroupProps) {
  const { can } = usePermissions();
  
  // Filter items based on permissions
  const visibleItems = items.filter(item => can(item.permission));
  
  // Don't render group if no items are visible
  if (visibleItems.length === 0) return null;

  if (collapsed) {
    return (
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {visibleItems.map((item) => (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton asChild tooltip={item.title}>
                  <NavLink
                    to={item.url}
                    end
                    className="flex items-center gap-3 rounded-md px-3 py-2 text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    activeClassName="bg-sidebar-accent text-sidebar-primary font-semibold"
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  }

  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="group/collapsible">
      <SidebarGroup>
        <CollapsibleTrigger asChild>
          <SidebarGroupLabel className="cursor-pointer text-[11px] uppercase tracking-wider text-sidebar-foreground/40 hover:text-sidebar-foreground/60 flex items-center justify-between">
            {label}
            <ChevronDown className="h-3 w-3 transition-transform group-data-[state=open]/collapsible:rotate-180" />
          </SidebarGroupLabel>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleItems.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sidebar-foreground/70 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-semibold"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  );
}

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { user, logout } = useAuth();
  const { can } = usePermissions();
  const navigate = useNavigate();
  const { logoMode, displayLogoUrl: logoUrl, institutionName } = useLogo();
  
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    management: true,
    academic: true,
    dormitory: true,
    finance: true,
    content: true,
    registration: true,
    developer: true,
    studentAffairs: true,
    communication: true,
    system: true,
  });

  const handleOpenChange = (key: string) => (open: boolean) => {
    setOpenGroups((prev) => ({ ...prev, [key]: open }));
  };

  const handleLogout = () => {
    navigate("/login/admin", { replace: true });
    logout();
  };

  // Filter main items based on permissions
  const visibleMainItems = mainItems.filter(item => can(item.permission));

  // Check if management group should be visible
  const showManagement = managementItems.some(item => can(item.permission));
  const showAcademic = academicItems.some(item => can(item.permission));
  const showDormitory = dormitoryItems.some(item => can(item.permission));
  const showFinance = financeItems.some(item => can(item.permission));
  const showContent = contentItems.some(item => can(item.permission));
  const showRegistration = registrationItems.some(item => can(item.permission));
  const showDeveloper = developerItems.some(item => can(item.permission));
  const showStudentAffairs = studentAffairsItems.some(item => can(item.permission));
  const showCommunication = communicationItems.some(item => can(item.permission));
  const showSystem = systemItems.some(item => can(item.permission));

  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader className={collapsed ? "p-2 flex items-center justify-center" : "p-4"}>
        <div className={cn("flex items-center overflow-hidden", collapsed ? "justify-center" : "gap-3")}>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className={cn("shrink-0 rounded-lg object-contain", collapsed ? "h-7 w-7" : (logoMode === "complete" ? "h-9" : "h-9 w-9"))} />
          ) : (
            <div className={cn("flex shrink-0 items-center justify-center rounded-lg gradient-gold", collapsed ? "h-7 w-7" : "h-9 w-9")}>
              <span className={cn("font-bold text-sidebar-primary-foreground", collapsed ? "text-xs" : "text-sm")}>
                {institutionName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          {!collapsed && !(logoMode === "complete" && logoUrl) && (
            <div className="animate-slide-in min-w-0">
              <h1 className="text-base font-bold text-sidebar-foreground truncate">{institutionName}</h1>
              <p className="text-[11px] text-sidebar-foreground/50 truncate">
                {user ? roleDisplayNames[user.role].id : 'Pesantren Management'}
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className={cn("overflow-y-auto", collapsed ? "px-0" : "px-2")}>
        {/* Main Dashboard Item */}
        {visibleMainItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleMainItems.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild tooltip={item.title}>
                      <NavLink
                        to={item.url}
                        end
                        className="flex items-center gap-3 rounded-md px-3 py-2 text-sidebar-foreground/70 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        activeClassName="bg-sidebar-accent text-sidebar-primary font-semibold"
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {showManagement && (
          <NavGroup 
            label="Manajemen / Management" 
            items={managementItems} 
            collapsed={collapsed} 
            open={openGroups.management} 
            onOpenChange={handleOpenChange("management")} 
          />
        )}
        
        {showAcademic && (
          <NavGroup 
            label="Akademik / Academic" 
            items={academicItems} 
            collapsed={collapsed} 
            open={openGroups.academic} 
            onOpenChange={handleOpenChange("academic")} 
          />
        )}
        
        {showStudentAffairs && (
          <NavGroup
            label="Kesantrian / Student Affairs"
            items={studentAffairsItems}
            collapsed={collapsed}
            open={openGroups.studentAffairs}
            onOpenChange={handleOpenChange("studentAffairs")}
          />
        )}

        {showDormitory && (
          <NavGroup 
            label="Asrama / Dormitory" 
            items={dormitoryItems} 
            collapsed={collapsed} 
            open={openGroups.dormitory} 
            onOpenChange={handleOpenChange("dormitory")} 
          />
        )}
        
        {showFinance && (
          <NavGroup 
            label="Keuangan / Finance" 
            items={financeItems} 
            collapsed={collapsed} 
            open={openGroups.finance} 
            onOpenChange={handleOpenChange("finance")} 
          />
        )}

        {showCommunication && (
          <NavGroup
            label="Komunikasi / Communication"
            items={communicationItems}
            collapsed={collapsed}
            open={openGroups.communication}
            onOpenChange={handleOpenChange("communication")}
          />
        )}

        {showContent && (
          <NavGroup 
            label="Konten Website / Content" 
            items={contentItems} 
            collapsed={collapsed} 
            open={openGroups.content} 
            onOpenChange={handleOpenChange("content")} 
          />
        )}

        {showRegistration && (
          <NavGroup 
            label="PSB / Admissions" 
            items={registrationItems} 
            collapsed={collapsed} 
            open={openGroups.registration} 
            onOpenChange={handleOpenChange("registration")} 
          />
        )}

        {showSystem && (
          <NavGroup
            label="Sistem & Kepatuhan"
            items={systemItems}
            collapsed={collapsed}
            open={openGroups.system}
            onOpenChange={handleOpenChange("system")}
          />
        )}

        {showDeveloper && (
          <NavGroup 
            label="Developer" 
            items={developerItems} 
            collapsed={collapsed} 
            open={openGroups.developer} 
            onOpenChange={handleOpenChange("developer")} 
          />
        )}
      </SidebarContent>

      <SidebarFooter className={collapsed ? "p-2" : "p-3"}>
        <SidebarMenu>
          {can('settings.view') && (
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Pengaturan">
                <NavLink
                  to="/settings"
                  className={cn(
                    "flex items-center rounded-md text-sidebar-foreground/50 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    collapsed ? "justify-center p-2" : "gap-3 px-3 py-2"
                  )}
                  activeClassName="bg-sidebar-accent text-sidebar-primary"
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>Pengaturan / Settings</span>}
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          
          {/* User info when expanded */}
          {!collapsed && user && (
            <div className="px-3 py-2 mb-2 border-t border-sidebar-border mt-2 pt-3">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-full gradient-primary flex items-center justify-center">
                  <span className="text-[10px] font-semibold text-primary-foreground">
                    {user.avatar || user.name.slice(0, 2).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-sidebar-foreground truncate">{user.name}</p>
                  <p className="text-[10px] text-sidebar-foreground/50 truncate">{user.email}</p>
                </div>
              </div>
            </div>
          )}
          
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Logout">
              <button
                onClick={handleLogout}
                className={cn(
                  "flex w-full items-center rounded-md text-sidebar-foreground/50 text-sm hover:bg-sidebar-accent hover:text-destructive",
                  collapsed ? "justify-center p-2" : "gap-3 px-3 py-2"
                )}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Keluar / Logout</span>}
              </button>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
