import { describe, expect, it } from "vitest";
import { currentSemester, normalizeSemester, semesterOptions } from "./semesters";

describe("semesters", () => {
  it("normalizes old labels to the academic-year form", () => {
    expect(normalizeSemester("Ganjil 2024")).toBe("Ganjil 2024/2025");
    expect(normalizeSemester("genap 2024")).toBe("Genap 2024/2025");
    expect(normalizeSemester("Genap 2024/2025")).toBe("Genap 2024/2025");
    expect(normalizeSemester("Pendek")).toBe("Pendek");
  });

  it("knows the current semester", () => {
    expect(currentSemester(new Date(2026, 11, 7))).toBe("Ganjil 2026/2027");
    expect(currentSemester(new Date(2027, 1, 1))).toBe("Genap 2026/2027");
  });

  it("lists every semester from the oldest in the data to the next one", () => {
    expect(semesterOptions(["Ganjil 2025", "Genap 2025/2026"], new Date(2026, 11, 7))).toEqual([
      "Ganjil 2025/2026",
      "Genap 2025/2026",
      "Ganjil 2026/2027",
      "Genap 2026/2027",
    ]);
    expect(semesterOptions([], new Date(2026, 2, 1))).toEqual(["Genap 2025/2026", "Ganjil 2026/2027"]);
  });
});
