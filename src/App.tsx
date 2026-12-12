import { lazy, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ForcePasswordChange } from "@/components/ForcePasswordChange";
import { ProtectedRoute, AdminRoute, GuardianRoute } from "@/components/ProtectedRoute";
import { RouteBoundary } from "@/components/RouteBoundary";
import { MaintenanceProvider } from "@/contexts/MaintenanceContext";
import { ThemeColorProvider } from "@/contexts/ThemeColorContext";
import { LogoProvider } from "@/contexts/LogoContext";
import { BranchProvider } from "@/contexts/BranchContext";
import type { Permission } from "@/types/auth";

// Every page and layout is code-split: the browser only downloads what the
// current role/route needs (public visitors never download the admin bundle).
const PublicLayout = lazy(() => import("@/components/PublicLayout"));
const DashboardLayout = lazy(() => import("@/components/DashboardLayout").then((m) => ({ default: m.DashboardLayout })));
const GuardianLayout = lazy(() => import("@/components/GuardianLayout").then((m) => ({ default: m.GuardianLayout })));
const StudentLayout = lazy(() => import("@/components/StudentLayout").then((m) => ({ default: m.StudentLayout })));

// Public pages
const Index = lazy(() => import("./pages/Index"));
const Login = lazy(() => import("./pages/Login"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const Gallery = lazy(() => import("./pages/Gallery"));
const News = lazy(() => import("./pages/News"));
const NewsDetail = lazy(() => import("./pages/NewsDetail"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Registration = lazy(() => import("./pages/Registration"));
const RegistrationForm = lazy(() => import("./pages/RegistrationForm"));
const Tutorial = lazy(() => import("./pages/Tutorial"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));

// Admin pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Students = lazy(() => import("./pages/Students"));
const Branches = lazy(() => import("./pages/Branches"));
const Guardians = lazy(() => import("./pages/Guardians"));
const Classes = lazy(() => import("./pages/Classes"));
const Subjects = lazy(() => import("./pages/Subjects"));
const Grades = lazy(() => import("./pages/Grades"));
const Attendance = lazy(() => import("./pages/Attendance"));
const Rooms = lazy(() => import("./pages/Rooms"));
const Inventory = lazy(() => import("./pages/Inventory"));
const Bills = lazy(() => import("./pages/Bills"));
const Payments = lazy(() => import("./pages/Payments"));
const Expenses = lazy(() => import("./pages/Expenses"));
const Savings = lazy(() => import("./pages/Savings"));
const Settings = lazy(() => import("./pages/Settings"));
const Users = lazy(() => import("./pages/Users"));
const ManageHero = lazy(() => import("./pages/ManageHero"));
const ManageHomeContent = lazy(() => import("./pages/ManageHomeContent"));
const ManageGallery = lazy(() => import("./pages/ManageGallery"));
const ManageNews = lazy(() => import("./pages/ManageNews"));
const ContactMessages = lazy(() => import("./pages/ContactMessages"));
const ManagePrograms = lazy(() => import("./pages/ManagePrograms"));
const ManageRegistrations = lazy(() => import("./pages/ManageRegistrations"));
const ManageRegistrationInfo = lazy(() => import("./pages/ManageRegistrationInfo"));
const ReportCardSettings = lazy(() => import("./pages/ReportCardSettings"));
const ManageTutorial = lazy(() => import("./pages/ManageTutorial"));
// Pesantren modules
const Tahfidz = lazy(() => import("./pages/Tahfidz"));
const Discipline = lazy(() => import("./pages/Discipline"));
const Leave = lazy(() => import("./pages/Leave"));
const Clinic = lazy(() => import("./pages/Clinic"));
const Visitors = lazy(() => import("./pages/Visitors"));
const Teachers = lazy(() => import("./pages/Teachers"));
const Payroll = lazy(() => import("./pages/Payroll"));
const AcademicYear = lazy(() => import("./pages/AcademicYear"));
const Alumni = lazy(() => import("./pages/Alumni"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Messages = lazy(() => import("./pages/Messages"));
const PocketMoney = lazy(() => import("./pages/PocketMoney"));
const AuditLog = lazy(() => import("./pages/AuditLog"));
const Backup = lazy(() => import("./pages/Backup"));
const DataProtection = lazy(() => import("./pages/DataProtection"));

// Guardian portal
const GuardianPortal = lazy(() => import("./pages/portal/GuardianPortal"));
const ChildProfile = lazy(() => import("./pages/portal/ChildProfile"));
const PortalGrades = lazy(() => import("./pages/portal/PortalGrades"));
const PortalAttendance = lazy(() => import("./pages/portal/PortalAttendance"));
const PortalBills = lazy(() => import("./pages/portal/PortalBills"));
const PortalSavings = lazy(() => import("./pages/portal/PortalSavings"));
const PortalTahfidz = lazy(() => import("./pages/portal/PortalTahfidz"));
const PortalDiscipline = lazy(() => import("./pages/portal/PortalDiscipline"));
const PortalLeave = lazy(() => import("./pages/portal/PortalLeave"));
const PortalPocketMoney = lazy(() => import("./pages/portal/PortalPocketMoney"));
const PortalMessages = lazy(() => import("./pages/portal/PortalMessages"));
const PortalVisits = lazy(() => import("./pages/portal/PortalVisits"));
const PortalNotifications = lazy(() => import("./pages/portal/PortalNotifications"));
const PortalPrivacy = lazy(() => import("./pages/portal/PortalPrivacy"));

// Student portal
const StudentPortal = lazy(() => import("./pages/student/StudentPortal"));
const StudentProfile = lazy(() => import("./pages/student/StudentProfile"));
const StudentSchedule = lazy(() => import("./pages/student/StudentSchedule"));
const StudentGrades = lazy(() => import("./pages/student/StudentGrades"));
const StudentAttendance = lazy(() => import("./pages/student/StudentAttendance"));
const StudentBills = lazy(() => import("./pages/student/StudentBills"));
const StudentSavings = lazy(() => import("./pages/student/StudentSavings"));

const queryClient = new QueryClient();

/** Admin route table: path → page + required permission (any of). */
const adminRoutes: { path: string; element: ReactNode; perms: Permission[] }[] = [
  { path: "/dashboard", element: <Dashboard />, perms: ["dashboard.view"] },
  { path: "/branches", element: <Branches />, perms: ["branches.view"] },
  { path: "/students", element: <Students />, perms: ["students.view"] },
  { path: "/guardians", element: <Guardians />, perms: ["guardians.view"] },
  { path: "/classes", element: <Classes />, perms: ["classes.view"] },
  { path: "/subjects", element: <Subjects />, perms: ["subjects.view"] },
  { path: "/grades", element: <Grades />, perms: ["grades.view"] },
  { path: "/report-card", element: <ReportCardSettings />, perms: ["grades.view"] },
  { path: "/attendance", element: <Attendance />, perms: ["attendance.view"] },
  { path: "/tahfidz", element: <Tahfidz />, perms: ["tahfidz.view"] },
  { path: "/teachers", element: <Teachers />, perms: ["teachers.view"] },
  { path: "/academic-year", element: <AcademicYear />, perms: ["academic_year.manage"] },
  { path: "/alumni", element: <Alumni />, perms: ["alumni.view"] },
  { path: "/discipline", element: <Discipline />, perms: ["discipline.view"] },
  { path: "/leave", element: <Leave />, perms: ["leave.view"] },
  { path: "/clinic", element: <Clinic />, perms: ["clinic.view"] },
  { path: "/visitors", element: <Visitors />, perms: ["visitors.view"] },
  { path: "/rooms", element: <Rooms />, perms: ["rooms.view"] },
  { path: "/inventory", element: <Inventory />, perms: ["inventory.view"] },
  { path: "/bills", element: <Bills />, perms: ["bills.view"] },
  { path: "/payments", element: <Payments />, perms: ["payments.view"] },
  { path: "/expenses", element: <Expenses />, perms: ["expenses.view"] },
  { path: "/savings", element: <Savings />, perms: ["savings.view"] },
  { path: "/pocket-money", element: <PocketMoney />, perms: ["pocket_money.view"] },
  { path: "/payroll", element: <Payroll />, perms: ["payroll.view"] },
  { path: "/notifications", element: <Notifications />, perms: ["notifications.view"] },
  { path: "/messages", element: <Messages />, perms: ["messages.view"] },
  { path: "/audit-log", element: <AuditLog />, perms: ["audit.view"] },
  { path: "/backup", element: <Backup />, perms: ["backup.manage"] },
  { path: "/data-protection", element: <DataProtection />, perms: ["privacy.manage"] },
  { path: "/settings", element: <Settings />, perms: ["settings.view"] },
  { path: "/users", element: <Users />, perms: ["users.view"] },
  { path: "/content/hero", element: <ManageHero />, perms: ["content_hero.view"] },
  { path: "/content/home", element: <ManageHomeContent />, perms: ["content_home.view"] },
  { path: "/content/gallery", element: <ManageGallery />, perms: ["content_gallery.view"] },
  { path: "/content/news", element: <ManageNews />, perms: ["content_news.view"] },
  { path: "/content/messages", element: <ContactMessages />, perms: ["content_messages.view"] },
  { path: "/content/programs", element: <ManagePrograms />, perms: ["content_programs.view"] },
  { path: "/content/registration", element: <ManageRegistrationInfo />, perms: ["content_registration.view"] },
  { path: "/registrations", element: <ManageRegistrations />, perms: ["registrations.view"] },
  { path: "/manage-tutorial", element: <ManageTutorial />, perms: ["developer.access"] },
  { path: "/developer", element: <Settings section="developer" />, perms: ["developer.access"] },
];

const guardianRoutes: { path: string; element: ReactNode; perm: Permission }[] = [
  { path: "/portal", element: <GuardianPortal />, perm: "guardian_portal.view" },
  { path: "/portal/child", element: <ChildProfile />, perm: "child_profile.view" },
  { path: "/portal/grades", element: <PortalGrades />, perm: "child_grades.view" },
  { path: "/portal/tahfidz", element: <PortalTahfidz />, perm: "child_tahfidz.view" },
  { path: "/portal/attendance", element: <PortalAttendance />, perm: "child_attendance.view" },
  { path: "/portal/discipline", element: <PortalDiscipline />, perm: "child_discipline.view" },
  { path: "/portal/leave", element: <PortalLeave />, perm: "child_leave.view" },
  { path: "/portal/bills", element: <PortalBills />, perm: "child_bills.view" },
  { path: "/portal/savings", element: <PortalSavings />, perm: "child_savings.view" },
  { path: "/portal/pocket-money", element: <PortalPocketMoney />, perm: "child_pocket_money.view" },
  { path: "/portal/messages", element: <PortalMessages />, perm: "guardian_messages.view" },
  { path: "/portal/visits", element: <PortalVisits />, perm: "guardian_visits.view" },
  { path: "/portal/notifications", element: <PortalNotifications />, perm: "guardian_portal.view" },
  { path: "/portal/privacy", element: <PortalPrivacy />, perm: "guardian_privacy.view" },
];

const App = () => (
  <QueryClientProvider client={queryClient}>
    <MaintenanceProvider>
      <ThemeColorProvider>
        <LogoProvider>
          <BranchProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <ForcePasswordChange />
              <BrowserRouter>
                <ScrollToTop />
                <RouteBoundary>
                  <Routes>
                    {/* Public routes with shared navbar + footer */}
                    <Route element={<PublicLayout />}>
                      <Route path="/" element={<Index />} />
                      <Route path="/gallery" element={<Gallery />} />
                      <Route path="/news" element={<News />} />
                      <Route path="/news/:id" element={<NewsDetail />} />
                      <Route path="/registration" element={<Registration />} />
                      <Route path="/registration/form" element={<RegistrationForm />} />
                      <Route path="/tutorial" element={<Tutorial />} />
                      <Route path="/privacy" element={<PrivacyPolicy />} />
                      <Route path="*" element={<NotFound />} />
                    </Route>

                    {/* Auth routes (no shared layout) */}
                    <Route path="/login" element={<Login />} />
                    <Route path="/login/admin" element={<AdminLogin />} />

                    {/* Admin dashboard routes (requires admin-level role) */}
                    <Route element={<AdminRoute><DashboardLayout /></AdminRoute>}>
                      {adminRoutes.map((r) => (
                        <Route key={r.path} path={r.path} element={<ProtectedRoute requiredPermissions={r.perms}>{r.element}</ProtectedRoute>} />
                      ))}
                    </Route>

                    {/* Guardian portal routes */}
                    <Route element={<GuardianRoute><GuardianLayout /></GuardianRoute>}>
                      {guardianRoutes.map((r) => (
                        <Route key={r.path} path={r.path} element={<ProtectedRoute requiredPermissions={[r.perm]}>{r.element}</ProtectedRoute>} />
                      ))}
                    </Route>

                    {/* Student portal routes */}
                    <Route element={<ProtectedRoute allowedRoles={["student"]}><StudentLayout /></ProtectedRoute>}>
                      <Route path="/student" element={<StudentPortal />} />
                      <Route path="/student/profile" element={<StudentProfile />} />
                      <Route path="/student/schedule" element={<StudentSchedule />} />
                      <Route path="/student/grades" element={<StudentGrades />} />
                      <Route path="/student/tahfidz" element={<PortalTahfidz heading="Hafalan Saya" />} />
                      <Route path="/student/attendance" element={<StudentAttendance />} />
                      <Route path="/student/bills" element={<StudentBills />} />
                      <Route path="/student/savings" element={<StudentSavings />} />
                    </Route>

                  </Routes>
                </RouteBoundary>
              </BrowserRouter>
            </TooltipProvider>
          </BranchProvider>
        </LogoProvider>
      </ThemeColorProvider>
    </MaintenanceProvider>
  </QueryClientProvider>
);

export default App;
