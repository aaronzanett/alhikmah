import { describe, expect, it } from "vitest";
import {
  formatLateness, isOverdue, minutesLate, pendingWarnings, tahfidzProgress, totalPoints, warningLevel, type TahfidzLog,
} from "./pesantren";
import { SURAHS, TOTAL_AYAT } from "@/data/quran";

describe("quran reference data", () => {
  it("has 114 surahs and 6236 ayat", () => {
    expect(SURAHS).toHaveLength(114);
    expect(TOTAL_AYAT).toBe(6236);
  });
  it("juz numbers never decrease", () => {
    for (let i = 1; i < SURAHS.length; i++) expect(SURAHS[i].juz).toBeGreaterThanOrEqual(SURAHS[i - 1].juz);
  });
});

describe("tahfidzProgress", () => {
  const base = { nis: "1", student: "A", branch: "Pusat", juz: 30, surah: "An-Naba'", ustadz: "U" };
  const logs: TahfidzLog[] = [
    { ...base, id: "1", date: "2026-03-01", type: "Setoran", fromAyah: 1, toAyah: 10, grade: "Mumtaz" },
    { ...base, id: "2", date: "2026-03-02", type: "Setoran", fromAyah: 11, toAyah: 20, grade: "Ulang" },
    { ...base, id: "3", date: "2026-03-03", type: "Setoran", fromAyah: 11, toAyah: 20, grade: "Jayyid" },
    { ...base, id: "4", date: "2026-03-03", type: "Murajaah", fromAyah: 1, toAyah: 40, grade: "Jayyid" },
  ];

  it("counts only passed setoran ayat", () => {
    const p = tahfidzProgress(logs, [30, 29], 5);
    expect(p.newAyat).toBe(20);
    expect(p.repeatCount).toBe(1);
    expect(p.murajaahSessions).toBe(1);
    expect(p.lastSetoran?.id).toBe("3");
  });

  it("computes percent of target and dedupes juz", () => {
    expect(tahfidzProgress([], [30, 30, 29], 4).percentOfTarget).toBe(50);
    expect(tahfidzProgress([], [1, 2, 3, 4, 5, 6], 3).percentOfTarget).toBe(100);
    expect(tahfidzProgress([], [31, 0, 1], 2).completedJuz).toEqual([1]);
  });
});

describe("discipline points", () => {
  it("ignores cancelled records", () => {
    expect(totalPoints([{ points: 25 }, { points: 50, status: "Dibatalkan" }, { points: 10, status: "Aktif" }])).toBe(35);
  });

  it("maps points to warning letters", () => {
    expect(warningLevel(49)).toBeNull();
    expect(warningLevel(50)).toBe("SP1");
    expect(warningLevel(100)).toBe("SP2");
    expect(warningLevel(170)).toBe("SP3");
  });

  it("lists cumulative letters not yet issued", () => {
    expect(pendingWarnings(120, [])).toEqual(["SP1", "SP2"]);
    expect(pendingWarnings(120, ["SP1"])).toEqual(["SP2"]);
    expect(pendingWarnings(20, [])).toEqual([]);
  });

  it("rejects non-increasing thresholds", () => {
    expect(() => warningLevel(10, { SP1: 50, SP2: 50, SP3: 100 })).toThrow();
  });
});

describe("leave lateness", () => {
  const now = new Date("2026-03-15T18:30:00+07:00");
  it("flags students still out after the expected return", () => {
    const leave = { status: "Keluar" as const, expectedReturn: "2026-03-15T17:00:00+07:00" };
    expect(minutesLate(leave, now)).toBe(90);
    expect(isOverdue(leave, now)).toBe(true);
  });
  it("is not overdue before the expected return", () => {
    expect(isOverdue({ status: "Keluar", expectedReturn: "2026-03-15T20:00:00+07:00" }, now)).toBe(false);
  });
  it("measures lateness of a completed return", () => {
    expect(minutesLate({ status: "Kembali", expectedReturn: "2026-03-14T17:00:00+07:00", returnedAt: "2026-03-14T17:45:00+07:00" }, now)).toBe(45);
  });
  it("formats durations", () => {
    expect(formatLateness(0)).toBe("Tepat waktu");
    expect(formatLateness(90)).toBe("1 jam 30 menit");
    expect(formatLateness(1500)).toBe("1 hari 1 jam");
  });
});
