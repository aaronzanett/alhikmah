import { createStore } from "@/lib/store";
import { mockStudents, type MockStudent } from "@/data/mockData";

/** `program`: id of the PSB program the santri is enrolled in (Admin › Program); drives per-program SPP. */
export type StudentRecord = MockStudent & { graduationYear?: string; program?: string };

/** Single source of truth for santri records (Students page, promotion, alumni, portals). */
export const studentStore = createStore<StudentRecord[]>("students", mockStudents);

export function studentByNis(nis: string): StudentRecord | undefined {
  return studentStore.get().find((s) => s.nis === nis);
}
