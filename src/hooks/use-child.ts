import { useAuth } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { studentStore } from "@/data/studentStore";

/**
 * The santri linked to the signed-in guardian/student account.
 * Portal pages must only ever read data for this NIS (row-level isolation).
 */
export function useChild() {
  const { user } = useAuth();
  const students = useStore(studentStore);
  const child = students.find((s) => s.nis === user?.studentId);
  return { child, nis: user?.studentId ?? "__none__", guardianName: user?.name ?? "" };
}
