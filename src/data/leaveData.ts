import { createStore } from "@/lib/store";
import { dateTimeOffset } from "@/lib/dates";
import type { LeaveStatus } from "@/lib/pesantren";
import type { Tone } from "@/components/kit";

export const leaveTone: Record<LeaveStatus, Tone> = {
  Menunggu: "warning", Disetujui: "info", Ditolak: "danger", Keluar: "primary", Kembali: "success",
};

export type LeaveType = "Pulang" | "Keluar Sementara" | "Berobat" | "Kegiatan Luar";

export interface LeaveRequest {
  id: string;
  nis: string;
  student: string;
  branch: string;
  room: string;
  type: LeaveType;
  reason: string;
  pickupBy: string;
  requestedBy: "Wali" | "Santri" | "Musyrif";
  departAt: string; // ISO
  expectedReturn: string; // ISO
  status: LeaveStatus;
  approvedBy?: string;
  decisionNote?: string;
  checkedOutAt?: string | null;
  returnedAt?: string | null;
  createdAt: string;
}

const L = (r: Partial<LeaveRequest> & Pick<LeaveRequest, "id" | "nis" | "student" | "branch" | "room" | "type" | "status">): LeaveRequest => ({
  reason: "",
  pickupBy: "Orang tua",
  requestedBy: "Wali",
  departAt: dateTimeOffset(0, "08:00"),
  expectedReturn: dateTimeOffset(2, "17:00"),
  createdAt: dateTimeOffset(-1, "19:00"),
  ...r,
});

const seed: LeaveRequest[] = [
  L({ id: "IZN-001", nis: "2024031", student: "Muhammad Azzam Ridwan", branch: "Pusat", room: "Asrama 1 - K.01", type: "Pulang", status: "Menunggu",
    reason: "Menghadiri pernikahan kakak", pickupBy: "Ayah (H. Muhammad Ridwan)", departAt: dateTimeOffset(3, "07:00"), expectedReturn: dateTimeOffset(5, "17:00") }),
  L({ id: "IZN-002", nis: "2024026", student: "Hasan Basri", branch: "Pusat", room: "Asrama 1 - K.01", type: "Berobat", status: "Menunggu",
    reason: "Kontrol gigi di klinik", pickupBy: "Paman", requestedBy: "Santri", departAt: dateTimeOffset(1, "09:00"), expectedReturn: dateTimeOffset(1, "13:00") }),
  L({ id: "IZN-003", nis: "2024010", student: "Yusuf Rahman", branch: "Pusat", room: "Asrama 1 - K.04", type: "Pulang", status: "Keluar",
    reason: "Keluarga sakit", pickupBy: "Ibu", approvedBy: "Ustadz Hamid", departAt: dateTimeOffset(-3, "08:00"), expectedReturn: dateTimeOffset(-1, "17:00"),
    checkedOutAt: dateTimeOffset(-3, "08:20") }),
  L({ id: "IZN-004", nis: "2024009", student: "Zainab Amira", branch: "Pusat", room: "Asrama 2 - K.01", type: "Keluar Sementara", status: "Keluar",
    reason: "Membeli perlengkapan sekolah", pickupBy: "-", requestedBy: "Santri", approvedBy: "Ustzh. Maryam",
    departAt: dateTimeOffset(0, "13:00"), expectedReturn: dateTimeOffset(0, "16:00"), checkedOutAt: dateTimeOffset(0, "13:05") }),
  L({ id: "IZN-005", nis: "2024001", student: "Ahmad Fauzi", branch: "Pusat", room: "Asrama 1 - K.01", type: "Pulang", status: "Kembali",
    reason: "Libur akhir pekan", approvedBy: "Ustadz Hamid", departAt: dateTimeOffset(-9, "08:00"), expectedReturn: dateTimeOffset(-7, "17:00"),
    checkedOutAt: dateTimeOffset(-9, "08:10"), returnedAt: dateTimeOffset(-7, "16:40") }),
  L({ id: "IZN-006", nis: "2024003", student: "Muhammad Rizki", branch: "Cabang 1", room: "Asrama 3 - K.02", type: "Pulang", status: "Kembali",
    reason: "Acara keluarga", approvedBy: "Ust. Fadil", departAt: dateTimeOffset(-5, "08:00"), expectedReturn: dateTimeOffset(-3, "17:00"),
    checkedOutAt: dateTimeOffset(-5, "08:30"), returnedAt: dateTimeOffset(-2, "10:15") }),
  L({ id: "IZN-007", nis: "2024006", student: "Khadijah Nur", branch: "Cabang 1", room: "Asrama 3 - K.01", type: "Kegiatan Luar", status: "Disetujui",
    reason: "Lomba MTQ tingkat kabupaten", pickupBy: "Pembina", requestedBy: "Musyrif", approvedBy: "Ust. Fadil",
    departAt: dateTimeOffset(2, "06:00"), expectedReturn: dateTimeOffset(2, "18:00") }),
  L({ id: "IZN-008", nis: "2024012", student: "Bilal Hakim", branch: "Cabang 2", room: "Asrama 4 - K.02", type: "Pulang", status: "Ditolak",
    reason: "Ingin pulang", approvedBy: "Ust. Rahmat", decisionNote: "Bertepatan dengan ujian tengah semester" }),
];

export const leaveStore = createStore<LeaveRequest[]>("leave_requests", seed);
