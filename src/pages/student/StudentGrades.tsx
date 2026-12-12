import { useState } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Award, BookOpen, Download, FileText, GraduationCap } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateReportPdf } from "@/lib/generateReportPdf";
import { DataList } from "@/components/kit";
import { usePortalGrades } from "@/hooks/use-portal-data";
import { useChild } from "@/hooks/use-child";



const getGradeColor = (grade: string) => {
  if (grade.startsWith("A")) return "bg-green-100 text-green-700";
  if (grade.startsWith("B")) return "bg-blue-100 text-blue-700";
  return "bg-amber-100 text-amber-700";
};

const getScoreColor = (score: number) => {
  if (score >= 90) return "text-green-600";
  if (score >= 80) return "text-blue-600";
  return "text-amber-600";
};

const StudentGrades = () => {
  const { semesters, data: semesterData } = usePortalGrades();
  const { child } = useChild();
  const [picked, setSelectedSemester] = useState<string | null>(null);
  const selectedSemester = picked && semesterData[picked] ? picked : semesters[semesters.length - 1];
  const [showReport, setShowReport] = useState(false);
  const data = semesterData[selectedSemester];
  if (!data) {
    return <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Belum ada nilai yang tercatat.</p>;
  }
  const subjects = data.subjects;
  const avg = (subjects.reduce((a, b) => a + b.score, 0) / subjects.length).toFixed(1);
  const highest = Math.max(...subjects.map(s => s.score));
  const lowest = Math.min(...subjects.map(s => s.score));
  const hafalanPct = Math.round((data.hafalan / 30) * 100);

  const handleDownloadPdf = () => {
    generateReportPdf({
      studentName: child?.name ?? "-",
      nis: child?.nis ?? "-",
      kelas: child?.class ?? "-",
      semester: selectedSemester,
      subjects,
      avg,
      rank: data.rank,
      totalClass: data.totalClass,
      hafalan: data.hafalan,
    });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-foreground">Nilai Saya</h2>
        <Button size="sm" variant="outline" onClick={() => setShowReport(true)} className="gap-1.5 text-xs">
          <FileText className="h-3.5 w-3.5" />
          Lihat Rapor
        </Button>
      </div>

      {/* Semester Selector */}
      <Select value={selectedSemester} onValueChange={setSelectedSemester}>
        <SelectTrigger className="w-full rounded-xl bg-card border h-12 text-sm font-medium">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent>
          {semesters.map(s => (
            <SelectItem key={s} value={s} className="text-sm">
              Semester {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Rata-rata", value: avg, icon: TrendingUp, color: "text-primary" },
          { label: "Tertinggi", value: highest.toString(), icon: Award, color: "text-green-600" },
          { label: "Terendah", value: lowest.toString(), icon: BookOpen, color: "text-amber-600" },
        ].map((s) => (
          <div key={s.label} className="bg-card border rounded-xl p-4 text-center">
            <s.icon className={`h-4 w-4 mx-auto mb-1.5 ${s.color}`} />
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Subject Grades */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b">
          <h3 className="text-sm font-semibold text-foreground">Nilai Per Mata Pelajaran</h3>
          <p className="text-xs text-muted-foreground">Semester {selectedSemester} · Kelas {child?.class ?? "-"}</p>
        </div>
        <DataList
          rows={subjects}
          unit="mapel"
          filter={{
            search: (s) => `${s.name} ${s.teacher}`,
            searchPlaceholder: "Cari mapel / pengajar...",
            filters: [
              { key: "grade", label: "Predikat", get: (s) => s.grade },
              { key: "band", label: "Rentang nilai", get: (s) => (s.score >= 90 ? "≥ 90" : s.score >= 80 ? "80–89" : s.score >= 70 ? "70–79" : "< 70") },
              { key: "teacher", label: "Pengajar", get: (s) => s.teacher },
            ],
          }}
          render={(sub) => (
            <div key={sub.name} className="flex items-center px-5 py-3.5 gap-4">
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{sub.name}</p>
                <p className="text-[10px] text-muted-foreground">{sub.teacher}</p>
              </div>
              <div className="w-24 hidden sm:block">
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-primary/60 transition-all" style={{ width: `${sub.score}%` }} />
                </div>
              </div>
              <p className={`text-base font-bold w-10 text-right ${getScoreColor(sub.score)}`}>{sub.score}</p>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md w-10 text-center ${getGradeColor(sub.grade)}`}>
                {sub.grade}
              </span>
            </div>
          )}
        />
      </div>

      {/* Hafalan Progress */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Progress Hafalan Al-Qur'an</h3>
        <div className="flex items-center gap-4 mb-3">
          <div className="flex-1">
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span>Hafalan saat ini</span>
              <span className="font-semibold text-primary">{data.hafalan} / 30 Juz</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div className="h-full rounded-full gradient-primary" style={{ width: `${hafalanPct}%` }} />
            </div>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-primary">{hafalanPct}%</p>
            <p className="text-[10px] text-muted-foreground">Selesai</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Target: Menyelesaikan {data.hafalanTarget} juz pada akhir semester
        </p>
      </div>

      {/* Ranking */}
      <div className="bg-card border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Peringkat Kelas</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center p-4 rounded-lg bg-muted/50">
            <p className="text-3xl font-bold text-primary">{data.rank}</p>
            <p className="text-xs text-muted-foreground mt-1">Peringkat di Kelas</p>
            <p className="text-[10px] text-muted-foreground">dari {data.totalClass} santri</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-muted/50">
            <p className="text-3xl font-bold text-blue-600">{data.parallel}</p>
            <p className="text-xs text-muted-foreground mt-1">Peringkat Paralel</p>
            <p className="text-[10px] text-muted-foreground">dari {data.totalParallel} santri</p>
          </div>
        </div>
      </div>

      {/* Report Card Modal */}
      <Dialog open={showReport} onOpenChange={setShowReport}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">Rapor Semester {selectedSemester}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted/30 rounded-xl p-4 space-y-1">
              <p className="text-sm font-semibold text-foreground">{child?.name ?? "-"}</p>
              <p className="text-xs text-muted-foreground">NIS: {child?.nis ?? "-"} · Kelas {child?.class ?? "-"} · Semester {selectedSemester}</p>
            </div>

            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="px-3 py-2 text-left font-semibold text-foreground">Mata Pelajaran</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">Tugas</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">UTS</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">UAS</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">Praktik</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">Rata-rata</th>
                    <th className="px-2 py-2 text-center font-semibold text-foreground">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {subjects.map(sub => (
                    <tr key={sub.name}>
                      <td className="px-3 py-2 font-medium text-foreground">{sub.name}</td>
                      <td className="px-2 py-2 text-center text-muted-foreground">{sub.tugas}</td>
                      <td className="px-2 py-2 text-center text-muted-foreground">{sub.uts}</td>
                      <td className="px-2 py-2 text-center text-muted-foreground">{sub.uas}</td>
                      <td className="px-2 py-2 text-center text-muted-foreground">{sub.praktik}</td>
                      <td className={`px-2 py-2 text-center font-bold ${getScoreColor(sub.score)}`}>{sub.score}</td>
                      <td className="px-2 py-2 text-center">
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${getGradeColor(sub.grade)}`}>{sub.grade}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/30 border-t font-semibold">
                    <td className="px-3 py-2 text-foreground" colSpan={5}>Rata-rata Keseluruhan</td>
                    <td className="px-2 py-2 text-center text-primary font-bold">{avg}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/30 rounded-xl p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Peringkat Kelas</p>
                <p className="text-2xl font-bold text-primary">{data.rank} <span className="text-xs font-normal text-muted-foreground">/ {data.totalClass}</span></p>
              </div>
              <div className="bg-muted/30 rounded-xl p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Hafalan</p>
                <p className="text-2xl font-bold text-primary">{data.hafalan} <span className="text-xs font-normal text-muted-foreground">/ 30 Juz</span></p>
              </div>
            </div>

            <Button className="w-full gap-2" onClick={handleDownloadPdf}>
              <Download className="h-4 w-4" />
              Download Rapor PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default StudentGrades;
