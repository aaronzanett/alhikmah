import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { useLogo } from "@/contexts/LogoContext";
import { DATA_SUBJECT_RIGHTS } from "@/lib/pdp";

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "1. Data yang kami kumpulkan",
    body: (
      <ul className="list-disc pl-5 space-y-1">
        <li><b>Data santri:</b> nama, NIS, tempat & tanggal lahir, jenis kelamin, foto, kelas, kamar, nilai, absensi, hafalan, catatan kedisiplinan.</li>
        <li><b>Data wali:</b> nama, hubungan, nomor telepon/WhatsApp, email, alamat, pekerjaan (untuk keringanan biaya).</li>
        <li><b>Data spesifik</b> (Pasal 4 ayat 2): catatan kesehatan dari klinik pondok dan data keuangan (tagihan, pembayaran, tabungan, uang saku).</li>
        <li><b>Data tamu:</b> nama, nomor identitas, dan nomor telepon pengunjung untuk keamanan.</li>
      </ul>
    ),
  },
  {
    title: "2. Tujuan & dasar pemrosesan",
    body: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Penyelenggaraan pendidikan & pengasuhan — <i>pemenuhan perjanjian</i> dengan wali (Pasal 20 ayat 2 huruf b).</li>
        <li>Penanganan kesehatan darurat — <i>kepentingan vital</i> santri (huruf d).</li>
        <li>Publikasi foto kegiatan, direktori alumni, dan notifikasi WhatsApp — <i>persetujuan</i> yang dapat ditarik kapan saja (huruf a).</li>
        <li>Pencatatan keuangan & arsip pendidikan — <i>kewajiban hukum</i> (huruf c).</li>
      </ul>
    ),
  },
  {
    title: "3. Data anak",
    body: <p>Santri di bawah umur diproses atas persetujuan orang tua atau wali yang sah (Pasal 25). Wali dapat melihat, mengunduh, dan mengajukan koreksi data anak melalui Portal Wali Santri.</p>,
  },
  {
    title: "4. Penyimpanan & keamanan",
    body: (
      <ul className="list-disc pl-5 space-y-1">
        <li>Akses dibatasi per peran dan per cabang; data sensitif disamarkan di layar dan setiap pembukaan dicatat di log audit.</li>
        <li>Backup harian terenkripsi; sesi otomatis berakhir setelah 30 menit tidak aktif.</li>
        <li>Data disimpan sesuai masa retensi lalu dihapus atau dianonimkan (contoh: data tamu 90 hari, data PSB yang tidak diterima 6 bulan).</li>
      </ul>
    ),
  },
  {
    title: "5. Pihak ketiga",
    body: <p>Kami menggunakan penyedia payment gateway, layanan WhatsApp/email, dan penyimpanan cloud sebagai <i>prosesor data</i> yang terikat perjanjian kerahasiaan. Kami tidak menjual data pribadi.</p>,
  },
  {
    title: "6. Hak Anda",
    body: (
      <ul className="list-disc pl-5 space-y-1">
        {DATA_SUBJECT_RIGHTS.map((r) => <li key={r.key}>{r.label} ({r.article})</li>)}
      </ul>
    ),
  },
  {
    title: "7. Cara mengajukan permintaan",
    body: <p>Ajukan melalui menu <b>Privasi & Data</b> di Portal Wali, atau email ke petugas pelindungan data. Kami menanggapi paling lambat 3×24 jam. Jika terjadi kegagalan pelindungan data, kami memberi tahu Anda paling lambat 3×24 jam (Pasal 46).</p>,
  },
];

const PrivacyPolicy = () => {
  const { institutionName } = useLogo();
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <div className="flex items-center gap-3 mb-2">
        <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><ShieldCheck className="h-5 w-5" /></div>
        <h1 className="text-2xl font-bold">Kebijakan Privasi</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-8">
        {institutionName} berkomitmen melindungi data pribadi santri, wali, dan pegawai sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
      </p>
      <div className="space-y-6 text-sm leading-relaxed">
        {sections.map((s) => (
          <section key={s.title} className="bg-card border rounded-xl p-5">
            <h2 className="font-semibold mb-2">{s.title}</h2>
            <div className="text-muted-foreground">{s.body}</div>
          </section>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground mt-8">
        Dokumen ini adalah draf template untuk ditinjau oleh penasihat hukum pondok sebelum dipublikasikan. Kontak petugas pelindungan data: dpo@pesantren.id
      </p>
    </motion.div>
  );
};

export default PrivacyPolicy;
