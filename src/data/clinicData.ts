import { createStore } from "@/lib/store";
import { dayOffset } from "@/lib/dates";

export type ClinicDisposition = "Rawat Jalan" | "Istirahat di Asrama" | "Rawat di Klinik" | "Rujuk RS";

export interface ClinicVisit {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  nis: string;
  student: string;
  branch: string;
  complaint: string;
  temperature: string;
  diagnosis: string;
  treatment: string;
  medicine: string;
  disposition: ClinicDisposition;
  /** Days excused from activities, starting on `date`. 0 = no sick leave. */
  restDays: number;
  handledBy: string;
  guardianNotified: boolean;
}

const seed: ClinicVisit[] = [
  { id: "KLN-001", date: dayOffset(0), time: "07:15", nis: "2024026", student: "Hasan Basri", branch: "Pusat", complaint: "Demam dan pusing sejak malam",
    temperature: "38.4", diagnosis: "Febris (suspek ISPA)", treatment: "Kompres, istirahat", medicine: "Paracetamol 500mg 3x1",
    disposition: "Istirahat di Asrama", restDays: 2, handledBy: "Ns. Fitriani", guardianNotified: true },
  { id: "KLN-002", date: dayOffset(-1), time: "20:30", nis: "2024002", student: "Siti Aisyah", branch: "Pusat", complaint: "Nyeri perut",
    temperature: "36.8", diagnosis: "Dispepsia", treatment: "Edukasi pola makan", medicine: "Antasida 3x1",
    disposition: "Rawat Jalan", restDays: 0, handledBy: "Ns. Fitriani", guardianNotified: false },
  { id: "KLN-003", date: dayOffset(-2), time: "10:00", nis: "2024015", student: "Maryam Azzahra", branch: "Pusat", complaint: "Batuk pilek",
    temperature: "37.6", diagnosis: "Common cold", treatment: "Istirahat, banyak minum", medicine: "Obat batuk sirup 3x1",
    disposition: "Istirahat di Asrama", restDays: 3, handledBy: "dr. Rahmi", guardianNotified: true },
  { id: "KLN-004", date: dayOffset(-3), time: "14:20", nis: "2024003", student: "Muhammad Rizki", branch: "Cabang 1", complaint: "Luka di lutut setelah olahraga",
    temperature: "36.5", diagnosis: "Vulnus ekskoriasi", treatment: "Pembersihan & perban", medicine: "Povidone iodine",
    disposition: "Rawat Jalan", restDays: 0, handledBy: "Ns. Dewi", guardianNotified: false },
  { id: "KLN-005", date: dayOffset(-4), time: "02:10", nis: "2024018", student: "Raffi Ananda", branch: "Cabang 4", complaint: "Sesak napas",
    temperature: "37.2", diagnosis: "Asma eksaserbasi", treatment: "Nebulisasi, observasi", medicine: "Salbutamol",
    disposition: "Rujuk RS", restDays: 4, handledBy: "dr. Hendra", guardianNotified: true },
  { id: "KLN-006", date: dayOffset(-6), time: "08:00", nis: "2024031", student: "Muhammad Azzam Ridwan", branch: "Pusat", complaint: "Sakit kepala",
    temperature: "37.0", diagnosis: "Tension headache", treatment: "Istirahat", medicine: "Paracetamol 500mg",
    disposition: "Istirahat di Asrama", restDays: 1, handledBy: "Ns. Fitriani", guardianNotified: true },
];

export const clinicStore = createStore<ClinicVisit[]>("clinic_visits", seed);

/** Clinic visit that excuses the student on the given date (drives "Sakit" in attendance). */
export function clinicCoverFor(visits: ClinicVisit[], studentName: string, date: string): ClinicVisit | undefined {
  return visits.find((v) => {
    if (v.student !== studentName || v.restDays <= 0) return false;
    const start = new Date(`${v.date}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + v.restDays - 1);
    const d = new Date(`${date}T00:00:00`);
    return d >= start && d <= end;
  });
}
