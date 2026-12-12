import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Search, Eye, Trash2, Mail, MailOpen, Calendar, User, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { usePagination } from "@/hooks/use-list-controls";
import { Paginator } from "@/components/data/ListControls";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { contactMessageStore, type ContactMessage as Message } from "@/data/schoolData";




export default function ContactMessages() {
  const { toast } = useToast();
  const messages = useStore(contactMessageStore);
  const setMessages = contactMessageStore.set;
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [viewMessage, setViewMessage] = useState<Message | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<Message | null>(null);

  const filtered = useMemo(() => {
    let result = messages;
    if (statusFilter !== "all") {
      result = result.filter((m) => m.status === statusFilter);
    }
    if (subjectFilter !== "all") {
      result = result.filter((m) => m.subject === subjectFilter);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((m) =>
        m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q)
      );
    }
    if (dateFrom) result = result.filter((m) => m.date.slice(0, 10) >= dateFrom);
    if (dateTo) result = result.filter((m) => m.date.slice(0, 10) <= dateTo);
    return result;
  }, [messages, search, statusFilter, subjectFilter, dateFrom, dateTo]);

  const pager = usePagination(filtered);
  const paginated = pager.pageRows;
  const setPage = pager.setPage;

  const unreadCount = messages.filter(m => m.status === "Belum Dibaca").length;

  const subjects = useMemo(() => [...new Set(messages.map(m => m.subject))].sort(), [messages]);

  const handleView = (msg: Message) => {
    setViewMessage(msg);
    if (msg.status === "Belum Dibaca") {
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, status: "Dibaca" as const } : m));
    }
  };

  const handleDelete = () => {
    if (deleteMessage) {
      setMessages(prev => prev.filter(m => m.id !== deleteMessage.id));
      toast({ title: "Pesan berhasil dihapus / Message deleted" });
    }
    setDeleteMessage(null);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="mb-6">
        <h1 className="text-lg font-bold">Pesan Masuk / Incoming Messages</h1>
        <p className="text-sm text-muted-foreground">
          Pesan dari pengunjung melalui form kontak di landing page.
          {unreadCount > 0 && (
            <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">
              <Mail className="h-3 w-3" /> {unreadCount} belum dibaca
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-col gap-3 mb-4">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari pesan... / Search messages..."
            className="w-full rounded-lg border bg-card pl-9 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="Belum Dibaca">Belum Dibaca</SelectItem>
              <SelectItem value="Dibaca">Dibaca</SelectItem>
            </SelectContent>
          </Select>
          <Select value={subjectFilter} onValueChange={(v) => { setSubjectFilter(v); setPage(1); }}>
            <SelectTrigger className="h-8 w-auto min-w-[140px] text-xs">
              <SelectValue placeholder="Subjek" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Subjek</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">Tanggal</span>
            <Input type="date" className="h-8 w-[140px] text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="Dari tanggal" />
            <span className="text-xs text-muted-foreground">–</span>
            <Input type="date" className="h-8 w-[140px] text-xs" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} aria-label="Sampai tanggal" />
          </div>
          {(statusFilter !== "all" || subjectFilter !== "all" || dateFrom || dateTo) && (
            <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={() => { setStatusFilter("all"); setSubjectFilter("all"); setDateFrom(""); setDateTo(""); setPage(1); }}>
              Reset Filter
            </Button>
          )}
        </div>
      </div>

      <div className="bg-card border rounded-xl shadow-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-xs w-10"></TableHead>
              <TableHead className="text-xs">Pengirim / Sender</TableHead>
              <TableHead className="text-xs">Subjek / Subject</TableHead>
              <TableHead className="text-xs">Tanggal / Date</TableHead>
              <TableHead className="text-xs">Status</TableHead>
              <TableHead className="text-xs w-20">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                  Tidak ada pesan / No messages found
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((msg) => (
                <TableRow key={msg.id} className={cn(msg.status === "Belum Dibaca" && "bg-primary/[0.02]")}>
                  <TableCell>
                    {msg.status === "Belum Dibaca" ? (
                      <Mail className="h-4 w-4 text-primary" />
                    ) : (
                      <MailOpen className="h-4 w-4 text-muted-foreground/40" />
                    )}
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className={cn("text-sm", msg.status === "Belum Dibaca" ? "font-semibold" : "font-medium")}>{msg.name}</p>
                      <p className="text-xs text-muted-foreground">{msg.email}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={cn("text-sm", msg.status === "Belum Dibaca" && "font-semibold")}>{msg.subject}</span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{msg.date}</TableCell>
                  <TableCell>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${msg.status === "Belum Dibaca" ? "bg-info/10 text-info" : "bg-muted text-muted-foreground"}`}>
                      {msg.status}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <button onClick={() => handleView(msg)} className="p-1.5 rounded hover:bg-muted" title="Lihat">
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      </button>
                      <button onClick={() => setDeleteMessage(msg)} className="p-1.5 rounded hover:bg-muted" title="Hapus">
                        <Trash2 className="h-4 w-4 text-destructive/70" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Paginator state={pager} unit="pesan" />
      </div>

      {/* View Message Dialog */}
      <Dialog open={!!viewMessage} onOpenChange={() => setViewMessage(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Detail Pesan / Message Detail</DialogTitle>
          </DialogHeader>
          {viewMessage && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-sm">{viewMessage.name}</p>
                  <p className="text-xs text-muted-foreground">{viewMessage.email} · {viewMessage.phone}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {viewMessage.date}</span>
                <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">{viewMessage.subject}</span>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 border">
                <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">{viewMessage.message}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteMessage} onOpenChange={() => setDeleteMessage(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pesan / Delete Message</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus pesan dari {deleteMessage?.name}? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal / Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Hapus / Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
