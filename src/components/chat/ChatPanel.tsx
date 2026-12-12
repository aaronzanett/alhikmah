import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { newId, useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/dates";
import { messageStore, threadStore, UNASSIGNED_MUSYRIF, type ChatThread } from "@/data/communicationData";

/** Conversation view shared by the musyrif inbox and the guardian portal. */
export function ChatPanel({ thread, as, author }: { thread: ChatThread; as: "wali" | "musyrif"; author: string }) {
  const messages = useStore(messageStore).filter((m) => m.threadId === thread.id).sort((a, b) => a.at.localeCompare(b.at));
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  // Mark the other side's messages as read when the thread is opened.
  useEffect(() => {
    if (messageStore.get().some((m) => m.threadId === thread.id && m.from !== as && !m.read)) {
      messageStore.set((prev) => prev.map((m) => (m.threadId === thread.id && m.from !== as ? { ...m, read: true } : m)));
    }
  }, [thread.id, as, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length]);

  const send = () => {
    const body = draft.trim();
    if (!body) return;
    messageStore.set((prev) => [...prev, { id: newId("M"), threadId: thread.id, from: as, author, body, at: new Date().toISOString(), read: false }]);
    // A new message reopens a finished conversation, and the first musyrif to answer an unassigned one takes it.
    const claim = as === "musyrif" && (!thread.musyrif || thread.musyrif === UNASSIGNED_MUSYRIF);
    if (thread.status === "Selesai" || claim) {
      threadStore.set((prev) => prev.map((t) => (t.id === thread.id ? { ...t, status: "Terbuka", ...(claim ? { musyrif: author } : {}) } : t)));
    }
    setDraft("");
  };

  return (
    <div className="flex flex-col h-[520px] max-h-[70vh]">
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/20">
        {messages.map((m) => {
          const mine = m.from === as;
          return (
            <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm", mine ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-card border rounded-bl-sm")}>
                {!mine && <p className="text-[10px] font-semibold opacity-70 mb-0.5">{m.author}</p>}
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className={cn("text-[9px] mt-1 text-right", mine ? "opacity-70" : "text-muted-foreground")}>
                  {fmtDateTime(m.at)}{mine && (m.read ? " · dibaca" : " · terkirim")}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form
        className="border-t p-3 flex gap-2 items-end bg-card"
        onSubmit={(e) => { e.preventDefault(); send(); }}
      >
        <Textarea
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={thread.status === "Selesai" ? "Percakapan ditandai selesai — kirim pesan untuk membuka kembali" : "Tulis pesan..."}
          className="min-h-[40px] resize-none"
          aria-label="Pesan"
        />
        <Button type="submit" size="icon" aria-label="Kirim"><Send className="h-4 w-4" /></Button>
      </form>
    </div>
  );
}
