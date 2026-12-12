import { motion } from "framer-motion";
import { TahfidzSummary } from "@/components/tahfidz/TahfidzWidgets";
import { EmptyState } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { useStore } from "@/lib/store";
import { tahfidzProgress } from "@/lib/pesantren";
import { tahfidzLogStore, tahfidzTargetStore } from "@/data/tahfidzData";

/** Used by both the guardian portal and the student portal. */
const PortalTahfidz = ({ heading = "Hafalan Al-Qur'an" }: { heading?: string }) => {
  const { child, nis } = useChild();
  const logs = useStore(tahfidzLogStore).filter((l) => l.nis === nis);
  const target = useStore(tahfidzTargetStore).find((t) => t.nis === nis);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <h2 className="text-base font-bold text-foreground">{heading}</h2>
      {child && target ? (
        <TahfidzSummary
          name={child.name}
          progress={tahfidzProgress(logs, target.completedJuz, target.targetJuz)}
          currentJuz={target.currentJuz}
          halaqah={target.halaqah}
          ustadz={target.ustadz}
          logs={logs}
        />
      ) : (
        <EmptyState title="Data tahfidz belum tersedia" />
      )}
    </motion.div>
  );
};

export default PortalTahfidz;
