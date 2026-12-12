import { describe, expect, it } from "vitest";
import { DEFAULT_TIERS, allLevels, nextClassName, splitClassName, tierOfClass, type EducationTier } from "./educationTiers";
import { fillTemplate, waNumber, withAdmissionDefaults } from "./admissionSettings";

describe("education tiers", () => {
  it("moves a class up one level and graduates the last level", () => {
    expect(nextClassName(DEFAULT_TIERS, "VII-A")).toBe("VIII-A");
    expect(nextClassName(DEFAULT_TIERS, "VIII-A")).toBe("IX-A");
    expect(nextClassName(DEFAULT_TIERS, "IX-A")).toBeNull();
    expect(nextClassName(DEFAULT_TIERS, "XI B")).toBe("XII B");
    expect(nextClassName(DEFAULT_TIERS, "XII-IPA")).toBeNull();
  });

  it("continues into the next tier when configured, and flags unknown levels", () => {
    const tiers: EducationTier[] = [
      { id: "mts", name: "MTs", levels: ["VII", "VIII", "IX"], after: "ma", order: 1 },
      { id: "ma", name: "MA", levels: ["X", "XI", "XII"], after: "alumni", order: 2 },
    ];
    expect(nextClassName(tiers, "IX-A")).toBe("X-A");
    expect(nextClassName(tiers, "Ula-1")).toBeUndefined();
    expect(tierOfClass(tiers, "VIII-C")?.name).toBe("MTs");
    expect(allLevels(tiers).map((l) => l.level)).toEqual(["VII", "VIII", "IX", "X", "XI", "XII"]);
    expect(splitClassName("X-A")).toEqual({ level: "X", suffix: "-A" });
  });
});

describe("admission settings", () => {
  it("fills the message template and keeps unknown placeholders", () => {
    expect(fillTemplate("Halo {wali}, NIS {nis} {lain}", { wali: "Pak Ahmad", nis: "20260001" })).toBe("Halo Pak Ahmad, NIS 20260001 {lain}");
  });
  it("normalises Indonesian WhatsApp numbers", () => {
    expect(waNumber("0812-3456-7890")).toBe("6281234567890");
    expect(waNumber("+62 812 3456 7890")).toBe("6281234567890");
    expect(waNumber("81234567890")).toBe("6281234567890");
  });
  it("clamps settings to safe values", () => {
    expect(withAdmissionDefaults({ nisDigits: 9, passwordLength: 4, waTemplate: "  " })).toMatchObject({ nisDigits: 6, passwordLength: 8, acceptedStatus: "Lulus Seleksi" });
  });
});
