import { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill, Section } from "@/components/kit";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { useChild } from "@/hooks/use-child";
import { newId, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { messageStore, threadStore, UNASSIGNED_MUSYRIF } from "@/data/communicationData";

const PortalMessages = () => {
  const { child, nis, guardianName } = useChild();
  const threads = useStore(threadStore).filter((t) => t.nis === nis);
  const messages = useStore(messageStore);
  const [activeId, setActiveId] = useState<string | null>(threads[0]?.id ?? null);
  const [subject, setSubject] = useState("");
  const active = threads.find((t) => t.id === activeId);

  const startThread = () => {
    if (!child || !subject.trim()) return toast.error("Tulis topik percakapan");
    const id = newId("TH");
    threadStore.set((prev) => [{ id, nis: child.nis, student: child.name, branch: child.branch, guardian: guardianName, musyrif: UNASSIGNED_MUSYRIF, subject, status: "Terbuka" }, ...prev]);
    setActiveId(id);
    setSubject("");
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <h2 className="text-base font-bold text-foreground">Pesan dengan Musyrif</h2>
      <div className="flex gap-2">
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Topik baru, misal: Kesehatan ananda" />
        <Button onClick={startThread}><MessageSquarePlus className="h-4 w-4 mr-1" />Mulai</Button>
      </div>
      {threads.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {threads.map((t) => {
            const unread = messages.filter((m) => m.threadId === t.id && m.from === "musyrif" && !m.read).length;
            return (
              <button key={t.id} onClick={() => setActiveId(t.id)}
                className={cn("shrink-0 px-3 py-1.5 rounded-full border text-xs", activeId === t.id ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted")}>
                {t.subject}{unread > 0 && ` (${unread})`}
              </button>
            );
          })}
        </div>
      )}
      {active ? (
        <Section title={<span className="flex items-center gap-2">{active.musyrif} <Pill tone={active.status === "Selesai" ? "success" : "info"}>{active.status}</Pill></span>} description={active.subject}>
          <ChatPanel thread={active} as="wali" author={guardianName} />
        </Section>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada percakapan. Mulai topik baru di atas.</p>
      )}
      <p className="text-[11px] text-muted-foreground">Pesan dibalas pada jam kerja (07.00–21.00). Untuk keadaan darurat hubungi kantor pondok.</p>
    </motion.div>
  );
};

export default PortalMessages;
