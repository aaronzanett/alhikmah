import { createStore } from "@/lib/store";
import { dateTimeOffset } from "@/lib/dates";

import { type Channel, type NotificationTemplate, DEFAULT_TEMPLATES } from "@/lib/notificationTemplates";
export { CHANNEL_LABEL, type Channel, type NotificationTemplate, type TriggerKey } from "@/lib/notificationTemplates";

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string; // e.g. "Semua wali", "Wali kelas X-A", "Cabang 1"
  branch: string; // "all" or a branch key
  channels: Channel[];
  sentAt: string;
  sentBy: string;
  recipients: number;
}

export interface DeliveryLog {
  id: string;
  at: string;
  recipient: string;
  student: string;
  branch: string;
  channel: Channel;
  subject: string;
  status: "Terkirim" | "Dibaca" | "Gagal" | "Antre";
  error?: string;
}

/** In-app inbox entries for guardians (also shown in the portal bell). */
export interface InboxItem {
  id: string;
  nis: string;
  at: string;
  title: string;
  body: string;
  category: NotificationTemplate["category"] | "Pengumuman";
  read: boolean;
  link?: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  from: "wali" | "musyrif";
  author: string;
  body: string;
  at: string;
  read: boolean;
}

/** Shown on a guardian's new conversation until a musyrif answers it. */
export const UNASSIGNED_MUSYRIF = "Musyrif asrama";

export interface ChatThread {
  id: string;
  nis: string;
  student: string;
  branch: string;
  guardian: string;
  musyrif: string;
  subject: string;
  status: "Terbuka" | "Selesai";
}

const templates: NotificationTemplate[] = DEFAULT_TEMPLATES;

const announcements: Announcement[] = [
  { id: "PNG-1", title: "Libur Akhir Semester", body: "Libur akhir semester dimulai tanggal 20 Desember. Penjemputan santri pukul 08.00–15.00.",
    audience: "Semua wali", branch: "all", channels: ["whatsapp", "email", "push"], sentAt: dateTimeOffset(-2, "09:00"), sentBy: "Ahmad Fauzan", recipients: 386 },
  { id: "PNG-2", title: "Jadwal Ujian Tahfidz", body: "Ujian kenaikan juz akan dilaksanakan pekan depan. Mohon doa restu.",
    audience: "Wali santri Pusat", branch: "Pusat", channels: ["push"], sentAt: dateTimeOffset(-6, "15:30"), sentBy: "Ust. Abdullah Hafidz", recipients: 142 },
];

const logs: DeliveryLog[] = [
  { id: "DL-1", at: dateTimeOffset(0, "07:20"), recipient: "H. Muhammad Ridwan", student: "Muhammad Azzam Ridwan", branch: "Pusat", channel: "whatsapp", subject: "Tagihan baru terbit", status: "Dibaca" },
  { id: "DL-2", at: dateTimeOffset(0, "07:20"), recipient: "H. Muhammad Ridwan", student: "Muhammad Azzam Ridwan", branch: "Pusat", channel: "email", subject: "Tagihan baru terbit", status: "Terkirim" },
  { id: "DL-3", at: dateTimeOffset(0, "07:21"), recipient: "Hasan Abdullah", student: "Ahmad Fauzi", branch: "Pusat", channel: "whatsapp", subject: "Tagihan baru terbit", status: "Gagal", error: "Nomor tidak terdaftar di WhatsApp" },
  { id: "DL-4", at: dateTimeOffset(0, "07:40"), recipient: "Basri Hamzah", student: "Hasan Basri", branch: "Pusat", channel: "push", subject: "Kunjungan klinik", status: "Dibaca" },
  { id: "DL-5", at: dateTimeOffset(-1, "18:05"), recipient: "Rahman Hakim", student: "Yusuf Rahman", branch: "Pusat", channel: "whatsapp", subject: "Santri terlambat kembali", status: "Terkirim" },
  { id: "DL-6", at: dateTimeOffset(-2, "09:00"), recipient: "386 wali", student: "-", branch: "all", channel: "email", subject: "Libur Akhir Semester", status: "Terkirim" },
  { id: "DL-7", at: dateTimeOffset(-2, "21:10"), recipient: "Hakim Bilal", student: "Bilal Hakim", branch: "Cabang 2", channel: "whatsapp", subject: "Pelanggaran dicatat", status: "Antre" },
];

const inbox: InboxItem[] = [
  { id: "IN-1", nis: "2024031", at: dateTimeOffset(0, "07:20"), title: "Tagihan SPP terbit", body: "Tagihan SPP bulan ini sebesar Rp 750.000 telah terbit.", category: "Tagihan", read: false, link: "/portal/bills" },
  { id: "IN-2", nis: "2024031", at: dateTimeOffset(-1, "16:00"), title: "Pelanggaran dicatat", body: "Terlambat shalat Ashar (5 poin). Total poin: 5.", category: "Kedisiplinan", read: false, link: "/portal/discipline" },
  { id: "IN-3", nis: "2024031", at: dateTimeOffset(-2, "09:00"), title: "Libur Akhir Semester", body: "Libur akhir semester dimulai tanggal 20 Desember.", category: "Pengumuman", read: true },
  { id: "IN-4", nis: "2024031", at: dateTimeOffset(-6, "08:15"), title: "Kunjungan klinik", body: "Azzam diperiksa karena sakit kepala dan diberi istirahat 1 hari.", category: "Kesehatan", read: true },
];

const threads: ChatThread[] = [
  { id: "TH-1", nis: "2024031", student: "Muhammad Azzam Ridwan", branch: "Pusat", guardian: "H. Muhammad Ridwan", musyrif: "Ustadz Hamid", subject: "Perkembangan hafalan", status: "Terbuka" },
  { id: "TH-2", nis: "2024026", student: "Hasan Basri", branch: "Pusat", guardian: "Basri Hamzah", musyrif: "Ustadz Hamid", subject: "Kondisi kesehatan", status: "Terbuka" },
  { id: "TH-3", nis: "2024010", student: "Yusuf Rahman", branch: "Pusat", guardian: "Rahman Hakim", musyrif: "Ustadz Hamid", subject: "Izin pulang", status: "Terbuka" },
  { id: "TH-4", nis: "2024003", student: "Muhammad Rizki", branch: "Cabang 1", guardian: "Rizki Senior", musyrif: "Ust. Fadil", subject: "Pembinaan", status: "Selesai" },
];

const messages: ChatMessage[] = [
  { id: "M-1", threadId: "TH-1", from: "wali", author: "H. Muhammad Ridwan", body: "Assalamu'alaikum Ustadz, bagaimana perkembangan hafalan Azzam pekan ini?", at: dateTimeOffset(-1, "19:30"), read: true },
  { id: "M-2", threadId: "TH-1", from: "musyrif", author: "Ustadz Hamid", body: "Wa'alaikumussalam. Alhamdulillah Azzam rutin setoran, pekan ini sudah 5 kali dengan predikat Jayyid Jiddan. Mohon dibantu murajaah saat pulang nanti.", at: dateTimeOffset(-1, "20:05"), read: true },
  { id: "M-3", threadId: "TH-1", from: "wali", author: "H. Muhammad Ridwan", body: "Jazakallah khairan Ustadz. Insya Allah kami bantu.", at: dateTimeOffset(-1, "20:10"), read: false },
  { id: "M-4", threadId: "TH-2", from: "wali", author: "Basri Hamzah", body: "Ustadz, apakah Hasan sudah membaik demamnya?", at: dateTimeOffset(0, "08:00"), read: false },
  { id: "M-5", threadId: "TH-3", from: "musyrif", author: "Ustadz Hamid", body: "Bapak, Yusuf seharusnya kembali kemarin sore. Mohon kabarnya.", at: dateTimeOffset(0, "07:00"), read: true },
  { id: "M-6", threadId: "TH-4", from: "musyrif", author: "Ust. Fadil", body: "Alhamdulillah pembinaan Rizki berjalan baik.", at: dateTimeOffset(-4, "10:00"), read: true },
];

export const templateStore = createStore<NotificationTemplate[]>("notif_templates", templates);
export const announcementStore = createStore<Announcement[]>("announcements", announcements);
export const deliveryLogStore = createStore<DeliveryLog[]>("delivery_logs", logs);
export const inboxStore = createStore<InboxItem[]>("guardian_inbox", inbox);
export const threadStore = createStore<ChatThread[]>("chat_threads", threads);
export const messageStore = createStore<ChatMessage[]>("chat_messages", messages);
