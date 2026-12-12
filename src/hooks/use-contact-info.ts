import { useMemo } from "react";
import { Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { contactInfoStore } from "@/data/schoolData";

/** Contact details shown on the site, grouped the way visitors look for them. Edited in Admin › Kontak. */
const GROUPS: { title: string; types: string[]; icon: LucideIcon }[] = [
  { title: "Alamat", types: ["Alamat"], icon: MapPin },
  { title: "Telepon & WhatsApp", types: ["Telepon", "WhatsApp"], icon: Phone },
  { title: "Email", types: ["Email"], icon: Mail },
  { title: "Jam Operasional", types: ["Jam Operasional"], icon: Clock },
];

export function useContactGroups() {
  const items = useStore(contactInfoStore);
  return useMemo(() => {
    const active = items.filter((c) => c.isActive === "Aktif");
    return GROUPS.map((g) => ({ ...g, items: active.filter((c) => g.types.includes(c.type)) })).filter((g) => g.items.length > 0);
  }, [items]);
}
