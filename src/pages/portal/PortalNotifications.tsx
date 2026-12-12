import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataList, Pill, Section } from "@/components/kit";
import { useChild } from "@/hooks/use-child";
import { useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { inboxStore } from "@/data/communicationData";

const PortalNotifications = () => {
  const { nis } = useChild();
  const items = useStore(inboxStore).filter((i) => i.nis === nis).sort((a, b) => b.at.localeCompare(a.at));
  const unread = items.filter((i) => !i.read).length;

  const markAll = () => inboxStore.set((prev) => prev.map((i) => (i.nis === nis ? { ...i, read: true } : i)));
  const markOne = (id: string) => inboxStore.set((prev) => prev.map((i) => (i.id === id ? { ...i, read: true } : i)));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-foreground">Notifikasi & Pengumuman</h2>
        {unread > 0 && <Button size="sm" variant="outline" onClick={markAll}><CheckCheck className="h-4 w-4 mr-1" />Tandai semua dibaca</Button>}
      </div>
      <Section>
        <DataList
          rows={items}
          unit="notifikasi"
          filter={{
            search: (i) => `${i.title} ${i.body}`,
            searchPlaceholder: "Cari notifikasi...",
            filters: [
              { key: "category", label: "Kategori", get: (i) => i.category },
              { key: "read", label: "Status", get: (i) => (i.read ? "Sudah dibaca" : "Belum dibaca") },
            ],
            dateRange: { label: "Waktu", get: (i) => i.at },
          }}
          render={(i) => {
            const body = (
              <div className={cn("flex gap-3 px-5 py-3.5", !i.read && "bg-primary/5")}>
                <div className={cn("h-8 w-8 rounded-full flex items-center justify-center shrink-0", i.read ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary")}>
                  <Bell className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={cn("text-sm", !i.read && "font-semibold")}>{i.title}</p>
                    <Pill>{i.category}</Pill>
                  </div>
                  <p className="text-xs text-muted-foreground">{i.body}</p>
                  <p className="text-[10px] text-muted-foreground/70 mt-0.5">{fmtDateTime(i.at)}</p>
                </div>
              </div>
            );
            return i.link
              ? <Link key={i.id} to={i.link} onClick={() => markOne(i.id)} className="block hover:bg-muted/30">{body}</Link>
              : <button key={i.id} onClick={() => markOne(i.id)} className="block w-full text-left hover:bg-muted/30">{body}</button>;
          }}
        />
      </Section>
      <p className="text-[11px] text-muted-foreground">Atur saluran WhatsApp/email di menu <Link to="/portal/privacy" className="underline">Privasi & Data</Link>.</p>
    </motion.div>
  );
};

export default PortalNotifications;
