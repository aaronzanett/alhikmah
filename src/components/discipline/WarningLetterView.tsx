import { useLogo } from "@/contexts/LogoContext";
import { fmtDate } from "@/lib/dates";
import type { WarningLetter, ViolationRecord } from "@/data/disciplineData";

const LEVEL_TEXT = {
  SP1: { title: "SURAT PERINGATAN PERTAMA (SP-1)", action: "pembinaan oleh musyrif dan pemanggilan wali santri" },
  SP2: { title: "SURAT PERINGATAN KEDUA (SP-2)", action: "pemanggilan wali santri dan skorsing kegiatan luar selama 2 pekan" },
  SP3: { title: "SURAT PERINGATAN KETIGA (SP-3)", action: "sidang dewan pengasuh untuk menentukan kelanjutan status santri" },
} as const;

/** Printable warning letter. Rendered inside a dialog; `window.print()` prints only `.print-area`. */
export function WarningLetterView({ letter, records }: { letter: WarningLetter; records: ViolationRecord[] }) {
  const { institutionName } = useLogo();
  const t = LEVEL_TEXT[letter.level];
  return (
    <div className="print-area bg-white text-neutral-900 rounded-lg border p-8 text-[13px] leading-relaxed font-serif">
      <div className="text-center border-b-2 border-neutral-800 pb-3 mb-5">
        <p className="text-base font-bold uppercase tracking-wide">{institutionName}</p>
        <p className="text-xs">Bagian Kesantrian · Cabang {letter.branch}</p>
      </div>
      <p className="text-center font-bold underline">{t.title}</p>
      <p className="text-center text-xs mb-5">Nomor: {letter.number}</p>
      <p>Yang bertanda tangan di bawah ini, Bagian Kesantrian {institutionName}, memberikan peringatan kepada:</p>
      <table className="my-3 ml-4">
        <tbody>
          <tr><td className="pr-4">Nama</td><td>: {letter.student}</td></tr>
          <tr><td className="pr-4">NIS</td><td>: {letter.nis}</td></tr>
          <tr><td className="pr-4">Akumulasi poin</td><td>: {letter.points} poin</td></tr>
        </tbody>
      </table>
      <p>atas pelanggaran tata tertib pondok sebagai berikut:</p>
      <ol className="list-decimal ml-8 my-2">
        {records.map((r) => (
          <li key={r.id}>{fmtDate(r.date)} — {r.violation} ({r.points} poin)</li>
        ))}
      </ol>
      <p className="mt-3">
        Sesuai tata tertib, santri yang bersangkutan dikenakan {t.action}. Kami mohon kerja sama Bapak/Ibu wali santri
        untuk turut membimbing ananda. Semoga Allah SWT senantiasa memberi hidayah dan taufik-Nya.
      </p>
      <div className="mt-8 flex justify-end">
        <div className="text-center">
          <p>{fmtDate(letter.issuedAt)}</p>
          <p>Bagian Kesantrian,</p>
          <div className="h-14" />
          <p className="font-bold underline">{letter.issuedBy}</p>
        </div>
      </div>
    </div>
  );
}
