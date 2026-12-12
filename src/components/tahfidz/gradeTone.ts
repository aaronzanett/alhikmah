import type { Tone } from "@/components/kit";
import type { TahfidzGrade } from "@/lib/pesantren";

export const gradeTone: Record<TahfidzGrade, Tone> = {
  Mumtaz: "success",
  "Jayyid Jiddan": "primary",
  Jayyid: "info",
  Maqbul: "warning",
  Ulang: "danger",
};
