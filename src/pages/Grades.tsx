import { currentSemester, semesterOptions } from "@/lib/semesters";
import { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Plus, MoreHorizontal, ChevronLeft, ChevronRight,
  Pencil, Filter, Users, Award, TrendingUp, GraduationCap,
  X, Download, Share2, Eye, BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { Row } from "@/components/CrudPage";
import { diffRecords, useAudit } from "@/lib/audit";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { useStore } from "@/lib/store";
import { gradeStore, type GradeEntry } from "@/data/schoolData";
import { studentStore } from "@/data/studentStore";

type BadgeVariant = BadgeProps["variant"];
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { usePagination } from "@/hooks/use-list-controls";
import { Paginator } from "@/components/data/ListControls";
import { createPortal } from "react-dom";




const examTypes = ["Tugas", "UTS", "UAS", "Praktik"];

const gradeColorBadge = (grade: string) => {
  if (grade === "A+" || grade === "A") return "default";
  if (grade.startsWith("A")) return "secondary";
  if (grade.startsWith("B")) return "outline";
  return "destructive" as const;
};

const scoreColor = (score: number) => {
  if (score >= 90) return "text-green-600";
  if (score >= 80) return "text-primary";
  if (score >= 70) return "text-amber-600";
  return "text-destructive";
};

const scoreBarColor = (score: number) => {
  if (score >= 90) return "bg-green-500";
  if (score >= 80) return "bg-primary";
  if (score >= 70) return "bg-amber-500";
  return "bg-destructive";
};

interface StudentSummary {
  studentId: string;
  student: string;
  class: string;
  dormitory: string;
  grades: GradeEntry[];
  avg: number;
  highest: number;
  lowest: number;
  subjectCount: number;
  lastModifiedBy: string;
  lastModifiedAt: string;
}

// ─── Semester Slide Selector ───
function SemesterSlider({
  semesters,
  selected,
  onChange,
  dataCountBySemester,
}: {
  semesters: string[];
  selected: string;
  onChange: (s: string) => void;
  dataCountBySemester: Record<string, number>;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollTo = (dir: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: dir === "left" ? -200 : 200, behavior: "smooth" });
    }
  };

  return (
    <div className="relative flex items-center gap-1">
      <button
        onClick={() => scrollTo("left")}
        className="shrink-0 p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div
        ref={scrollRef}
        className="flex items-center gap-2 overflow-x-auto scrollbar-hide py-1 px-1"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {semesters.map((sem) => {
          const isActive = sem === selected;
          const count = dataCountBySemester[sem] || 0;
          return (
            <motion.button
              key={sem}
              onClick={() => onChange(sem)}
              className={cn(
                "relative shrink-0 flex flex-col items-center gap-0.5 px-5 py-2.5 rounded-xl text-sm font-medium transition-all border",
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-md"
                  : count > 0
                    ? "bg-card text-foreground border-border hover:border-primary/50 hover:bg-primary/5"
                    : "bg-muted/30 text-muted-foreground border-transparent"
              )}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="whitespace-nowrap text-xs font-semibold">{sem}</span>
              <span className={cn("text-[10px]", isActive ? "text-primary-foreground/70" : "text-muted-foreground")}>
                {count} santri
              </span>
              {isActive && (
                <motion.div
                  layoutId="semester-indicator"
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-1 rounded-full bg-primary-foreground/50"
                />
              )}
            </motion.button>
          );
        })}
      </div>
      <button
        onClick={() => scrollTo("right")}
        className="shrink-0 p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

// ─── Command Search ───
function CommandSearch({
  students,
  onSelect,
}: {
  students: StudentSummary[];
  onSelect: (s: StudentSummary) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const results = useMemo(() => {
    if (!query) return students.slice(0, 8);
    const q = query.toLowerCase();
    return students.filter(
      (s) =>
        s.student.toLowerCase().includes(q) ||
        s.class.toLowerCase().includes(q) ||
        s.dormitory.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [students, query]);

  return (
    <>
      <button
        onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 100); }}
        className="flex items-center gap-3 w-full sm:w-96 rounded-xl border border-input bg-card px-4 py-2.5 text-sm text-muted-foreground hover:border-primary/50 hover:bg-primary/5 transition-all group"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left">Cari santri, kelas, asrama...</span>
        <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      {open && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-start justify-center pt-[15vh] bg-black/60 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          >
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="bg-card border rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden"
            >
              <div className="flex items-center gap-3 px-4 py-3 border-b">
                <Search className="h-5 w-5 text-muted-foreground shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari santri, kelas, asrama..."
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  autoFocus
                />
                <button onClick={() => setOpen(false)} className="p-1 rounded-md hover:bg-muted">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto py-2">
                {results.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">Tidak ada hasil ditemukan</div>
                ) : (
                  results.map((s) => (
                    <button
                      key={s.studentId}
                      onClick={() => { onSelect(s); setOpen(false); setQuery(""); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-primary/5 transition-colors text-left"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                        {s.student.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{s.student}</p>
                        <p className="text-xs text-muted-foreground">{s.class} • {s.dormitory}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={cn("text-sm font-bold", scoreColor(s.avg))}>{s.avg}</span>
                        <p className="text-[10px] text-muted-foreground">{s.subjectCount} mapel</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div className="border-t px-4 py-2 flex items-center gap-4 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">↑↓</kbd> Navigasi</span>
                <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">Enter</kbd> Pilih</span>
                <span className="flex items-center gap-1"><kbd className="rounded border bg-muted px-1">Esc</kbd> Tutup</span>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

// ─── Student Detail Modal (semester-aware) ───
function StudentDetailModal({
  summary,
  activeSemester,
  allGrades,
  allSemesters,
  onClose,
  onEdit,
}: {
  summary: StudentSummary;
  activeSemester: string;
  allGrades: GradeEntry[];
  allSemesters: string[];
  onClose: () => void;
  onEdit: (g: GradeEntry) => void;
  onDelete: (g: GradeEntry) => void;
}) {
  const { toast } = useToast();

  // Get all grades for this student
  const studentAllGrades = useMemo(() =>
    allGrades.filter((g) => g.studentId === summary.studentId),
    [allGrades, summary.studentId]
  );

  // Available semesters for this student
  const studentSemesters = useMemo(() => {
    const sems = [...new Set(studentAllGrades.map((g) => g.semester))];
    return allSemesters.filter((s) => sems.includes(s));
  }, [allSemesters, studentAllGrades]);

  const [modalSemester, setModalSemester] = useState(activeSemester);

  // Grades for selected semester
  const semesterGrades = useMemo(() =>
    studentAllGrades.filter((g) => g.semester === modalSemester),
    [studentAllGrades, modalSemester]
  );

  // Group grades by subject
  const subjectGroups = useMemo(() => {
    const map = new Map<string, GradeEntry[]>();
    semesterGrades.forEach((g) => {
      if (!map.has(g.subject)) map.set(g.subject, []);
      map.get(g.subject)!.push(g);
    });
    return Array.from(map.entries()).map(([subject, grades]) => {
      const scores = grades.map((g) => g.score);
      const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
      return { subject, grades, avg };
    }).sort((a, b) => a.subject.localeCompare(b.subject));
  }, [semesterGrades]);

  const semesterAvg = subjectGroups.length > 0
    ? Math.round((subjectGroups.reduce((a, b) => a + b.avg, 0) / subjectGroups.length) * 10) / 10
    : 0;
  const semesterHighest = semesterGrades.length > 0 ? Math.max(...semesterGrades.map((g) => g.score)) : 0;
  const semesterLowest = semesterGrades.length > 0 ? Math.min(...semesterGrades.map((g) => g.score)) : 0;

  const handleDownload = () => {
    toast({ title: "Rapor sedang diunduh...", description: `Rapor ${summary.student} - ${modalSemester}` });
  };

  const handleShare = () => {
    const text = `Rapor ${summary.student} (${summary.class}) - Semester ${modalSemester} - Rata-rata: ${semesterAvg}`;
    if (navigator.share) {
      navigator.share({ title: "Rapor Santri", text });
    } else {
      navigator.clipboard.writeText(text);
      toast({ title: "Ringkasan rapor disalin ke clipboard" });
    }
  };

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-start justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.97 }}
          className="bg-card border rounded-2xl shadow-2xl w-full max-w-4xl my-8"
        >
          {/* Header */}
          <div className="flex items-start justify-between p-6 border-b">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10">
                <GraduationCap className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-foreground">{summary.student}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">{summary.class}</Badge>
                  <Badge variant="secondary" className="text-xs">{summary.dormitory}</Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-1" /> Unduh Rapor
              </Button>
              <Button size="sm" variant="outline" onClick={handleShare}>
                <Share2 className="h-4 w-4 mr-1" /> Bagikan
              </Button>
              <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors" aria-label="Tutup">
                <X className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Semester Slide inside modal */}
          <div className="px-6 pt-4 pb-2">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1" style={{ scrollbarWidth: "none" }}>
              {studentSemesters.map((sem) => {
                const isActive = sem === modalSemester;
                const count = studentAllGrades.filter((g) => g.semester === sem).length;
                return (
                  <button
                    key={sem}
                    onClick={() => setModalSemester(sem)}
                    className={cn(
                      "shrink-0 px-4 py-2 rounded-lg text-xs font-semibold transition-all border",
                      isActive
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/40 text-muted-foreground border-transparent hover:bg-muted"
                    )}
                  >
                    {sem}
                    <span className={cn("ml-1.5", isActive ? "text-primary-foreground/70" : "text-muted-foreground/60")}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-4 gap-3 px-6 pb-4">
            <div className="text-center bg-muted/20 rounded-xl py-3">
              <p className="text-2xl font-bold text-primary">{semesterAvg}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Rata-rata</p>
            </div>
            <div className="text-center bg-muted/20 rounded-xl py-3">
              <p className="text-2xl font-bold text-green-600">{semesterHighest}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Tertinggi</p>
            </div>
            <div className="text-center bg-muted/20 rounded-xl py-3">
              <p className="text-2xl font-bold text-amber-600">{semesterLowest}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Terendah</p>
            </div>
            <div className="text-center bg-muted/20 rounded-xl py-3">
              <p className="text-2xl font-bold text-foreground">{subjectGroups.length}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Mata Pelajaran</p>
            </div>
          </div>

          {/* Grades Table */}
          <div className="px-6 pb-6">
            {semesterGrades.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Belum ada data nilai untuk semester ini</p>
              </div>
            ) : (
              <div className="bg-card border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent bg-muted/30">
                      <TableHead className="text-xs font-semibold w-[180px]">Mata Pelajaran</TableHead>
                      {examTypes.map((type) => (
                        <TableHead key={type} className="text-xs font-semibold text-center">{type}</TableHead>
                      ))}
                      <TableHead className="text-xs font-semibold text-center">Rata-rata</TableHead>
                      <TableHead className="text-xs font-semibold text-center w-[60px]">Nilai</TableHead>
                      <TableHead className="text-xs w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subjectGroups.map(({ subject, grades, avg }) => {
                      const gradesByType: Record<string, GradeEntry | undefined> = {};
                      grades.forEach((g) => { gradesByType[g.type] = g; });
                      const finalGrade = avg >= 90 ? "A" : avg >= 85 ? "A-" : avg >= 80 ? "B+" : avg >= 75 ? "B" : avg >= 70 ? "B-" : avg >= 65 ? "C+" : "C";
                      return (
                        <TableRow key={subject}>
                          <TableCell className="text-sm font-medium">{subject}</TableCell>
                          {examTypes.map((type) => {
                            const entry = gradesByType[type];
                            return (
                              <TableCell key={type} className="text-center">
                                {entry ? (
                                  <span className={cn("text-sm font-semibold", scoreColor(entry.score))}>
                                    {entry.score}
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground/40">—</span>
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                                <div className={cn("h-full rounded-full", scoreBarColor(avg))} style={{ width: `${avg}%` }} />
                              </div>
                              <span className={cn("text-sm font-bold", scoreColor(avg))}>{avg}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={gradeColorBadge(finalGrade)} className="text-[10px]">{finalGrade}</Badge>
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button type="button" className="p-1 rounded hover:bg-muted" aria-label="Aksi nilai">
                                  <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {grades.map((g) => (
                                  <DropdownMenuItem key={g.id} onClick={() => onEdit(g)}>
                                    <Pencil className="h-3.5 w-3.5 mr-2" /> Edit {g.type} - {g.subject}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Legend */}
            <div className="flex items-center gap-4 mt-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> ≥ 90 (Sangat Baik)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary" /> ≥ 80 (Baik)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> ≥ 70 (Cukup)</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-destructive" /> &lt; 70 (Kurang)</span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

// ─── Main Grades Page ───
const Grades = () => {
  const { toast } = useToast();
  const audit = useAudit();
  const { user } = useAuth();
  const { scope } = useBranch();
  const allGrades = useStore(gradeStore);
  const setData = gradeStore.set;
  // Branch scope: grades follow the student's branch.
  const students = useStore(studentStore);
  const branchOf = (name: string) => students.find((s) => s.name === name)?.branch ?? "";
  // Linked by NIS; the name is only a fallback for rows saved before NIS was stored.
  const data = useMemo(
    () => scope(allGrades, (g) => (students.find((s) => s.nis === g.nis) ?? students.find((s) => s.name === g.student))?.branch),
    [allGrades, scope, students],
  );
  const allSemesters = useMemo(() => semesterOptions(allGrades.map((g) => g.semester)), [allGrades]);
  const latestWithData = useMemo(() => [...allSemesters].reverse().find((sem) => data.some((g) => g.semester === sem)), [allSemesters, data]);
  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedDormitory, setSelectedDormitory] = useState("all");
  const [pickedSemester, setSelectedSemester] = useState<string | null>(null);
  const selectedSemester = pickedSemester ?? latestWithData ?? currentSemester();
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedPredikat, setSelectedPredikat] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editItem, setEditItem] = useState<GradeEntry | null>(null);
  const [deleteItem, setDeleteItem] = useState<GradeEntry | null>(null);
  const [formData, setFormData] = useState<Row>({});
  const [selectedStudent, setSelectedStudent] = useState<StudentSummary | null>(null);

  const classes = [...new Set(data.map((g) => g.class))].sort();
  const dormitories = [...new Set(data.map((g) => g.dormitory))].sort();
  const subjects = [...new Set(data.map((g) => g.subject))].sort();

  // Count students per semester
  const dataCountBySemester = useMemo(() => {
    const map: Record<string, number> = {};
    allSemesters.forEach((sem) => {
      const studentIds = new Set(data.filter((g) => g.semester === sem).map((g) => g.studentId));
      map[sem] = studentIds.size;
    });
    return map;
  }, [data, allSemesters]);

  const filtered = useMemo(() => {
    let result = data.filter((g) => g.semester === selectedSemester);
    if (selectedClass !== "all") result = result.filter((g) => g.class === selectedClass);
    if (selectedDormitory !== "all") result = result.filter((g) => g.dormitory === selectedDormitory);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((g) => g.student.toLowerCase().includes(q) || g.subject.toLowerCase().includes(q));
    }
    if (selectedSubject !== "all") result = result.filter((g) => g.subject === selectedSubject);
    return result;
  }, [data, selectedClass, selectedDormitory, selectedSemester, search, selectedSubject]);

  const studentSummaries = useMemo((): StudentSummary[] => {
    const map = new Map<string, GradeEntry[]>();
    filtered.forEach((g) => {
      if (!map.has(g.studentId)) map.set(g.studentId, []);
      map.get(g.studentId)!.push(g);
    });
    return Array.from(map.entries()).map(([studentId, grades]) => {
      const scores = grades.map((g) => g.score);
      const uniqueSubjects = new Set(grades.map((g) => g.subject));
      // Pick the most recent modifier from grades
      const operators = ["Ust. Ahmad Syafii", "Admin Pusat", "Ustz. Fatimah", "Ust. Ibrahim", "Ust. Hasan"];
      const opIdx = Math.abs(studentId.charCodeAt(studentId.length - 1)) % operators.length;
      return {
        studentId,
        student: grades[0].student,
        class: grades[0].class,
        dormitory: grades[0].dormitory,
        grades,
        avg: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
        highest: Math.max(...scores),
        lowest: Math.min(...scores),
        subjectCount: uniqueSubjects.size,
        lastModifiedBy: grades[0].lastModifiedBy || operators[opIdx],
        lastModifiedAt: grades[0].lastModifiedAt || "2026-03-10 14:30",
      };
    }).sort((a, b) => b.avg - a.avg);
  }, [filtered]);

  const totalStudents = studentSummaries.length;
  const overallAvg = totalStudents > 0 ? (studentSummaries.reduce((a, b) => a + b.avg, 0) / totalStudents).toFixed(1) : "0";
  const topStudent = studentSummaries[0];

  const predikatOf = (avg: number) => (avg >= 90 ? "Sangat Baik" : avg >= 80 ? "Baik" : avg >= 70 ? "Cukup" : "Kurang");
  const shownSummaries = selectedPredikat === "all" ? studentSummaries : studentSummaries.filter((x) => predikatOf(x.avg) === selectedPredikat);
  const pager = usePagination(shownSummaries);
  const paginatedStudents = pager.pageRows;
  const page = pager.page;
  const currentPageSize = pager.pageSize;
  const setPage = pager.setPage;

  const formFields = [
    { key: "student", label: "Santri", type: "text" as const, placeholder: "Nama santri" },
    { key: "studentId", label: "ID Santri", type: "text" as const, placeholder: "S001" },
    { key: "class", label: "Kelas", type: "select" as const, options: classes.map((c) => ({ value: c, label: c })) },
    { key: "dormitory", label: "Asrama", type: "select" as const, options: dormitories.map((d) => ({ value: d, label: d })) },
    { key: "subject", label: "Mata Pelajaran", type: "select" as const, options: subjects.map((s) => ({ value: s, label: s })) },
    { key: "semester", label: "Semester", type: "select" as const, options: allSemesters.map((s) => ({ value: s, label: s })) },
    { key: "type", label: "Jenis Ujian", type: "select" as const, options: examTypes.map((t) => ({ value: t, label: t })) },
    { key: "score", label: "Skor", type: "number" as const, placeholder: "85" },
    { key: "grade", label: "Nilai Huruf", type: "select" as const, options: ["A+","A","A-","B+","B","B-","C+","C"].map((g) => ({ value: g, label: g })) },
  ];

  const openAdd = () => {
    setEditItem(null);
    const defaults: Row = {};
    formFields.forEach((f) => { defaults[f.key] = ""; });
    defaults.semester = selectedSemester;
    setFormData(defaults);
    setDialogOpen(true);
  };

  const openEdit = (item: GradeEntry) => {
    setEditItem(item);
    setFormData({ ...item });
    setDialogOpen(true);
    setSelectedStudent(null);
  };

  const openDelete = (item: GradeEntry) => {
    setDeleteItem(item);
    setDeleteOpen(true);
  };

  const handleSave = () => {
    if (editItem) {
      const stamp = { lastModifiedBy: user?.name ?? "-", lastModifiedAt: new Date().toISOString().slice(0, 16).replace("T", " ") };
      const next = { ...editItem, ...formData, score: Number(formData.score), ...stamp } as GradeEntry;
      setData((prev) => prev.map((item) => item.id === editItem.id ? next : item));
      const d = diffRecords({ ...editItem }, { ...next, lastModifiedBy: editItem.lastModifiedBy, lastModifiedAt: editItem.lastModifiedAt });
      if (d.changed.length) {
        audit({ module: "Nilai", action: "update", recordId: editItem.id, summary: `Nilai ${editItem.type} ${editItem.subject} ${editItem.student}: ${d.changed.map((k) => `${k} ${String(d.before[k])} → ${String(d.after[k])}`).join(", ")}`, before: d.before, after: d.after, branch: branchOf(editItem.student) });
      }
      toast({ title: "Nilai berhasil diperbarui", description: "Perubahan tercatat di log audit." });
    } else {
      const newItem: GradeEntry = { ...formData, id: `G-${Date.now()}`, score: Number(formData.score), lastModifiedBy: user?.name ?? "-", lastModifiedAt: new Date().toISOString().slice(0, 16).replace("T", " ") } as GradeEntry;
      setData((prev) => [newItem, ...prev]);
      audit({ module: "Nilai", action: "create", recordId: newItem.id, summary: `Nilai ${newItem.type} ${newItem.subject} ${newItem.student} = ${newItem.score}`, after: { ...newItem }, branch: branchOf(newItem.student) });
      toast({ title: "Nilai berhasil ditambahkan" });
    }
    setDialogOpen(false);
  };

  const handleDelete = () => {
    if (deleteItem) {
      setData((prev) => prev.filter((item) => item.id !== deleteItem.id));
      audit({ module: "Nilai", action: "delete", recordId: deleteItem.id, summary: `Nilai ${deleteItem.type} ${deleteItem.subject} ${deleteItem.student} (${deleteItem.score}) dihapus`, before: { ...deleteItem }, branch: branchOf(deleteItem.student) });
      toast({ title: "Nilai berhasil dihapus" });
    }
    setDeleteOpen(false);
  };

  const resetFilters = () => {
    setSelectedClass("all");
    setSelectedDormitory("all");
    setSearch("");
    setPage(1);
  };

  const hasActiveFilters = selectedClass !== "all" || selectedDormitory !== "all" || search;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      {/* Header with Command Search */}
      <div className="mb-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-lg font-bold text-foreground">Nilai / Grades</h1>
            <p className="text-sm text-muted-foreground">Kelola nilai santri per semester — klik nama untuk rapor lengkap</p>
          </div>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4 mr-1" /> Tambah Nilai
          </Button>
        </div>

        {/* Command Search Bar */}
        <CommandSearch students={studentSummaries} onSelect={(s) => setSelectedStudent(s)} />
      </div>

      {/* Semester Slide Selector */}
      <div className="mb-5 bg-card border rounded-xl p-3 shadow-card">
        <div className="flex items-center gap-2 mb-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <span className="text-xs font-semibold text-foreground">Pilih Semester</span>
        </div>
        <SemesterSlider
          semesters={allSemesters}
          selected={selectedSemester}
          onChange={(s) => { setSelectedSemester(s); setPage(1); }}
          dataCountBySemester={dataCountBySemester}
        />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-xs text-muted-foreground">Total Santri</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{totalStudents}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp className="h-4 w-4 text-green-600" />
            <span className="text-xs text-muted-foreground">Rata-rata</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{overallAvg}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Award className="h-4 w-4 text-amber-500" />
            <span className="text-xs text-muted-foreground">Nilai Terbaik</span>
          </div>
          <p className="text-2xl font-bold text-foreground truncate">{topStudent?.student || "-"}</p>
          <p className="text-xs text-muted-foreground">Avg: {topStudent?.avg || 0}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <GraduationCap className="h-4 w-4 text-blue-600" />
            <span className="text-xs text-muted-foreground">Total Entri Nilai</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{filtered.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <Select value={selectedClass} onValueChange={(v) => { setSelectedClass(v); setPage(1); }}>
          <SelectTrigger className="h-8 w-auto min-w-[100px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kelas</SelectItem>
            {classes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={selectedDormitory} onValueChange={(v) => { setSelectedDormitory(v); setPage(1); }}>
          <SelectTrigger className="h-8 w-auto min-w-[110px] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Asrama</SelectItem>
            {dormitories.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="h-8 w-auto min-w-[110px] text-xs" aria-label="Mata pelajaran"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Mapel</SelectItem>
            {subjects.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={selectedPredikat} onValueChange={setSelectedPredikat}>
          <SelectTrigger className="h-8 w-auto min-w-[110px] text-xs" aria-label="Predikat"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Predikat</SelectItem>
            {["Sangat Baik", "Baik", "Cukup", "Kurang"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
          </SelectContent>
        </Select>
        {(hasActiveFilters || selectedSubject !== "all" || selectedPredikat !== "all") && (
          <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => { resetFilters(); setSelectedSubject("all"); setSelectedPredikat("all"); }}>
            Reset Filter
          </Button>
        )}
      </div>

      {/* Student List Table */}
      <div className="bg-card border rounded-xl shadow-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs w-10">#</TableHead>
              <TableHead className="text-xs">Nama Santri</TableHead>
              <TableHead className="text-xs">Kelas</TableHead>
              <TableHead className="text-xs">Asrama</TableHead>
              <TableHead className="text-xs text-center">Mapel</TableHead>
              <TableHead className="text-xs text-center">Rata-rata</TableHead>
              <TableHead className="text-xs text-center">Tertinggi</TableHead>
              <TableHead className="text-xs text-center">Terendah</TableHead>
              <TableHead className="text-xs text-center">Predikat</TableHead>
              <TableHead className="text-xs">Diubah Oleh</TableHead>
              <TableHead className="text-xs w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedStudents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center text-sm text-muted-foreground py-8">
                  Tidak ada data nilai untuk semester ini
                </TableCell>
              </TableRow>
            ) : (
              paginatedStudents.map((s, idx) => {
                const predikat = s.avg >= 90 ? "Sangat Baik" : s.avg >= 80 ? "Baik" : s.avg >= 70 ? "Cukup" : "Kurang";
                const predikatColor: BadgeVariant = s.avg >= 90 ? "default" : s.avg >= 80 ? "secondary" : s.avg >= 70 ? "outline" : "destructive";
                return (
                  <TableRow
                    key={s.studentId}
                    className="cursor-pointer hover:bg-primary/5 transition-colors"
                    onClick={() => setSelectedStudent(s)}
                  >
                    <TableCell className="text-sm text-muted-foreground">{(page - 1) * currentPageSize + idx + 1}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                          {s.student.charAt(0)}
                        </div>
                        <span className="text-sm font-medium text-foreground">{s.student}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{s.class}</TableCell>
                    <TableCell className="text-sm">{s.dormitory}</TableCell>
                    <TableCell className="text-center text-sm">{s.subjectCount}</TableCell>
                    <TableCell className="text-center">
                      <span className={cn("text-sm font-bold", scoreColor(s.avg))}>{s.avg}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-sm font-semibold text-green-600">{s.highest}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-sm font-semibold text-amber-600">{s.lowest}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={predikatColor} className="text-[10px]">{predikat}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{s.lastModifiedBy}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); setSelectedStudent(s); }}>
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        <Paginator state={pager} unit="santri" />
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <StudentDetailModal
          summary={selectedStudent}
          activeSemester={selectedSemester}
          allGrades={data}
          allSemesters={allSemesters}
          onClose={() => { setSelectedStudent(null); document.body.style.overflow = ""; }}
          onEdit={openEdit}
          onDelete={openDelete}
        />
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Nilai" : "Tambah Nilai Baru"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            {formFields.map((field) => {
              const value = formData[field.key] ?? "";
              return (
                <div key={field.key} className={cn("space-y-2", field.key === "student" && "col-span-2")}>
                  <Label className="text-xs">{field.label}</Label>
                  {field.type === "select" ? (
                    <Select value={String(value)} onValueChange={(v) => setFormData((p) => ({ ...p, [field.key]: v }))}>
                      <SelectTrigger><SelectValue placeholder="Pilih..." /></SelectTrigger>
                      <SelectContent>
                        {field.options?.map((opt) => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={field.type}
                      value={value}
                      onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Nilai</AlertDialogTitle>
            <AlertDialogDescription>Apakah Anda yakin ingin menghapus nilai ini? Tindakan ini tidak dapat dibatalkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
};

export default Grades;
