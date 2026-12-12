import { useState } from "react";
import { Bell, CheckCheck, Mail, MessageCircle, RefreshCw, Send, Smartphone, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { DataTable, DataList, MiniStat, PageShell, Pill, Section, type Tone } from "@/components/kit";
import { ALL_BRANCHES, useBranch } from "@/contexts/BranchContext";
import { useAuth, usePermissions } from "@/contexts/AuthContext";
import { newId, useStore } from "@/lib/store";
import { fmtDateTime, localDay, today } from "@/lib/dates";
import {
  CHANNEL_LABEL, announcementStore, deliveryLogStore, inboxStore, templateStore,
  type Channel, type DeliveryLog, type NotificationTemplate,
} from "@/data/communicationData";
import { studentStore } from "@/data/studentStore";

const statusTone: Record<DeliveryLog["status"], Tone> = { Terkirim: "info", Dibaca: "success", Gagal: "danger", Antre: "warning" };
const channelIcon: Record<Channel, typeof Mail> = { whatsapp: MessageCircle, email: Mail, push: Smartphone };
const CHANNELS: Channel[] = ["whatsapp", "email", "push"];

const Notifications = () => {
  const { scope, branch } = useBranch();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canManage = can("notifications.manage");
  const templates = useStore(templateStore);
  const logs = scope(useStore(deliveryLogStore), (l) => (l.branch === "all" ? undefined : l.branch));
  const announcements = useStore(announcementStore).filter((a) => branch === ALL_BRANCHES || a.branch === "all" || a.branch === branch);
  const students = scope(useStore(studentStore), (s) => s.branch).filter((s) => s.status === "Aktif");

  const classes = [...new Set(students.map((s) => s.class))].sort();
  const [compose, setCompose] = useState({ title: "", body: "", audience: "all", channels: { whatsapp: true, email: false, push: true } as Record<Channel, boolean> });
  const [editTpl, setEditTpl] = useState<NotificationTemplate | null>(null);

  const audienceStudents = compose.audience === "all" ? students : students.filter((s) => s.class === compose.audience);
  const sent = logs.filter((l) => localDay(l.at) === today());

  const send = () => {
    const channels = CHANNELS.filter((c) => compose.channels[c]);
    if (!compose.title.trim() || !compose.body.trim()) return toast.error("Judul dan isi wajib diisi");
    if (!channels.length) return toast.error("Pilih minimal satu saluran");
    const at = new Date().toISOString();
    const audienceLabel = compose.audience === "all" ? `Semua wali${branch === ALL_BRANCHES ? "" : ` ${branch}`}` : `Wali kelas ${compose.audience}`;
    announcementStore.set((prev) => [{
      id: newId("PNG"), title: compose.title, body: compose.body, audience: audienceLabel, branch: branch === ALL_BRANCHES ? "all" : branch,
      channels, sentAt: at, sentBy: user?.name ?? "-", recipients: audienceStudents.length,
    }, ...prev]);
    deliveryLogStore.set((prev) => [
      ...channels.map((c) => ({
        id: newId("DL"), at, recipient: `${audienceStudents.length} wali`, student: "-", branch: branch === ALL_BRANCHES ? "all" : branch,
        channel: c, subject: compose.title, status: "Antre" as const,
      })),
      ...prev,
    ]);
    // Guardians see announcements in their portal inbox.
    inboxStore.set((prev) => [
      ...audienceStudents.map((s) => ({ id: newId("IN"), nis: s.nis, at, title: compose.title, body: compose.body, category: "Pengumuman" as const, read: false })),
      ...prev,
    ]);
    toast.success(`Pengumuman dikirim ke ${audienceStudents.length} wali`, { description: channels.map((c) => CHANNEL_LABEL[c]).join(", ") });
    setCompose((c) => ({ ...c, title: "", body: "" }));
  };

  const saveTemplate = () => {
    if (!editTpl) return;
    templateStore.set((prev) => prev.map((t) => (t.key === editTpl.key ? editTpl : t)));
    toast.success("Template disimpan");
    setEditTpl(null);
  };

  const toggleTemplate = (key: string, patch: Partial<NotificationTemplate>) =>
    templateStore.set((prev) => prev.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  const retry = (l: DeliveryLog) => {
    deliveryLogStore.set((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: "Antre", error: undefined } : x)));
    toast("Dimasukkan ulang ke antrean");
  };

  return (
    <PageShell title="Notifikasi & Pengumuman" subtitle="WhatsApp, email, dan push ke wali santri — otomatis maupun manual">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Send} label="Terkirim hari ini" value={sent.length} />
        <MiniStat icon={CheckCheck} label="Dibaca" value={logs.filter((l) => l.status === "Dibaca").length} tone="success" />
        <MiniStat icon={XCircle} label="Gagal" value={logs.filter((l) => l.status === "Gagal").length} tone="danger" />
        <MiniStat icon={Bell} label="Template otomatis aktif" value={`${templates.filter((t) => t.enabled).length}/${templates.length}`} tone="info" />
      </div>

      <Tabs defaultValue={canManage ? "compose" : "log"}>
        <TabsList className="flex-wrap h-auto">
          {canManage && <TabsTrigger value="compose">Kirim Pengumuman</TabsTrigger>}
          <TabsTrigger value="templates">Notifikasi Otomatis</TabsTrigger>
          <TabsTrigger value="log">Log Pengiriman</TabsTrigger>
          <TabsTrigger value="history">Riwayat Pengumuman</TabsTrigger>
        </TabsList>

        {canManage && (
          <TabsContent value="compose" className="mt-4 grid lg:grid-cols-5 gap-4">
            <Section title="Tulis pengumuman" className="lg:col-span-3">
              <div className="p-5 space-y-3">
                <div className="space-y-1.5"><Label>Judul</Label><Input value={compose.title} onChange={(e) => setCompose((c) => ({ ...c, title: e.target.value }))} placeholder="Libur Maulid Nabi" /></div>
                <div className="space-y-1.5"><Label>Isi</Label><Textarea rows={5} value={compose.body} onChange={(e) => setCompose((c) => ({ ...c, body: e.target.value }))} /></div>
                <div className="space-y-1.5">
                  <Label>Penerima</Label>
                  <Select value={compose.audience} onValueChange={(v) => setCompose((c) => ({ ...c, audience: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua wali ({branch === ALL_BRANCHES ? "semua cabang" : branch})</SelectItem>
                      {classes.map((c) => <SelectItem key={c} value={c}>Wali kelas {c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-wrap gap-4">
                  {CHANNELS.map((c) => {
                    const Icon = channelIcon[c];
                    return (
                      <label key={c} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={compose.channels[c]} onCheckedChange={(v) => setCompose((s) => ({ ...s, channels: { ...s.channels, [c]: v === true } }))} />
                        <Icon className="h-4 w-4 text-muted-foreground" />{CHANNEL_LABEL[c]}
                      </label>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted-foreground">{audienceStudents.length} wali · WhatsApp hanya ke wali yang memberi persetujuan</p>
                  <Button onClick={send}><Send className="h-4 w-4 mr-1" />Kirim</Button>
                </div>
              </div>
            </Section>
            <Section title="Pratinjau WhatsApp" className="lg:col-span-2">
              <div className="p-5 bg-[#e5ddd5] dark:bg-muted/40 min-h-[220px]">
                <div className="max-w-[85%] bg-white dark:bg-card rounded-lg rounded-tl-none shadow p-3 text-sm space-y-1">
                  <p className="font-semibold">{compose.title || "Judul pengumuman"}</p>
                  <p className="whitespace-pre-wrap text-[13px]">{compose.body || "Isi pengumuman akan tampil di sini."}</p>
                  <p className="text-[10px] text-right text-muted-foreground">Pesantren Al-Hikmah</p>
                </div>
              </div>
            </Section>
          </TabsContent>
        )}

        <TabsContent value="templates" className="mt-4">
          <Section title="Pemicu notifikasi otomatis" description="Dikirim oleh sistem saat peristiwa terjadi. Variabel dalam {kurung kurawal} diisi otomatis.">
            <DataTable
              rows={templates}
              unit="template"
              filter={{
                search: (t) => `${t.name} ${t.body}`,
                searchPlaceholder: "Cari peristiwa / isi template...",
                filters: [
                  { key: "category", label: "Kategori", get: (t) => t.category },
                  { key: "enabled", label: "Status", get: (t) => (t.enabled ? "Aktif" : "Nonaktif") },
                  { key: "channel", label: "Saluran", get: (t) => CHANNELS.filter((c) => t.channels[c]).map((c) => CHANNEL_LABEL[c]) },
                ],
              }}
              rowKey={(t) => t.key}
              columns={[
                { header: "Peristiwa", cell: (t) => <div><p className="font-medium text-sm">{t.name}</p><p className="text-[11px] text-muted-foreground max-w-[360px] truncate">{t.body}</p></div> },
                { header: "Kategori", cell: (t) => <Pill>{t.category}</Pill> },
                { header: "Saluran", cell: (t) => (
                  <div className="flex gap-1">
                    {CHANNELS.map((c) => {
                      const Icon = channelIcon[c];
                      return (
                        <button key={c} disabled={!canManage} onClick={() => toggleTemplate(t.key, { channels: { ...t.channels, [c]: !t.channels[c] } })}
                          className={`p-1.5 rounded-md border ${t.channels[c] ? "bg-primary/10 text-primary border-primary/30" : "text-muted-foreground/50"}`} title={CHANNEL_LABEL[c]} aria-pressed={t.channels[c]}>
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      );
                    })}
                  </div>
                ) },
                { header: "Aktif", cell: (t) => <Switch checked={t.enabled} disabled={!canManage} onCheckedChange={(v) => toggleTemplate(t.key, { enabled: v })} /> },
                { header: "", cell: (t) => canManage ? <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditTpl({ ...t })}>Ubah</Button> : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="log" className="mt-4">
          <Section title="Log pengiriman">
            <DataTable
              rows={logs}
              unit="pengiriman"
              filter={{
                search: (l) => `${l.recipient} ${l.student} ${l.subject}`,
                searchPlaceholder: "Cari penerima / santri / perihal...",
                filters: [
                  { key: "status", label: "Status", get: (l) => l.status },
                  { key: "channel", label: "Saluran", get: (l) => CHANNEL_LABEL[l.channel] },
                  { key: "subject", label: "Perihal", get: (l) => l.subject },
                  { key: "branch", label: "Cabang", get: (l) => (l.branch === "all" ? "Semua cabang" : l.branch) },
                ],
                dateRange: { label: "Waktu", get: (l) => l.at },
              }}
              rowKey={(l) => l.id}
              columns={[
                { header: "Waktu", cell: (l) => <span className="text-xs whitespace-nowrap">{fmtDateTime(l.at)}</span> },
                { header: "Penerima", cell: (l) => <div><p className="text-sm">{l.recipient}</p>{l.student !== "-" && <p className="text-[10px] text-muted-foreground">Wali {l.student}</p>}</div> },
                { header: "Saluran", cell: (l) => { const Icon = channelIcon[l.channel]; return <span className="flex items-center gap-1 text-xs"><Icon className="h-3.5 w-3.5" />{CHANNEL_LABEL[l.channel]}</span>; } },
                { header: "Perihal", cell: (l) => <span className="text-xs">{l.subject}</span> },
                { header: "Status", cell: (l) => <div><Pill tone={statusTone[l.status]}>{l.status}</Pill>{l.error && <p className="text-[10px] text-red-600 mt-0.5">{l.error}</p>}</div> },
                { header: "", cell: (l) => l.status === "Gagal" && canManage ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => retry(l)}><RefreshCw className="h-3 w-3 mr-1" />Ulangi</Button> : null },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Section title="Riwayat pengumuman">
          <DataList
            rows={announcements}
            rowKey={(a) => a.id}
            unit="pengumuman"
            filter={{
              search: (a) => `${a.title} ${a.body}`,
              searchPlaceholder: "Cari judul / isi...",
              filters: [
                { key: "audience", label: "Penerima", get: (a) => a.audience },
                { key: "channel", label: "Saluran", get: (a) => a.channels.map((c) => CHANNEL_LABEL[c]) },
                { key: "sentBy", label: "Pengirim", get: (a) => a.sentBy },
              ],
              dateRange: { label: "Dikirim", get: (a) => a.sentAt },
            }}
            render={(a) => (
            <div className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{a.title}</p>
                  <p className="text-[11px] text-muted-foreground">{fmtDateTime(a.sentAt)} · {a.sentBy} · {a.audience} · {a.recipients} penerima</p>
                </div>
                <div className="flex gap-1">{a.channels.map((c) => <Pill key={c} tone="primary">{CHANNEL_LABEL[c]}</Pill>)}</div>
              </div>
              <p className="text-sm mt-2 text-muted-foreground">{a.body}</p>
            </div>
            )}
          />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={!!editTpl} onOpenChange={(o) => !o && setEditTpl(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Ubah template · {editTpl?.name}</DialogTitle></DialogHeader>
          {editTpl && (
            <div className="space-y-2">
              <Textarea rows={5} value={editTpl.body} onChange={(e) => setEditTpl({ ...editTpl, body: e.target.value })} />
              <p className="text-[11px] text-muted-foreground">Variabel: {[...new Set(editTpl.body.match(/\{[a-z_]+\}/g) ?? [])].join(" ")}</p>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setEditTpl(null)}>Batal</Button><Button onClick={saveTemplate}>Simpan</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default Notifications;
