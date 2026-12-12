import { useState } from "react";
import { CheckCircle2, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageShell, Pill } from "@/components/kit";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/contexts/AuthContext";
import { useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useListFilter, usePagination } from "@/hooks/use-list-controls";
import { FilterBar, Paginator } from "@/components/data/ListControls";
import { messageStore, threadStore } from "@/data/communicationData";

const Messages = () => {
  const { scope } = useBranch();
  const { user } = useAuth();
  const threads = scope(useStore(threadStore), (t) => t.branch);
  const messages = useStore(messageStore);
  const [activeId, setActiveId] = useState<string | null>(threads[0]?.id ?? null);
  const active = threads.find((t) => t.id === activeId);

  const meta = (id: string) => {
    const ms = messages.filter((m) => m.threadId === id).sort((a, b) => b.at.localeCompare(a.at));
    return { last: ms[0], unread: ms.filter((m) => m.from === "wali" && !m.read).length };
  };
  const sorted = [...threads].sort((a, b) => (meta(b.id).last?.at ?? "").localeCompare(meta(a.id).last?.at ?? ""));
  const threadFilter = useListFilter(sorted, {
    search: (t) => `${t.guardian} ${t.student} ${t.subject}`,
    searchPlaceholder: "Cari wali / santri / topik...",
    filters: [
      { key: "status", label: "Status", get: (t) => t.status },
      { key: "unread", label: "Baca", get: (t) => (meta(t.id).unread ? "Belum dibaca" : "Sudah dibaca") },
      { key: "musyrif", label: "Musyrif", get: (t) => t.musyrif },
    ],
  });
  const pager = usePagination(threadFilter.filtered);

  const toggleStatus = () => {
    if (!active) return;
    threadStore.set((prev) => prev.map((t) => (t.id === active.id ? { ...t, status: t.status === "Selesai" ? "Terbuka" : "Selesai" } : t)));
  };

  return (
    <PageShell title="Pesan Wali / Guardian Messages" subtitle="Komunikasi langsung antara wali santri dan musyrif">
      <div className="grid md:grid-cols-[300px_1fr] bg-card border rounded-xl overflow-hidden shadow-card">
        <aside className="border-b md:border-b-0 md:border-r flex flex-col">
          <div className="p-3 border-b bg-muted/10"><FilterBar state={threadFilter} className="[&>*]:w-full [&_button[role=combobox]]:w-full" /></div>
          <div className="max-h-[520px] overflow-y-auto flex-1">
          {threadFilter.filtered.length === 0 && <EmptyState title={sorted.length ? "Tidak ada percakapan yang cocok" : "Belum ada percakapan"} icon={MessageSquare} />}
          {pager.pageRows.map((t) => {
            const { last, unread } = meta(t.id);
            return (
              <button key={t.id} onClick={() => setActiveId(t.id)}
                className={cn("w-full text-left px-4 py-3 border-b last:border-0 hover:bg-muted/40 transition-colors", activeId === t.id && "bg-primary/5")}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold truncate">{t.guardian}</p>
                  {unread > 0 && <span className="h-5 min-w-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">{unread}</span>}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">Wali {t.student} · {t.subject}</p>
                {last && <p className="text-[11px] text-muted-foreground/80 truncate mt-0.5">{last.from === "musyrif" ? "Anda: " : ""}{last.body}</p>}
                {last && <p className="text-[9px] text-muted-foreground/60 mt-0.5">{fmtDateTime(last.at)}</p>}
              </button>
            );
          })}
          </div>
          <Paginator state={pager} unit="percakapan" compact />
        </aside>
        <section className="min-w-0">
          {active ? (
            <>
              <div className="px-4 py-3 border-b flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{active.guardian} <span className="text-muted-foreground font-normal">· wali {active.student}</span></p>
                  <p className="text-[11px] text-muted-foreground">{active.subject} · musyrif {active.musyrif}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={active.status === "Selesai" ? "success" : "info"}>{active.status}</Pill>
                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={toggleStatus}>
                    <CheckCircle2 className="h-3 w-3 mr-1" />{active.status === "Selesai" ? "Buka kembali" : "Tandai selesai"}
                  </Button>
                </div>
              </div>
              <ChatPanel thread={active} as="musyrif" author={user?.name ?? "Musyrif"} />
            </>
          ) : <EmptyState title="Pilih percakapan" icon={MessageSquare} />}
        </section>
      </div>
    </PageShell>
  );
};

export default Messages;
