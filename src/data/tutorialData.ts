import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { tutorialContentStore } from "@/data/settingsData";
import {
  LogIn, LayoutDashboard, Users, UserPlus, Building2, School,
  ListChecks, Star, FileText, CalendarCheck, DoorOpen, Package,
  CreditCard, ClipboardCheck, PiggyBank, Wallet, Globe, Image,
  Newspaper, MessageSquare, BookOpen, UserCog, Settings, Eye,
  BarChart3, Clock, GraduationCap, Upload, type LucideIcon
} from "lucide-react";

// ─── Shared Types ───
export type UserType = "admin" | "guardian" | "student";

export interface TutorialStepData {
  id: string;
  title: string;
  description: string;
  icon: string; // string key for icon
  details: string[];
  tips?: string;
  isVisible: boolean;
}

export interface TutorialSectionData {
  id: string;
  title: string;
  steps: TutorialStepData[];
  isVisible: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  isVisible: boolean;
}

export interface TutorialData {
  admin: TutorialSectionData[];
  guardian: TutorialSectionData[];
  student: TutorialSectionData[];
  faq: FaqItem[];
}

// ─── Icon Map ───
export const tutorialIconMap: Record<string, LucideIcon> = {
  LogIn, LayoutDashboard, Users, UserPlus, Building2, School,
  ListChecks, Star, FileText, CalendarCheck, DoorOpen, Package,
  CreditCard, ClipboardCheck, PiggyBank, Wallet, Globe, Image,
  Newspaper, MessageSquare, BookOpen, UserCog, Settings, Eye,
  BarChart3, Clock, GraduationCap, Upload,
};

export const tutorialIconOptions = Object.keys(tutorialIconMap);

export function getIconComponent(name: string): LucideIcon {
  return tutorialIconMap[name] || BookOpen;
}

// ─── Storage ───
export const TUTORIAL_PROGRESS_KEY = "tutorial_progress";

/** Managed tutorial content from the database (Admin › Kelola Tutorial), or the bundled default. */
export function useTutorialData(): TutorialData {
  const stored = useStore(tutorialContentStore).data as TutorialData | null;
  return useMemo(() => stored ?? getDefaultTutorialData(), [stored]);
}

export function saveTutorialData(data: TutorialData | null) {
  tutorialContentStore.set({ data });
}

/** Reading progress is personal, so it stays in this browser. */
export function loadProgress(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(TUTORIAL_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

export function saveProgress(progress: Record<string, boolean>) {
  localStorage.setItem(TUTORIAL_PROGRESS_KEY, JSON.stringify(progress));
}

export function generateId() {
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ─── Default Data ───
// Built-in guide shown on /tutorial until a Developer edits it in Kelola Tutorial. Keep it in step with the menus:
// every step names the menu (sidebar group › item) and the buttons as they appear on screen.

const step = (id: string, icon: string, title: string, description: string, details: string[], tips?: string): TutorialStepData => ({
  id, icon, title, description, details, ...(tips ? { tips } : {}), isVisible: true,
});
const section = (id: string, title: string, steps: TutorialStepData[]): TutorialSectionData => ({ id, title, steps, isVisible: true });
const faq = (id: string, question: string, answer: string): FaqItem => ({ id, question, answer, isVisible: true });

export function getDefaultTutorialData(): TutorialData {
  return {
    admin: [
      section("sec-admin-1", "Memulai: login, peran & dashboard", [
        step("admin-login", "LogIn", "Login sebagai staf", "Staf masuk lewat halaman khusus administrator dengan akun yang dibuat di menu Pengguna.", [
          "Buka halaman /login/admin (atau klik 'Login Administrator' di bagian bawah website)",
          "Masukkan email atau username dan kata sandi, lalu klik Masuk",
          "Setelah 5 kali salah kata sandi, akun dikunci 15 menit demi keamanan",
          "Akun baru dari admin wajib membuat kata sandi sendiri saat pertama masuk",
          "Klik nama Anda di bawah sidebar lalu 'Keluar / Logout' setelah selesai, terutama di komputer bersama",
        ], "Lupa kata sandi? Minta Super Admin mengatur ulang di menu Pengguna. Kata sandi minimal 8 karakter."),
        step("admin-roles", "UserCog", "Mengenal peran (role) staf", "Menu di sidebar menyesuaikan peran Anda. Halaman di luar hak akses akan dialihkan dengan pesan 'Anda tidak memiliki akses'.", [
          "Developer: seluruh akses + menu Developer (pendapatan micro-fee, pengaturan sistem, tutorial)",
          "Super Admin: seluruh data semua cabang, pengguna, backup, konten website, pendaftaran",
          "Admin Cabang: santri, wali, kelas, asrama, perizinan, kunjungan, pengumuman — hanya cabangnya",
          "Bendahara: tagihan, pembayaran, pengeluaran, tabungan, uang saku, honorarium",
          "Staf Akademik: kelas, mapel, nilai, rapor, absensi, tahfidz, tutup tahun ajaran",
          "Musyrif (pembina asrama): kamar, absensi, tahfidz, kedisiplinan, perizinan, klinik, kunjungan, pesan wali",
        ]),
        step("admin-branch", "Building2", "Memilih cabang", "Peran pusat (Developer, Super Admin) dapat melihat semua cabang atau satu cabang saja.", [
          "Gunakan pilihan 'Pilih cabang' di bagian atas layar",
          "'Semua Cabang' menampilkan gabungan seluruh data",
          "Staf cabang otomatis hanya melihat dan mengubah data cabangnya sendiri",
        ]),
        step("admin-dashboard", "LayoutDashboard", "Membaca dashboard", "Dashboard merangkum hal penting dan menyediakan tombol pintas untuk pekerjaan harian.", [
          "Tombol aksi cepat (misal Terima pendaftar, Buat tagihan, Catat pengeluaran, Absensi) langsung membuka formulirnya",
          "Kartu statistik: santri aktif, cabang, total tagihan belum lunas, tagihan terlambat",
          "Laporan keuangan bulanan: pilih bulan untuk melihat pemasukan, tagihan periode & persentase lunas, pengeluaran, dan selisih, dibandingkan bulan sebelumnya",
          "Grafik arus kas 6 bulan dan daftar tagihan terbesar yang belum lunas (klik untuk membuka detailnya)",
          "Bagian 'Perlu perhatian' dan aktivitas terbaru menunjukkan apa yang perlu ditindaklanjuti",
        ], "Jika bulan berjalan belum ada data, dashboard menawarkan tautan ke bulan terakhir yang memiliki data."),
        step("admin-lists", "Eye", "Bekerja dengan tabel data", "Hampir semua halaman data memakai tabel yang sama: cari, saring, lihat detail, tambah, ubah, hapus, ekspor.", [
          "Ketik di kotak pencarian, atau pakai filter (cabang, status, kelas, dll.)",
          "Klik tombol mata (Detail) di setiap baris untuk melihat data lengkap beserta data terkait",
          "Di jendela detail tersedia tautan silang, misalnya santri ↔ wali ↔ virtual account ↔ tagihan ↔ tabungan, serta tombol WhatsApp dan telepon",
          "Klik 'Tambah' untuk data baru; ikon pensil untuk mengubah; hapus selalu meminta konfirmasi",
          "Setiap perubahan tercatat di Log Audit beserta nama operatornya",
        ]),
      ]),
      section("sec-admin-2", "Penerimaan santri baru (PSB)", [
        step("admin-psb-info", "FileText", "Menyiapkan info pendaftaran", "Menu Website › Pendaftaran mengatur isi halaman /registration.", [
          "Atur alur pendaftaran, jadwal per program dan gelombang (tanggal buka, tutup, tes, pengumuman), syarat, biaya, dan FAQ",
          "Status gelombang 'Otomatis' mengikuti tanggal; 'Tertutup' menutup lebih awal",
          "Tombol daftar di beranda, kartu program, dan halaman pendaftaran hanya tampil selama pendaftaran dibuka",
        ]),
        step("admin-psb-review", "ClipboardCheck", "Memproses pendaftar", "Menu PSB › Data Pendaftar berisi semua formulir yang masuk dari website.", [
          "Buka detail pendaftar untuk melihat data calon santri, wali, berkas, dan status pembayaran",
          "Ubah status sesuai tahapan (verifikasi, tes, lulus seleksi, dll.); 'Atur Tahapan' mengubah daftar tahapannya",
          "Pendaftar dapat melanjutkan pembayaran biaya pendaftaran lewat tautan /registration?bayar=<nomor pendaftaran>",
        ]),
        step("admin-psb-accept", "UserPlus", "Menerima santri (Terima santri)", "Satu klik membuat semua data santri baru sekaligus, tanpa duplikasi.", [
          "Pilih status 'Lulus Seleksi' atau klik 'Terima & buat akun' untuk membuka jendela Terima santri",
          "Pilih cabang, program, kelas, dan kamar asrama (kamar penuh tidak bisa dipilih)",
          "Sistem membuat: NIS, data santri, data wali (atau menautkan wali saudara kandung), akun login santri dan wali dengan kata sandi sementara, virtual account permanen, dan pesan WhatsApp di Kotak keluar",
          "Penerimaan ganda (klik dua kali, dua admin, atau anak yang sama didaftarkan dua kali) otomatis ditolak",
          "Setelah diterima, gunakan tautan Data santri, Data wali, Tagihan, atau 'Pesan WhatsApp'",
        ], "Atur format NIS, cara login wali (email atau nomor HP), panjang kata sandi, bank VA, dan template pesan di 'Pengaturan penerimaan'."),
        step("admin-psb-outbox", "MessageSquare", "Mengirim akun lewat WhatsApp (Kotak keluar)", "Pesan berisi akun dan kata sandi sementara dikirim manual dari Kotak keluar.", [
          "Buka 'Pesan WhatsApp' / Kotak keluar di halaman Data Pendaftar",
          "Klik pesan untuk membukanya di WhatsApp (wa.me), kirim, lalu tandai 'Terkirim'",
          "Setelah ditandai terkirim, kata sandi dihapus dari server",
          "'Kata sandi baru & kirim ulang' mengatur ulang kata sandi santri dan wali bila pesan hilang",
        ], "Segera kirim atau bersihkan Kotak keluar: pesan yang belum terkirim masih menyimpan kata sandi sementara."),
      ]),
      section("sec-admin-3", "Data santri, wali & pengguna", [
        step("admin-students", "Users", "Data santri", "Menu Manajemen › Santri.", [
          "Kartu kelompok di atas tabel (per Kelas, Asrama, Program, Jenjang) menyaring tabel dengan satu klik",
          "Kolom Virtual Account menampilkan nomor VA tiap santri",
          "Tombol 'Buat VA (n)' membuatkan VA untuk santri aktif yang belum punya",
          "Detail santri menampilkan wali, VA, tagihan belum lunas, dan tautan ke Tagihan, Tabungan, Uang saku",
        ]),
        step("admin-guardians", "UserPlus", "Data wali santri", "Menu Manajemen › Wali.", [
          "Data kontak ditampilkan lengkap (nomor HP, email, alamat)",
          "Detail wali menampilkan setiap anak yang tertaut beserta VA dan status tagihannya",
          "Wali yang punya akun dapat login ke Portal Wali di /login",
        ]),
        step("admin-users", "UserCog", "Pengguna & hak akses", "Menu Manajemen › Pengguna (Super Admin / Developer).", [
          "Tambah akun staf, wali, atau santri: nama, email, username, peran, cabang, kata sandi awal",
          "Akun selain peran pusat wajib memilih cabang",
          "Ubah kata sandi atau nonaktifkan akun; perubahan peran/kata sandi/status mengeluarkan akun itu dari semua perangkat",
          "Akun Developer hanya terlihat dan dapat dikelola oleh Developer",
        ]),
        step("admin-branches", "Building2", "Cabang", "Menu Manajemen › Cabang (Super Admin).", [
          "Tambah atau ubah cabang; nama cabang dipakai di seluruh data (santri, kamar, tagihan, dll.)",
          "Mengganti nama cabang ikut memperbarui data yang tertaut",
        ]),
      ]),
      section("sec-admin-4", "Akademik", [
        step("admin-classes", "School", "Kelas, jenjang & jadwal", "Menu Akademik › Kelas.", [
          "Tambah kelas dengan tingkat, wali kelas, dan kapasitas",
          "'Jenjang & tingkat' mengatur urutan kelas (misal VII→VIII→IX) dan apa yang terjadi setelah tingkat terakhir (lulus atau lanjut ke jenjang lain)",
        ]),
        step("admin-subjects", "ListChecks", "Mata pelajaran", "Menu Akademik › Mata Pelajaran.", [
          "Kelola mapel dan kategorinya (misal Diniyah, Umum)",
          "Mapel tertaut ke nilai dan jadwal; mengganti nama ikut memperbarui data terkait",
        ]),
        step("admin-teachers", "GraduationCap", "Guru, penugasan & jadwal", "Menu Akademik › Guru.", [
          "Tab Data Guru: profil, status kepegawaian, tarif honor",
          "Tab Penugasan: guru mengajar mapel apa di kelas mana",
          "Tab Jadwal: 'Susun otomatis' membuat jadwal dari penugasan",
          "Tab Absensi Guru: kehadiran mengajar, dipakai untuk honorarium",
        ]),
        step("admin-grades", "Star", "Input nilai & rapor", "Menu Akademik › Nilai.", [
          "Pilih semester, lalu 'Tambah Nilai' per santri dan mapel",
          "Buka santri untuk melihat nilai per semester, peringkat kelas & paralel",
          "'Unduh Rapor' membuat PDF; 'Bagikan' membagikan ringkasan rapor lewat aplikasi di perangkat (atau menyalinnya)",
        ]),
        step("admin-report", "FileText", "Format rapor", "Menu Akademik › Format Rapor.", [
          "Tab Template: pilih tampilan rapor dan lihat pratinjau",
          "Tab Format, Penilaian, Konten: identitas institusi, bobot jenis ujian, predikat, dan bagian yang dicetak",
          "Klik Simpan; 'Reset' mengembalikan format bawaan",
        ]),
        step("admin-attendance", "CalendarCheck", "Absensi santri", "Menu Akademik › Absensi.", [
          "Pilih jenis: Kelas, Apel Asrama, atau Shalat berjamaah, lalu sesi dan tanggal",
          "Tandai Hadir, Izin, Sakit, atau Alpha untuk setiap santri",
          "Santri yang sedang istirahat sakit (dari Klinik) atau izin pulang otomatis ditandai",
          "Alpha memicu notifikasi otomatis ke wali (jika diaktifkan di Notifikasi)",
        ]),
        step("admin-tahfidz", "BookOpen", "Tahfidz Al-Qur'an", "Menu Akademik › Tahfidz.", [
          "Tab Setoran & Murajaah: catat setoran hafalan baru atau murajaah (surah, ayat, predikat)",
          "Tab Progres Santri: capaian juz terhadap target per santri",
          "Wali dan santri melihat progres yang sama di portal masing-masing",
        ]),
        step("admin-year", "Clock", "Tutup tahun ajaran", "Menu Akademik › Tutup Tahun Ajaran.", [
          "Periksa pemetaan kelas (mengikuti Jenjang & tingkat) dan keputusan per santri: naik, tinggal kelas, lulus",
          "Santri yang lulus otomatis pindah ke data Alumni",
          "Lakukan Backup terlebih dahulu sebelum menutup tahun ajaran",
        ], "Tingkat yang belum terdaftar di jenjang mana pun tidak dinaikkan sampai diatur."),
        step("admin-alumni", "GraduationCap", "Alumni", "Menu Akademik › Alumni.", [
          "Direktori lulusan: angkatan, kegiatan (kuliah/kerja/mengabdi), institusi, kota, kontak",
          "Tombol Detail menampilkan data lengkap dan tautan WhatsApp, telepon, serta riwayat data santrinya",
        ]),
      ]),
      section("sec-admin-5", "Kesantrian & asrama", [
        step("admin-leave", "DoorOpen", "Perizinan & kepulangan", "Menu Kesantrian › Perizinan. Alur: wali/staf mengajukan → musyrif menyetujui → check-out → check-in.", [
          "Permohonan dari Portal Wali atau dari staf masuk dengan status Menunggu",
          "Setujui atau tolak; wali otomatis menerima notifikasi keputusan",
          "Saat santri berangkat klik check-out; saat kembali klik 'Konfirmasi kembali'",
          "Santri yang melewati batas kembali muncul di peringatan keterlambatan dan wali diberi tahu",
        ]),
        step("admin-discipline", "ClipboardCheck", "Kedisiplinan & surat peringatan", "Menu Kesantrian › Kedisiplinan.", [
          "Catat pelanggaran dari daftar jenis pelanggaran beserta poinnya",
          "Tab Rekap Poin: akumulasi poin per santri",
          "Saat poin mencapai ambang (Aturan & Ambang), sistem menyiapkan SP1/SP2/SP3 untuk diterbitkan dan dicetak",
          "Pelanggaran dan surat peringatan tampil di Portal Wali",
        ]),
        step("admin-clinic", "ClipboardCheck", "Klinik", "Menu Kesantrian › Klinik.", [
          "Catat kunjungan: keluhan, diagnosa, tindakan, dan jumlah hari istirahat",
          "Hari istirahat otomatis tercatat 'Sakit' di Absensi",
          "Wali menerima notifikasi kunjungan klinik",
        ]),
        step("admin-visitors", "Users", "Kunjungan & buku tamu", "Menu Kesantrian › Kunjungan.", [
          "Tab Jadwal Kunjungan: atur hari, jam, dan kuota kunjungan wali",
          "Tab Booking Wali: slot yang dipesan wali dari portal; tandai Hadir atau Tidak hadir",
          "Tab Buku Tamu: check-in tamu (nama, NIK, nomor HP, tujuan) dan check-out saat pulang",
        ]),
        step("admin-rooms", "Building2", "Kamar asrama", "Menu Asrama › Kamar.", [
          "Kelola kamar, kapasitas, dan penghuni",
          "Okupansi dipakai saat menerima santri baru (kamar penuh tidak bisa dipilih)",
        ]),
        step("admin-inventory", "Package", "Inventaris", "Menu Asrama › Inventaris.", [
          "Catat barang per cabang: jumlah, kondisi, lokasi",
          "Setiap barang wajib memiliki cabang",
        ]),
      ]),
      section("sec-admin-6", "Keuangan", [
        step("admin-bills", "CreditCard", "Tagihan", "Menu Keuangan › Tagihan.", [
          "'Tambah' untuk satu tagihan, atau buat tagihan massal (misal SPP bulanan untuk semua santri aktif)",
          "SPP dapat berbeda per program (diatur di Info Pendaftaran › Biaya)",
          "Total dan status terlambat dihitung otomatis dari nominal, diskon, dan jatuh tempo",
          "Wali membayar dari portal; status berubah Lunas otomatis setelah pembayaran berhasil",
        ]),
        step("admin-payments", "Wallet", "Pembayaran & virtual account", "Menu Keuangan › Pembayaran (hanya-baca).", [
          "Semua transaksi payment gateway: VA bank, QRIS, e-wallet",
          "Setiap santri punya satu VA permanen; transfer ke VA melunasi tagihan tertua yang belum lunas dan sisanya disimpan sebagai kredit",
          "Panel gateway menunjukkan mode (Sandbox/simulasi atau Produksi)",
        ], "Pada mode Sandbox tidak ada uang yang benar-benar ditarik."),
        step("admin-expenses", "BarChart3", "Pengeluaran", "Menu Keuangan › Pengeluaran.", [
          "Catat belanja dan biaya operasional per kategori dan cabang",
          "Pengeluaran ikut dihitung di laporan keuangan bulanan dashboard",
        ]),
        step("admin-savings", "PiggyBank", "Tabungan santri", "Menu Keuangan › Tabungan.", [
          "Setoran tunai oleh petugas, atau setoran online oleh wali melalui portal",
          "Penarikan diproses di server dari saldo tersimpan, sehingga tidak ada setoran yang tertimpa",
        ]),
        step("admin-pocket", "CreditCard", "Uang saku & kantin", "Menu Keuangan › Uang Saku (terpisah dari tabungan).", [
          "Tab Akun Santri: saldo, batas harian, batas per transaksi, status kartu; cetak kartu & QR",
          "Tab Kasir Kantin: pindai kartu/QR santri, masukkan nominal belanja; transaksi melewati batas ditolak",
          "Top up tunai oleh petugas, atau top up online oleh wali",
          "Tab Transaksi: riwayat belanja dan top up",
        ]),
        step("admin-payroll", "Wallet", "Honorarium guru", "Menu Keuangan › Honorarium.", [
          "Honor dihitung dari tarif guru dan absensi mengajar",
          "Setujui draf (satu per satu atau 'Setujui semua draf'), lalu 'Tandai dibayar'",
          "Cetak slip honor per guru",
        ]),
      ]),
      section("sec-admin-7", "Komunikasi dengan wali", [
        step("admin-notifications", "MessageSquare", "Notifikasi & pengumuman", "Menu Komunikasi › Notifikasi.", [
          "Tab Kirim Pengumuman: tulis judul & isi, pilih penerima (semua wali / per cabang) dan kanal (WhatsApp, email, push), lihat pratinjau, lalu Kirim",
          "Tab Notifikasi Otomatis: aktifkan/nonaktifkan dan ubah template (tagihan terbit, H-3 jatuh tempo, terlambat, pembayaran berhasil, Alpha, pelanggaran, SP, keputusan izin, terlambat kembali, klinik, laporan tahfidz)",
          "Tab Log Pengiriman: status tiap pesan; kirim ulang yang gagal",
          "Pengumuman juga masuk ke kotak Notifikasi di Portal Wali",
        ]),
        step("admin-messages", "MessageSquare", "Pesan wali (chat musyrif)", "Menu Komunikasi › Pesan Wali. Percakapan langsung antara wali dan musyrif.", [
          "Daftar percakapan diurutkan dari pesan terbaru; angka menunjukkan pesan wali yang belum dibaca",
          "Cari berdasarkan nama wali, santri, atau topik; saring per status atau musyrif",
          "Pilih percakapan untuk membalas; pesan wali otomatis ditandai dibaca",
          "Percakapan baru dari wali masuk sebagai 'Musyrif asrama' dan menjadi milik musyrif yang pertama membalas",
          "'Tandai selesai' menutup topik; pesan baru membukanya kembali",
        ]),
      ]),
      section("sec-admin-8", "Konten website publik", [
        step("admin-hero", "Image", "Hero beranda", "Menu Website › Hero Beranda.", [
          "Tab Foto: foto yang berganti di bagian atas beranda (unggah, urutkan, aktif/nonaktif)",
          "Tab Kutipan: teks kutipan di hero",
        ]),
        step("admin-home", "Globe", "Konten beranda", "Menu Website › Konten Beranda.", [
          "Tab Statistik, Tentang Kami (visi & misi), Fasilitas, Testimoni",
          "Klik 'Simpan perubahan'; 'Lihat di beranda' membuka hasilnya; 'Kembalikan bawaan' mengembalikan isi awal",
        ]),
        step("admin-programs", "BookOpen", "Program", "Menu Website › Program.", [
          "Program unggulan di beranda: gambar, jenjang, durasi, jadwal, ringkasan, capaian",
          "Kartu program menampilkan status pendaftaran langsung dari jadwal (dibuka, segera dibuka, ditutup)",
        ]),
        step("admin-gallery-news", "Newspaper", "Galeri & berita", "Menu Website › Galeri dan Berita.", [
          "Unggah foto beserta judul dan kategori; foto tampil di beranda dan /gallery",
          "Tulis berita/pengumuman dengan gambar sampul; tampil di beranda, /news, dan halaman artikel",
        ]),
        step("admin-contact", "MessageSquare", "Pesan masuk dari website", "Menu Website › Pesan Masuk.", [
          "Pesan dari formulir Kontak di beranda masuk dengan status 'Belum Dibaca'",
          "Buka untuk membaca, ubah status setelah dibalas, atau hapus",
        ]),
        step("admin-settings", "Settings", "Pengaturan institusi", "Menu Sistem › Pengaturan.", [
          "Profil pesantren, logo (dengan pemotong gambar), alamat, deskripsi",
          "Kontak dan media sosial yang aktif tampil di footer website (ada pratinjau footer)",
        ]),
      ]),
      section("sec-admin-9", "Sistem, keamanan & data", [
        step("admin-audit", "FileText", "Log audit", "Menu Sistem › Log Audit.", [
          "Jejak setiap perubahan nilai, keuangan, dan data pribadi: siapa, kapan, apa",
          "Tidak dapat diubah atau dihapus dari aplikasi; dapat diekspor",
        ]),
        step("admin-backup", "Upload", "Backup & pemulihan", "Menu Sistem › Backup (Super Admin).", [
          "Backup otomatis harian terenkripsi; atur jadwal dan masa simpan, lalu 'Simpan jadwal'",
          "Backup manual dan unduh file dari Riwayat backup",
          "Pemulihan menampilkan pratinjau dan memeriksa keaslian file sebelum mengganti data",
        ], "Simpan salinan backup di luar server dan uji pemulihan secara berkala."),
        step("admin-pdp", "Eye", "Pelindungan data pribadi (UU PDP)", "Menu Sistem › Pelindungan Data.", [
          "Tab Permintaan Subjek Data: tangani permintaan akses/koreksi/hapus dari wali (Tangani → Selesaikan/Tolak)",
          "Tab Persetujuan, Retensi, Catatan Pemrosesan, Insiden",
          "Tautan ke Kebijakan Privasi publik",
        ]),
      ]),
      section("sec-admin-10", "Menu Developer (khusus peran Developer)", [
        step("admin-dev-panel", "Settings", "Panel Developer", "Menu Developer › Panel Developer (/developer). Tidak terlihat oleh peran lain.", [
          "Tab Keuangan: pendapatan micro-fee platform dan ringkasan ledger pembayaran",
          "Tab Sistem: mode pemeliharaan (website menampilkan pesan pemeliharaan), bahasa & zona waktu, warna tema",
          "Kolom dan statistik micro-fee di halaman Pembayaran hanya tampil untuk Developer",
        ], "Mengaktifkan mode pemeliharaan menutup website untuk pengunjung; selalu ada konfirmasi sebelum mengubahnya."),
        step("admin-dev-tutorial", "BookOpen", "Kelola tutorial", "Menu Developer › Kelola Tutorial.", [
          "Ubah bagian, langkah, rincian, dan tips untuk Admin, Wali, dan Santri; atur urutan dan tampil/sembunyi",
          "Kelola FAQ",
          "Perubahan langsung tampil di halaman /tutorial",
        ]),
      ]),
    ],
    guardian: [
      section("sec-guardian-1", "Memulai", [
        step("guardian-login", "LogIn", "Login sebagai wali santri", "Akun wali dibuat otomatis saat ananda diterima, dan dikirim lewat WhatsApp.", [
          "Buka /login dan pilih tab 'Wali Santri'",
          "Masukkan email, nomor HP, atau username (misal w20260001) sesuai pesan dari pesantren",
          "Masukkan kata sandi sementara, lalu buat kata sandi baru saat diminta",
          "Wali dengan lebih dari satu anak menerima satu akun per anak",
        ], "Lupa kata sandi? Hubungi admin pesantren untuk mengatur ulang."),
        step("guardian-home", "LayoutDashboard", "Beranda portal", "Ringkasan ananda dalam satu layar.", [
          "Akses cepat ke menu yang sering dipakai",
          "Tagihan terbaru dan pengumuman terbaru",
          "Menu dikelompokkan: Ananda, Keuangan, Layanan",
        ]),
      ]),
      section("sec-guardian-2", "Memantau ananda", [
        step("guardian-profile", "Users", "Profil anak", "Menu Ananda › Profil Anak.", [
          "Data santri: NIS, kelas, kamar, cabang, program, status",
        ]),
        step("guardian-grades", "Star", "Nilai & rapor", "Menu Ananda › Nilai.", [
          "Nilai per semester dan per mapel, termasuk peringkat",
          "'Download Rapor PDF' mengunduh rapor resmi",
        ]),
        step("guardian-tahfidz", "BookOpen", "Tahfidz", "Menu Ananda › Tahfidz.", [
          "Riwayat setoran dan murajaah, serta progres terhadap target hafalan",
        ]),
        step("guardian-attendance", "CalendarCheck", "Absensi", "Menu Ananda › Absensi.", [
          "Kehadiran kelas, apel asrama, dan shalat berjamaah: Hadir, Izin, Sakit, Alpha",
        ]),
        step("guardian-discipline", "ClipboardCheck", "Kedisiplinan", "Menu Ananda › Kedisiplinan.", [
          "Riwayat pelanggaran dan total poin",
          "'Lihat surat' untuk membaca surat peringatan (SP) yang diterbitkan",
        ]),
      ]),
      section("sec-guardian-3", "Keuangan", [
        step("guardian-bills", "CreditCard", "Tagihan & pembayaran", "Menu Keuangan › Tagihan.", [
          "Daftar tagihan dengan status Lunas, Belum Bayar, atau Terlambat",
          "Kartu Virtual Account menampilkan nomor VA permanen ananda: transfer ke nomor ini dari bank mana pun",
          "Atau klik Bayar pada tagihan dan pilih VA bank, QRIS, atau e-wallet",
          "Status tagihan berubah Lunas otomatis setelah pembayaran berhasil",
        ], "Biaya layanan (jika ada) ditampilkan sebelum membayar. Transfer ke VA melunasi tagihan tertua terlebih dahulu; kelebihan disimpan sebagai kredit."),
        step("guardian-savings", "PiggyBank", "Tabungan", "Menu Keuangan › Tabungan.", [
          "Lihat saldo dan riwayat transaksi",
          "Setor tabungan secara online; saldo bertambah setelah pembayaran dikonfirmasi",
        ]),
        step("guardian-pocket", "Wallet", "Uang saku", "Menu Keuangan › Uang Saku (untuk jajan di kantin, terpisah dari tabungan).", [
          "Lihat saldo, belanja hari ini, dan transaksi terakhir",
          "'Top up' untuk menambah saldo secara online",
          "'Atur batas' untuk menentukan batas belanja harian ananda",
        ]),
      ]),
      section("sec-guardian-4", "Layanan & komunikasi", [
        step("guardian-leave", "DoorOpen", "Perizinan & kepulangan", "Menu Layanan › Perizinan.", [
          "Ajukan izin: jenis izin, tanggal berangkat dan kembali, alasan, siapa yang menjemput, lalu 'Kirim permohonan'",
          "Status: Menunggu → Disetujui/Ditolak oleh musyrif; Anda menerima notifikasi",
          "Jika ananda terlambat kembali, Anda akan diberi tahu",
        ]),
        step("guardian-visits", "Clock", "Jadwal kunjungan", "Menu Layanan › Kunjungan.", [
          "Lihat jadwal kunjungan yang dibuka pesantren",
          "Pilih tanggal dan slot, lalu 'Pesan'",
          "Daftar 'Kunjungan saya' menampilkan booking Anda dan statusnya",
        ]),
        step("guardian-messages", "MessageSquare", "Pesan dengan musyrif", "Menu Layanan › Pesan Musyrif.", [
          "Tulis topik baru (misal 'Kesehatan ananda') lalu klik 'Mulai'",
          "Ketik pesan dan tekan Enter untuk mengirim (Shift+Enter untuk baris baru)",
          "Tanda 'dibaca' muncul saat musyrif sudah membuka pesan",
          "Percakapan yang ditandai selesai akan terbuka kembali jika Anda mengirim pesan baru",
        ]),
        step("guardian-notifications", "Eye", "Notifikasi", "Menu Layanan › Notifikasi.", [
          "Pengumuman pesantren dan pemberitahuan otomatis (tagihan, pelanggaran, izin, klinik)",
          "Klik notifikasi untuk membuka halaman terkait; 'Tandai semua dibaca'",
        ]),
        step("guardian-privacy", "Settings", "Privasi & data", "Menu Layanan › Privasi & Data.", [
          "Lihat dan atur persetujuan (consent)",
          "'Unduh data saya' untuk salinan data",
          "Ajukan permintaan koreksi atau penghapusan data sesuai UU PDP",
        ]),
      ]),
    ],
    student: [
      section("sec-student-1", "Memulai", [
        step("student-login", "LogIn", "Login sebagai santri", "Akun santri dibuat saat diterima.", [
          "Buka /login dan pilih tab 'Santri'",
          "Masukkan NIS (atau username) dan kata sandi sementara",
          "Buat kata sandi baru saat diminta, lalu jangan bagikan kepada siapa pun",
        ]),
        step("student-home", "LayoutDashboard", "Beranda santri", "Ringkasan hari ini.", [
          "Jadwal hari ini, akses cepat, dan nilai terbaru",
        ]),
      ]),
      section("sec-student-2", "Akademik", [
        step("student-schedule", "Clock", "Jadwal pelajaran", "Menu Jadwal.", [
          "Jadwal mingguan per hari: mapel, jam, dan pengajar",
        ]),
        step("student-grades", "Star", "Nilai & rapor", "Menu Nilai.", [
          "Nilai per semester dan per mapel",
          "'Download Rapor PDF' untuk mengunduh rapor",
        ]),
        step("student-tahfidz", "BookOpen", "Hafalan saya", "Menu Tahfidz.", [
          "Riwayat setoran dan murajaah, serta progres terhadap target",
        ]),
        step("student-attendance", "CalendarCheck", "Absensi saya", "Menu Absensi.", [
          "Riwayat kehadiran kelas, apel, dan shalat",
        ]),
      ]),
      section("sec-student-3", "Keuangan & profil", [
        step("student-bills", "CreditCard", "Tagihan saya", "Menu Tagihan.", [
          "Status tagihan dan nomor Virtual Account untuk pembayaran oleh wali",
        ]),
        step("student-savings", "PiggyBank", "Tabungan saya", "Menu Tabungan.", [
          "Saldo dan riwayat setoran/penarikan",
        ]),
        step("student-profile", "Users", "Profil saya", "Menu Profil.", [
          "Data pribadi, kelas, kamar, dan cabang",
          "Hubungi admin jika ada data yang keliru",
        ]),
      ]),
    ],
    faq: [
      faq("faq-1", "Bagaimana jika saya lupa kata sandi?", "Hubungi admin pesantren untuk mengatur ulang kata sandi. Setelah login dengan kata sandi sementara, Anda akan diminta membuat kata sandi baru."),
      faq("faq-2", "Akun saya terkunci, apa yang harus dilakukan?", "Setelah 5 kali salah kata sandi, akun dikunci selama 15 menit. Tunggu lalu coba lagi, atau minta admin mengatur ulang kata sandi."),
      faq("faq-3", "Dari mana wali mendapatkan akun?", "Akun wali dan santri dibuat otomatis saat santri diterima, lalu dikirim lewat WhatsApp oleh pesantren. Wali login dengan email, nomor HP, atau username yang tertera di pesan."),
      faq("faq-4", "Bisakah wali melihat data santri lain?", "Tidak. Wali hanya melihat data anak yang tertaut ke akunnya, dan santri hanya melihat datanya sendiri."),
      faq("faq-5", "Bagaimana cara membayar tagihan?", "Transfer ke nomor Virtual Account ananda (tertera di menu Tagihan), atau klik Bayar pada tagihan dan pilih VA bank, QRIS, atau e-wallet. Status berubah Lunas otomatis."),
      faq("faq-6", "Apa beda tabungan dan uang saku?", "Tabungan adalah simpanan santri. Uang saku adalah saldo jajan untuk kantin dengan batas harian yang dapat diatur wali."),
      faq("faq-7", "Bagaimana cara menghubungi musyrif?", "Wali dapat membuka menu Pesan Musyrif di portal, menulis topik, lalu mengirim pesan. Musyrif membalas dari menu Pesan Wali."),
      faq("faq-8", "Siapa saja yang bisa mengakses sistem ini?", "Staf (Developer, Super Admin, Admin Cabang, Bendahara, Staf Akademik, Musyrif) login di /login/admin. Wali santri dan santri login di /login."),
      faq("faq-9", "Kenapa tombol daftar tidak muncul di website?", "Tombol pendaftaran hanya tampil saat gelombang pendaftaran sedang dibuka. Kartu program menampilkan kapan pendaftaran dibuka atau ditutup."),
      faq("faq-10", "Apakah data saya aman?", "Akses dibatasi per peran dan per cabang, setiap perubahan tercatat di log audit, kata sandi disimpan terenkripsi (hash), dan data dibackup harian secara terenkripsi."),
      faq("faq-11", "Apakah progres tutorial saya tersimpan?", "Ya, tanda 'selesai dibaca' tersimpan di browser yang Anda pakai. Tombol Reset menghapusnya."),
    ],
  };
}
