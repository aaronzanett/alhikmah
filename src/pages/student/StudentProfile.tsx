import { motion } from "framer-motion";
import { User, Phone, Mail, MapPin, BookOpen, Calendar, Award } from "lucide-react";
import { usePortalSummary } from "@/hooks/use-portal-data";
import { useAuth } from "@/contexts/AuthContext";

const StudentProfile = () => {
  const summary = usePortalSummary();
  const child = summary.child;
  const { user } = useAuth();
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">Profil Saya</h2>

      {/* Profile Card */}
      <div className="bg-card border rounded-xl p-6">
        <div className="flex items-center gap-5 mb-6">
          <div className="h-20 w-20 rounded-2xl gradient-primary flex items-center justify-center text-primary-foreground text-2xl font-bold">
            {summary.initials}
          </div>
          <div>
            <h3 className="text-lg font-bold text-foreground">{child?.name ?? "-"}</h3>
            <p className="text-sm text-muted-foreground">NIS: {child?.nis ?? "-"}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-full">Kelas {child?.class ?? "-"}</span>
              <span className="text-xs bg-green-100 text-green-700 font-medium px-2 py-0.5 rounded-full">{child?.status ?? "-"}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          {[
            { label: "Tahun Ajaran", value: child?.academicYear ?? "-", icon: Calendar },
            { label: "Cabang", value: summary.branchName, icon: MapPin },
            { label: "Tahun Masuk", value: child?.year ?? "-", icon: BookOpen },
            { label: "Jenis Kelamin", value: child?.gender === "P" ? "Perempuan" : child?.gender === "L" ? "Laki-laki" : "-", icon: Award },
          ].map((item) => (
            <div key={item.label} className="flex gap-3 p-3 rounded-lg bg-muted/50">
              <item.icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] text-muted-foreground">{item.label}</p>
                <p className="font-medium text-foreground">{item.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Academic Info */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Informasi Akademik</h3>
        <div className="space-y-3">
          {[
            { label: "Wali Kelas", value: summary.homeroomTeacher },
            { label: "Pembimbing Tahfidz", value: summary.tahfidzUstadz },
            { label: "Kamar Asrama", value: child?.room ?? "-" },
            { label: "Hafalan Saat Ini", value: `${summary.hafalan} Juz` },
            
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
              <span className="text-muted-foreground">{item.label}</span>
              <span className="font-medium text-foreground text-right">{item.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Achievements */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Prestasi</h3>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Belum ada prestasi yang tercatat.</p>
        </div>
      </div>

      {/* Guardian Info */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Data Wali Santri</h3>
        <div className="space-y-3">
          {[
            { label: "Nama", value: user?.role === "guardian" ? user.name : "Lihat data di kantor pesantren", icon: User },
            { label: "No. Telepon", value: "Belum diisi", icon: Phone },
            { label: "Email", value: user?.role === "guardian" ? user.email : "Belum diisi", icon: Mail },
            { label: "Alamat", value: "Belum diisi", icon: MapPin },
          ].map((item) => (
            <div key={item.label} className="flex gap-3 py-2 border-b last:border-0 text-sm items-center">
              <item.icon className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground w-28 shrink-0">{item.label}</span>
              <span className="font-medium text-foreground">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default StudentProfile;
