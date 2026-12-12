import { createStore } from "@/lib/store";
import { parseRupiah } from "@/lib/finance";
import { branchOfStudent, findStudent } from "@/data/mockData";

export interface BillRow {
  id: string;
  nis: string;
  student: string;
  branch: string;
  category: string;
  period: string;
  /** Rupiah, whole numbers. */
  amount: number;
  discount: number;
  total: number;
  dueDate: string;
  status: "Lunas" | "Belum Bayar" | "Terlambat";
  /** Payment date (YYYY-MM-DD), set when the gateway or a treasurer confirms payment. */
  paidAt?: string;
}

export interface PaymentRow {
  id: string;
  orderId: string;
  student: string;
  branch: string;
  /** Rupiah, whole numbers. */
  base: number;
  fee: number;
  amount: number;
  method: string;
  date: string;
  status: "Sukses" | "Pending" | "Gagal";
}

type RawBill = Omit<BillRow, "nis" | "branch" | "period"> & { status: string };

const rawBills: RawBill[] = [
  { id: "BLL001", student: "Ahmad Fauzi", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-03-15", status: "Belum Bayar" },
  { id: "BLL002", student: "Siti Aisyah", category: "SPP", amount: 600000, discount: 50000, total: 550000, dueDate: "2026-03-15", status: "Lunas" },
  { id: "BLL003", student: "Muhammad Rizki", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-03-15", status: "Lunas" },
  { id: "BLL004", student: "Fatimah Zahra", category: "SPP", amount: 600000, discount: 100000, total: 500000, dueDate: "2026-03-15", status: "Terlambat" },
  { id: "BLL005", student: "Umar Hadi", category: "Makan", amount: 300000, discount: 0, total: 300000, dueDate: "2026-03-10", status: "Belum Bayar" },
  { id: "BLL006", student: "Khadijah Nur", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-03-15", status: "Lunas" },
  { id: "BLL007", student: "Muhammad Azzam Ridwan", category: "Buku", amount: 250000, discount: 0, total: 250000, dueDate: "2026-03-20", status: "Belum Bayar" },
  { id: "BLL008", student: "Aisyah Putri", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-03-15", status: "Lunas" },
  { id: "BLL009", student: "Ahmad Fauzi", category: "Makan", amount: 300000, discount: 0, total: 300000, dueDate: "2026-03-10", status: "Lunas" },
  { id: "BLL010", student: "Siti Aisyah", category: "Buku", amount: 150000, discount: 0, total: 150000, dueDate: "2026-03-20", status: "Belum Bayar" },
  { id: "BLL011", student: "Zainab Amira", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-04-15", status: "Belum Bayar" },
  { id: "BLL012", student: "Yusuf Rahman", category: "Makan", amount: 300000, discount: 0, total: 300000, dueDate: "2026-04-10", status: "Lunas" },
  { id: "BLL013", student: "Halimah Sadia", category: "SPP", amount: 600000, discount: 75000, total: 525000, dueDate: "2026-04-15", status: "Lunas" },
  { id: "BLL014", student: "Bilal Hakim", category: "Lainnya", amount: 200000, discount: 0, total: 200000, dueDate: "2026-03-25", status: "Terlambat" },
  { id: "BLL015", student: "Hamzah Ridwan", category: "SPP", amount: 600000, discount: 0, total: 600000, dueDate: "2026-04-15", status: "Belum Bayar" },
  // Demo santri (akun wali/santri demo) — riwayat tagihan untuk portal.
  { id: "BLL016", student: "Muhammad Azzam Ridwan", category: "SPP", amount: 750000, discount: 0, total: 750000, dueDate: "2026-03-31", status: "Belum Bayar" },
  { id: "BLL017", student: "Muhammad Azzam Ridwan", category: "SPP", amount: 750000, discount: 0, total: 750000, dueDate: "2026-02-28", status: "Lunas" },
  { id: "BLL018", student: "Muhammad Azzam Ridwan", category: "Seragam", amount: 350000, discount: 0, total: 350000, dueDate: "2026-02-15", status: "Lunas" },
  { id: "BLL019", student: "Muhammad Azzam Ridwan", category: "SPP", amount: 750000, discount: 0, total: 750000, dueDate: "2026-01-31", status: "Lunas" },
  { id: "BLL020", student: "Muhammad Azzam Ridwan", category: "Ekskul", amount: 150000, discount: 0, total: 150000, dueDate: "2026-01-10", status: "Terlambat" },
];

const bills: BillRow[] = rawBills.map((b) => ({
  ...b,
  nis: findStudent(b.student)?.nis ?? "",
  branch: branchOfStudent(b.student),
  period: b.dueDate.slice(0, 7),
  status: b.status as BillRow["status"],
}));

const rawPayments = [
  { id: "PAY001", orderId: "ORD-20260307-001", student: "Ahmad Fauzi", base: 600000, method: "VA BCA", date: "2026-03-05", status: "Sukses" },
  { id: "PAY002", orderId: "ORD-20260307-002", student: "Siti Aisyah", base: 550000, method: "GoPay", date: "2026-03-04", status: "Sukses" },
  { id: "PAY003", orderId: "ORD-20260307-003", student: "Muhammad Rizki", base: 600000, method: "VA Mandiri", date: "2026-03-03", status: "Sukses" },
  { id: "PAY004", orderId: "ORD-20260307-004", student: "Khadijah Nur", base: 600000, method: "VA BNI", date: "2026-03-02", status: "Sukses" },
  { id: "PAY005", orderId: "ORD-20260307-005", student: "Aisyah Putri", base: 600000, method: "DANA", date: "2026-03-01", status: "Sukses" },
  { id: "PAY006", orderId: "ORD-20260307-006", student: "Ahmad Fauzi", base: 300000, method: "VA BCA", date: "2026-03-06", status: "Pending" },
  { id: "PAY007", orderId: "ORD-20260307-007", student: "Umar Hadi", base: 300000, method: "OVO", date: "2026-03-07", status: "Gagal" },
  { id: "PAY008", orderId: "ORD-20260308-001", student: "Fatimah Zahra", base: 500000, method: "VA Mandiri", date: "2026-03-08", status: "Sukses" },
  { id: "PAY009", orderId: "ORD-20260308-002", student: "Ibrahim Malik", base: 150000, method: "VA BCA", date: "2026-03-08", status: "Sukses" },
  { id: "PAY010", orderId: "ORD-20260309-001", student: "Zainab Amira", base: 600000, method: "GoPay", date: "2026-03-09", status: "Sukses" },
  { id: "PAY011", orderId: "ORD-20260309-002", student: "Yusuf Rahman", base: 300000, method: "VA BNI", date: "2026-03-09", status: "Pending" },
  { id: "PAY012", orderId: "ORD-20260310-001", student: "Halimah Sadia", base: 525000, method: "DANA", date: "2026-03-10", status: "Sukses" },
  { id: "PAY013", orderId: "ORD-20260310-002", student: "Bilal Hakim", base: 200000, method: "OVO", date: "2026-03-10", status: "Gagal" },
  { id: "PAY014", orderId: "ORD-20260311-001", student: "Hamzah Ridwan", base: 600000, method: "VA Mandiri", date: "2026-03-11", status: "Sukses" },
  { id: "PAY015", orderId: "ORD-20260311-002", student: "Maryam Azzahra", base: 600000, method: "VA BCA", date: "2026-03-11", status: "Pending" },
];

/** Older rows stored rupiah as text ("750000"); read them as numbers. */
const asBill = (b: BillRow): BillRow => ({ ...b, amount: parseRupiah(b.amount), discount: parseRupiah(b.discount), total: parseRupiah(b.total) });
export const billStore = createStore<BillRow[]>("bills", bills, { normalize: (rows) => rows.map(asBill) });
/** Raw payments; fee & total are derived with lib/finance in the Payments page. */
export const paymentSeed = rawPayments.map((p) => ({ ...p, branch: branchOfStudent(p.student) }));
export type PaymentSeed = (typeof paymentSeed)[number];
