import { createStore } from "@/lib/store";
import { dateTimeOffset, dayOffset } from "@/lib/dates";

export interface VisitSchedule {
  id: string;
  branch: string;
  /** Which santri may be visited in this window. */
  audience: "Putra" | "Putri" | "Semua";
  day: string; // e.g. "Ahad"
  weeks: string; // e.g. "Minggu ke-1 & 3"
  startTime: string;
  endTime: string;
  quota: number;
  location: string;
  active: boolean;
}

export interface VisitBooking {
  id: string;
  date: string;
  scheduleId: string;
  slot: string;
  nis: string;
  student: string;
  branch: string;
  guardian: string;
  visitors: number;
  status: "Terjadwal" | "Hadir" | "Batal" | "Tidak Hadir";
}

export interface VisitorLog {
  id: string;
  name: string;
  /** Stored masked by default (UU PDP data minimisation). */
  idNumber: string;
  phone: string;
  relation: string;
  visiting: string;
  branch: string;
  purpose: string;
  checkIn: string;
  checkOut?: string | null;
  officer: string;
}

const schedules: VisitSchedule[] = [
  { id: "JDK-1", branch: "Pusat", audience: "Putra", day: "Ahad", weeks: "Minggu ke-1 & 3", startTime: "08:00", endTime: "12:00", quota: 40, location: "Aula Utama", active: true },
  { id: "JDK-2", branch: "Pusat", audience: "Putri", day: "Ahad", weeks: "Minggu ke-2 & 4", startTime: "08:00", endTime: "12:00", quota: 40, location: "Aula Putri", active: true },
  { id: "JDK-3", branch: "Cabang 1", audience: "Semua", day: "Sabtu", weeks: "Setiap minggu", startTime: "13:00", endTime: "16:00", quota: 25, location: "Ruang Tamu", active: true },
  { id: "JDK-4", branch: "Cabang 2", audience: "Semua", day: "Ahad", weeks: "Minggu ke-1", startTime: "09:00", endTime: "14:00", quota: 30, location: "Pendopo", active: true },
];

const bookings: VisitBooking[] = [
  { id: "BKG-1", date: dayOffset(2), scheduleId: "JDK-1", slot: "08:00–09:00", nis: "2024031", student: "Muhammad Azzam Ridwan", branch: "Pusat", guardian: "H. Muhammad Ridwan", visitors: 3, status: "Terjadwal" },
  { id: "BKG-2", date: dayOffset(2), scheduleId: "JDK-1", slot: "09:00–10:00", nis: "2024001", student: "Ahmad Fauzi", branch: "Pusat", guardian: "Hasan Abdullah", visitors: 2, status: "Terjadwal" },
  { id: "BKG-3", date: dayOffset(2), scheduleId: "JDK-1", slot: "10:00–11:00", nis: "2024026", student: "Hasan Basri", branch: "Pusat", guardian: "Basri Hamzah", visitors: 4, status: "Terjadwal" },
  { id: "BKG-4", date: dayOffset(-5), scheduleId: "JDK-3", slot: "13:00–14:00", nis: "2024006", student: "Khadijah Nur", branch: "Cabang 1", guardian: "Nur Hasanah", visitors: 2, status: "Hadir" },
  { id: "BKG-5", date: dayOffset(-12), scheduleId: "JDK-1", slot: "08:00–09:00", nis: "2024010", student: "Yusuf Rahman", branch: "Pusat", guardian: "Rahman Hakim", visitors: 1, status: "Tidak Hadir" },
];

const logs: VisitorLog[] = [
  { id: "TMU-1", name: "Hasan Abdullah", idNumber: "3273011204780003", phone: "081234567890", relation: "Ayah", visiting: "Ahmad Fauzi", branch: "Pusat",
    purpose: "Kunjungan rutin", checkIn: dateTimeOffset(-5, "08:05"), checkOut: dateTimeOffset(-5, "10:40"), officer: "Satpam Andi" },
  { id: "TMU-2", name: "Nur Hasanah", idNumber: "3205065506820001", phone: "082112223334", relation: "Ibu", visiting: "Khadijah Nur", branch: "Cabang 1",
    purpose: "Mengantar perlengkapan", checkIn: dateTimeOffset(-5, "13:10"), checkOut: dateTimeOffset(-5, "14:00"), officer: "Satpam Joko" },
  { id: "TMU-3", name: "CV Berkah Catering", idNumber: "3273010101900009", phone: "081311112222", relation: "Vendor", visiting: "Dapur Umum", branch: "Pusat",
    purpose: "Pengiriman bahan makanan", checkIn: dateTimeOffset(0, "06:30"), checkOut: null, officer: "Satpam Andi" },
];

export const visitScheduleStore = createStore<VisitSchedule[]>("visit_schedules", schedules);
export const visitBookingStore = createStore<VisitBooking[]>("visit_bookings", bookings);
export const visitorLogStore = createStore<VisitorLog[]>("visitor_logs", logs);
