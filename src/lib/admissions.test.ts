import { describe, expect, it } from "vitest";
import { academicYearFor, getAdmissionWindow, getProgramAdmissions, summarizeAdmissions } from "./admissions";
import type { JadwalItem } from "@/data/registrationData";
import type { ProgramItem } from "@/data/programsData";

const program = (id: string, title: string, admission: ProgramItem["admission"] = "open", order = 1): ProgramItem => ({
  id, title, admission, order, category: "", description: "", iconKey: "", badge: "", status: "Aktif", highlights: [],
  createdAt: "", image: "", level: "", duration: "", schedule: "", overview: "", outcomes: [], tuition: "", quota: "",
});
const wave = (id: string, programId: string | undefined, programName: string, start: string, end: string, status = "Otomatis"): JadwalItem => ({
  id, programId, program: programName, wave: `Gelombang ${id}`, periodStart: start, periodEnd: end, testDate: "", resultDate: "", status,
});

const programs = [program("A", "Tahfidz", "open", 1), program("B", "Reguler", "open", 2), program("C", "Bahasa", "closed", 3), program("D", "Kaligrafi", "none", 4)];
const schedule = [
  wave("1", "A", "Tahfidz", "2026-11-01", "2027-01-15"),
  wave("2", "A", "Tahfidz", "2027-02-01", "2027-03-31"),
  wave("3", "B", "Reguler", "2026-11-15", "2027-02-28"),
  wave("4", "C", "Bahasa", "2026-11-01", "2027-02-28"),
  wave("5", undefined, "Program Lama", "2026-01-01", "2026-02-01"),
];
const TODAY = "2026-12-03";

describe("getProgramAdmissions", () => {
  const list = getProgramAdmissions(programs, schedule, TODAY);

  it("lists PSB programs in order and leaves out programs that do not take registrations", () => {
    expect(list.map((p) => p.title)).toEqual(["Tahfidz", "Reguler", "Bahasa", "Program Lama"]);
  });

  it("follows wave dates for open programs", () => {
    const tahfidz = list[0];
    expect(tahfidz.state).toBe("open");
    expect(tahfidz.current?.id).toBe("1");
    expect(tahfidz.current?.days).toBe(43);
    expect(tahfidz.next?.id).toBe("2");
  });

  it("closes every wave of a program the committee closed, whatever the dates", () => {
    const bahasa = list[2];
    expect(bahasa.state).toBe("closed");
    expect(bahasa.waves.every((w) => w.state === "closed")).toBe(true);
  });

  it("keeps waves of an unknown program as an orphan group", () => {
    expect(list[3].orphan).toBe(true);
    expect(list[3].state).toBe("ended");
  });

  it("a wave closed early does not count as open", () => {
    const l = getProgramAdmissions(programs, [wave("1", "A", "Tahfidz", "2026-11-01", "2027-01-15", "Tertutup")], TODAY);
    expect(l[0].state).toBe("closed");
  });

  it("reads legacy rows that only store the program title", () => {
    const l = getProgramAdmissions(programs, [wave("9", undefined, "Reguler", "2026-11-01", "2027-01-15", "Dibuka")], TODAY);
    expect(l.find((p) => p.id === "B")?.state).toBe("open");
  });
});

describe("summarizeAdmissions", () => {
  it("picks the open program that closes first and the next one to open", () => {
    const s = summarizeAdmissions(getProgramAdmissions(programs, schedule, TODAY));
    expect(s.kind).toBe("open");
    expect(s.closingSoonest?.title).toBe("Tahfidz");
    expect(s.open.map((p) => p.title)).toEqual(["Tahfidz", "Reguler"]);
  });

  it("reports upcoming when nothing is open yet", () => {
    const s = summarizeAdmissions(getProgramAdmissions(programs, schedule, "2026-10-01"));
    expect(s.kind).toBe("upcoming");
    expect(s.openingNext?.title).toBe("Tahfidz");
    expect(s.openingNext?.next?.days).toBe(31);
  });

  it("reports closed when every wave has ended", () => {
    expect(summarizeAdmissions(getProgramAdmissions(programs, schedule, "2027-06-01")).kind).toBe("closed");
  });
});

describe("getAdmissionWindow", () => {
  it("highlights the open wave that closes first", () => {
    const w = getAdmissionWindow(TODAY, schedule, programs);
    expect(w.state).toBe("open");
    expect(w.wave?.id).toBe("1");
    expect(w.academicYear).toBe("2027/2028");
  });
});

describe("academicYearFor", () => {
  it("waves opening from July admit for the next year's intake", () => {
    expect(academicYearFor("2026-11-01")).toBe("2027/2028");
    expect(academicYearFor("2027-02-01")).toBe("2027/2028");
  });
});
