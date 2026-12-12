import { createStore } from "@/lib/store";
import { dayOffset, seeded } from "@/lib/dates";
import { mockStudents } from "@/data/mockData";
import { SURAHS } from "@/data/quran";
import type { TahfidzGrade, TahfidzLog } from "@/lib/pesantren";

export interface TahfidzTarget {
  nis: string;
  /** Juz target for the current academic year. */
  targetJuz: number;
  /** Juz already completed (memorized & tested). */
  completedJuz: number[];
  /** Juz currently being memorized. */
  currentJuz: number;
  halaqah: string;
  ustadz: string;
}

const USTADZ = ["Ust. Abdullah Hafidz", "Ust. Mahmud Al-Hafiz", "Ustz. Khadijah Hafizhah", "Ustz. Ummu Salamah"];
const GRADES: TahfidzGrade[] = ["Mumtaz", "Mumtaz", "Jayyid Jiddan", "Jayyid Jiddan", "Jayyid", "Maqbul", "Ulang"];

const rand = seeded(2026);
const active = mockStudents.filter((s) => s.status === "Aktif");

const targets: TahfidzTarget[] = active.map((s, i) => {
  const done = 1 + Math.floor(rand() * 6); // 1–6 juz done, memorized backwards from juz 30
  const completed = Array.from({ length: done }, (_, k) => 30 - k);
  const female = s.gender === "P";
  return {
    nis: s.nis,
    targetJuz: [3, 5, 5, 7, 10][i % 5],
    completedJuz: completed,
    currentJuz: 30 - done,
    halaqah: `Halaqah ${female ? "Putri" : "Putra"} ${(i % 3) + 1}`,
    ustadz: USTADZ[(female ? 2 : 0) + (i % 2)],
  };
});

function surahInJuz(juz: number) {
  const list = SURAHS.filter((s) => s.juz === juz);
  return list.length ? list[Math.floor(rand() * list.length)] : SURAHS.filter((s) => s.juz < juz).slice(-1)[0];
}

const logs: TahfidzLog[] = [];
let n = 0;
for (const s of active) {
  const t = targets.find((x) => x.nis === s.nis)!;
  for (let day = 13; day >= 0; day--) {
    if (rand() < 0.25) continue; // not every day has a setoran
    const surah = surahInJuz(t.currentJuz);
    const from = 1 + Math.floor(rand() * Math.max(1, surah.ayat - 8));
    const to = Math.min(surah.ayat, from + 3 + Math.floor(rand() * 6));
    logs.push({
      id: `THF-${++n}`, date: dayOffset(-day), nis: s.nis, student: s.name, branch: s.branch,
      type: "Setoran", juz: t.currentJuz, surah: surah.name, fromAyah: from, toAyah: to,
      grade: GRADES[Math.floor(rand() * GRADES.length)], ustadz: t.ustadz,
    });
    if (rand() < 0.6) {
      const mj = t.completedJuz[Math.floor(rand() * t.completedJuz.length)];
      const ms = surahInJuz(mj);
      logs.push({
        id: `THF-${++n}`, date: dayOffset(-day), nis: s.nis, student: s.name, branch: s.branch,
        type: "Murajaah", juz: mj, surah: ms.name, fromAyah: 1, toAyah: ms.ayat,
        grade: GRADES[Math.floor(rand() * 5)], ustadz: t.ustadz,
      });
    }
  }
}

export const tahfidzTargetStore = createStore<TahfidzTarget[]>("tahfidz_targets", targets);
export const tahfidzLogStore = createStore<TahfidzLog[]>("tahfidz_logs", logs.sort((a, b) => b.date.localeCompare(a.date)));
export const TAHFIDZ_USTADZ = USTADZ;
