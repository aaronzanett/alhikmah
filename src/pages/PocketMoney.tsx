import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Ban, CreditCard, Loader2, Printer, QrCode, ScanLine, ShoppingBag, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, MiniStat, PageShell, Pill, ProgressBar, Section } from "@/components/kit";
import { useBranch } from "@/contexts/BranchContext";
import { usePermissions } from "@/contexts/AuthContext";
import { useLogo } from "@/contexts/LogoContext";
import { useStore } from "@/lib/store";
import { useAudit } from "@/lib/audit";
import { formatRupiah, parseRupiah } from "@/lib/finance";
import { api, ApiError } from "@/lib/api";
import { fmtDateTime, localDay, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MERCHANTS, pocketAccountStore, pocketTxStore, spentOn, type PocketMoneyAccount } from "@/data/pocketMoneyData";

const PocketMoney = () => {
  const { scope } = useBranch();
  const { can } = usePermissions();
  const { institutionName } = useLogo();
  const audit = useAudit();
  const canManage = can("pocket_money.manage");
  const accounts = scope(useStore(pocketAccountStore), (a) => a.branch);
  const allTxs = useStore(pocketTxStore);
  const nisInScope = useMemo(() => new Set(accounts.map((a) => a.nis)), [accounts]);
  const txs = allTxs.filter((t) => nisInScope.has(t.nis));

  const [edit, setEdit] = useState<PocketMoneyAccount | null>(null);
  const [topUp, setTopUp] = useState<PocketMoneyAccount | null>(null);
  const [topUpAmount, setTopUpAmount] = useState("50000");
  const [card, setCard] = useState<PocketMoneyAccount | null>(null);
  // Canteen cashier: charges go through the server (POST /api/pocket/charge)
  const [scan, setScan] = useState("");
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState(MERCHANTS[0]);
  const [lastResult, setLastResult] = useState<{ ok: boolean; text: string } | null>(null);

  const todaySpend = (nis: string) => spentOn(allTxs, nis, today());
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const spentToday = accounts.reduce((s, a) => s + todaySpend(a.nis), 0);
  const rejectedToday = txs.filter((t) => t.status === "Ditolak" && localDay(t.at) === today()).length;

  const patchAccount = (nis: string, patch: Partial<PocketMoneyAccount>) =>
    pocketAccountStore.set((prev) => prev.map((a) => (a.nis === nis ? { ...a, ...patch } : a)));

  const saveLimits = () => {
    if (!edit) return;
    const before = accounts.find((a) => a.nis === edit.nis)!;
    if (edit.perTransactionLimit > edit.dailyLimit) return toast.error("Batas per transaksi tidak boleh melebihi batas harian");
    patchAccount(edit.nis, { dailyLimit: edit.dailyLimit, perTransactionLimit: edit.perTransactionLimit, status: edit.status });
    audit({ module: "Uang Saku", action: "update", recordId: edit.nis, summary: `Batas uang saku ${edit.student} diubah`,
      before: { dailyLimit: before.dailyLimit, perTransactionLimit: before.perTransactionLimit, status: before.status },
      after: { dailyLimit: edit.dailyLimit, perTransactionLimit: edit.perTransactionLimit, status: edit.status }, branch: edit.branch });
    toast.success("Pengaturan kartu disimpan");
    setEdit(null);
  };

  const [toppingUp, setToppingUp] = useState(false);
  /** Cash top-up: the server adds to the stored balance, so a stale screen can never overwrite it. */
  const doTopUp = async () => {
    if (!topUp) return;
    const amt = parseRupiah(topUpAmount);
    if (amt <= 0) return toast.error("Nominal tidak valid");
    setToppingUp(true);
    try {
      const r = await api<{ before: number; balance: number }>("/pocket/topup", { body: { nis: topUp.nis, amount: amt } });
      audit({ module: "Uang Saku", action: "create", recordId: topUp.nis, summary: `Top up ${topUp.student} ${formatRupiah(amt)}`, before: { balance: r.before }, after: { balance: r.balance }, branch: topUp.branch });
      toast.success(`Saldo ${topUp.student} bertambah ${formatRupiah(amt)}`, { description: `Saldo sekarang ${formatRupiah(r.balance)}` });
      setTopUp(null);
    } catch (err) {
      toast.error("Top up gagal", { description: err instanceof ApiError ? err.message : "Coba lagi." });
    } finally {
      pocketAccountStore.reset();
      pocketTxStore.reset();
      setToppingUp(false);
    }
  };

  const [charging, setCharging] = useState(false);
  const charge = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const token = scan.trim();
    const amt = parseRupiah(amount);
    if (!token) return setLastResult({ ok: false, text: "Pindai QR / masukkan nomor kartu terlebih dahulu" });
    if (amt <= 0) return setLastResult({ ok: false, text: "Nominal tidak valid" });
    setCharging(true);
    try {
      const r = await api<{ ok: boolean; reason?: string; student: string; balance: number; remainingToday: number }>("/pocket/charge", { body: { token, amount: amt, merchant } });
      setLastResult(
        r.ok
          ? { ok: true, text: `${r.student}: ${formatRupiah(amt)} berhasil. Saldo ${formatRupiah(r.balance)}, sisa limit hari ini ${formatRupiah(r.remainingToday)}.` }
          : { ok: false, text: `${r.student}: ${r.reason}. Sisa limit hari ini ${formatRupiah(r.remainingToday)}.` },
      );
      if (r.ok) {
        setAmount("");
        setScan("");
      }
    } catch (err) {
      setLastResult({ ok: false, text: err instanceof ApiError ? err.message : "Transaksi gagal diproses. Coba lagi." });
    } finally {
      // The server changed the balance and wrote the transaction: show it.
      pocketAccountStore.reset();
      pocketTxStore.reset();
      setCharging(false);
    }
  };

  return (
    <PageShell title="Uang Saku / Pocket Money" subtitle="Saldo jajan santri dengan batas harian, kartu kantin & pembayaran QR (terpisah dari tabungan)">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat icon={Wallet} label="Total saldo uang saku" value={formatRupiah(totalBalance)} />
        <MiniStat icon={ShoppingBag} label="Belanja hari ini" value={formatRupiah(spentToday)} tone="info" />
        <MiniStat icon={Ban} label="Transaksi ditolak hari ini" value={rejectedToday} tone={rejectedToday ? "warning" : "success"} />
        <MiniStat icon={CreditCard} label="Kartu diblokir" value={accounts.filter((a) => a.status === "Diblokir").length} tone="danger" />
      </div>

      <Tabs defaultValue="accounts">
        <TabsList>
          <TabsTrigger value="accounts">Akun Santri</TabsTrigger>
          <TabsTrigger value="cashier">Kasir Kantin</TabsTrigger>
          <TabsTrigger value="txs">Transaksi</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="mt-4">
          <Section title="Akun uang saku">
            <DataTable
              rows={accounts}
              unit="akun"
              filter={{
                urlSearch: true,
                search: (a) => `${a.student} ${a.nis} ${a.cardNumber}`,
                searchPlaceholder: "Cari santri / NIS / nomor kartu...",
                filters: [
                  { key: "className", label: "Kelas", get: (a) => a.className },
                  { key: "status", label: "Status kartu", get: (a) => a.status },
                  { key: "balance", label: "Saldo", get: (a) => (a.balance < 20000 ? "Saldo rendah (< Rp 20.000)" : "Saldo cukup") },
                  { key: "limit", label: "Limit hari ini", get: (a) => (todaySpend(a.nis) >= a.dailyLimit ? "Limit habis" : "Masih tersedia") },
                  { key: "branch", label: "Cabang", get: (a) => a.branch },
                ],
              }}
              rowKey={(a) => a.nis}
              columns={[
                { header: "Santri", cell: (a) => <div><p className="font-medium">{a.student}</p><p className="text-[10px] text-muted-foreground font-mono">{a.cardNumber}</p></div> },
                { header: "Saldo", cell: (a) => <span className={cn("font-semibold", a.balance < 20000 && "text-amber-600")}>{formatRupiah(a.balance)}</span>, className: "text-right whitespace-nowrap" },
                { header: "Pemakaian hari ini", cell: (a) => {
                  const spent = todaySpend(a.nis);
                  return (
                    <div className="min-w-[140px] space-y-1">
                      <div className="flex justify-between text-[11px]"><span>{formatRupiah(spent)}</span><span className="text-muted-foreground">/ {formatRupiah(a.dailyLimit)}</span></div>
                      <ProgressBar value={(spent / a.dailyLimit) * 100} tone={spent >= a.dailyLimit ? "danger" : "primary"} />
                    </div>
                  );
                } },
                { header: "Maks/transaksi", cell: (a) => <span className="text-xs">{formatRupiah(a.perTransactionLimit)}</span> },
                { header: "Status", cell: (a) => <Pill tone={a.status === "Aktif" ? "success" : "danger"}>{a.status}</Pill> },
                { header: "", cell: (a) => (
                  <div className="flex gap-1 justify-end">
                    <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setCard(a)} aria-label="Kartu & QR"><QrCode className="h-3.5 w-3.5" /></Button>
                    {canManage && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setTopUpAmount("50000"); setTopUp(a); }}>Top up</Button>}
                    {canManage && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEdit({ ...a })}>Atur</Button>}
                  </div>
                ) },
              ]}
            />
          </Section>
        </TabsContent>

        <TabsContent value="cashier" className="mt-4">
          <div className="grid lg:grid-cols-2 gap-4">
            <Section title={<span className="flex items-center gap-2"><ScanLine className="h-4 w-4" aria-hidden="true" />Kasir kantin</span>} description="Pindai QR / tempel kartu (pemindai USB/Bluetooth mengetik ke kolom token), lalu masukkan nominal belanja">
              <form className="p-5 space-y-3" onSubmit={charge}>
                <div className="space-y-1.5">
                  <Label htmlFor="pm-token">Token QR / nomor kartu / NIS</Label>
                  <Input id="pm-token" value={scan} onChange={(e) => setScan(e.target.value)} placeholder="ALH-PM-… atau 6011 …" className="font-mono" autoComplete="off" />
                  <div className="flex flex-wrap gap-1">
                    {accounts.slice(0, 4).map((a) => (
                      <button type="button" key={a.nis} onClick={() => setScan(a.qrToken)} className="text-[10px] px-2 py-0.5 rounded-full border hover:bg-muted" aria-label={`Isi token kartu ${a.student}`}>{a.student.split(" ")[0]}</button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label htmlFor="pm-amount">Nominal</Label><Input id="pm-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="10000" /></div>
                  <div className="space-y-1.5">
                    <Label>Merchant</Label>
                    <Select value={merchant} onValueChange={setMerchant}>
                      <SelectTrigger aria-label="Merchant"><SelectValue /></SelectTrigger>
                      <SelectContent>{MERCHANTS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={charging}>{charging && <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" />}Proses pembayaran</Button>
                {lastResult && (
                  <div role="status" className={cn("rounded-lg border p-3 text-sm", lastResult.ok ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800")}>
                    {lastResult.ok ? "✓ " : "✕ "}{lastResult.text}
                  </div>
                )}
              </form>
            </Section>
            <Section title="Aturan validasi" description="Diperiksa di server untuk setiap transaksi (server/pocket.ts); percobaan yang ditolak tetap tercatat">
              <ul className="p-5 text-sm space-y-2 text-muted-foreground list-disc pl-9">
                <li>Kartu harus berstatus <b>Aktif</b> — wali/bendahara dapat memblokir kartu yang hilang.</li>
                <li>Nominal tidak boleh melebihi <b>batas per transaksi</b>.</li>
                <li>Total belanja hari ini tidak boleh melebihi <b>batas harian</b>.</li>
                <li>Saldo uang saku harus mencukupi — <b>tabungan tidak terpotong otomatis</b>.</li>
                <li>QR hanya berisi token acak, bukan data pribadi santri (UU PDP).</li>
              </ul>
            </Section>
          </div>
        </TabsContent>

        <TabsContent value="txs" className="mt-4">
          <Section title="Riwayat transaksi">
            <DataTable
              rows={txs}
              unit="transaksi"
              filter={{
                search: (t) => `${accounts.find((a) => a.nis === t.nis)?.student ?? t.nis} ${t.merchant}`,
                searchPlaceholder: "Cari santri / merchant...",
                filters: [
                  { key: "type", label: "Jenis", get: (t) => t.type },
                  { key: "status", label: "Status", get: (t) => (t.status === "Berhasil" ? "Berhasil" : `Ditolak: ${t.reason ?? "-"}`) },
                  { key: "merchant", label: "Merchant", get: (t) => t.merchant },
                ],
                dateRange: { label: "Waktu", get: (t) => t.at },
              }}
              rowKey={(t) => t.id}
              columns={[
                { header: "Waktu", cell: (t) => <span className="text-xs whitespace-nowrap">{fmtDateTime(t.at)}</span> },
                { header: "Santri", cell: (t) => accounts.find((a) => a.nis === t.nis)?.student ?? t.nis },
                { header: "Jenis", cell: (t) => <Pill tone={t.type === "Top Up" ? "success" : "muted"}>{t.type}</Pill> },
                { header: "Merchant", cell: (t) => <span className="text-xs">{t.merchant}</span> },
                { header: "Nominal", cell: (t) => <span className={t.type === "Top Up" ? "text-green-600" : ""}>{t.type === "Top Up" ? "+" : "−"}{formatRupiah(t.amount)}</span>, className: "text-right whitespace-nowrap" },
                { header: "Status", cell: (t) => t.status === "Berhasil" ? <Pill tone="success">Berhasil</Pill> : <Pill tone="danger">{t.reason ?? "Ditolak"}</Pill> },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Atur kartu · {edit?.student}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div className="space-y-1.5"><Label>Batas harian (Rp)</Label><Input inputMode="numeric" value={edit.dailyLimit} onChange={(e) => setEdit({ ...edit, dailyLimit: parseRupiah(e.target.value) })} /></div>
              <div className="space-y-1.5"><Label>Batas per transaksi (Rp)</Label><Input inputMode="numeric" value={edit.perTransactionLimit} onChange={(e) => setEdit({ ...edit, perTransactionLimit: parseRupiah(e.target.value) })} /></div>
              <label className="flex items-center justify-between text-sm"><span>Kartu aktif</span><Switch checked={edit.status === "Aktif"} onCheckedChange={(v) => setEdit({ ...edit, status: v ? "Aktif" : "Diblokir" })} /></label>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setEdit(null)}>Batal</Button><Button onClick={saveLimits}>Simpan</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!topUp} onOpenChange={(o) => !o && setTopUp(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Top up · {topUp?.student}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label>Nominal (Rp)</Label>
            <Input inputMode="numeric" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)} />
            <div className="flex gap-1.5">{[20000, 50000, 100000].map((v) => <Button key={v} size="sm" variant="outline" onClick={() => setTopUpAmount(String(v))}>{formatRupiah(v)}</Button>)}</div>
            <p className="text-[11px] text-muted-foreground">Wali juga dapat top up dari portal (via payment gateway, dikenakan biaya layanan).</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setTopUp(null)}>Batal</Button><Button onClick={doTopUp} disabled={toppingUp}>{toppingUp && <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" />}Top up</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!card} onOpenChange={(o) => !o && setCard(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Kartu kantin</DialogTitle></DialogHeader>
          {card && (
            <div className="print-area rounded-2xl gradient-primary text-primary-foreground p-5 space-y-4 shadow-card">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] uppercase tracking-wider opacity-80">{institutionName}</p>
                  <p className="text-base font-bold">{card.student}</p>
                  <p className="text-[11px] opacity-80">{card.className} · {card.branch}</p>
                </div>
                <CreditCard className="h-6 w-6 opacity-80" />
              </div>
              <div className="flex items-end justify-between gap-3">
                <p className="font-mono text-sm tracking-wider">{card.cardNumber}</p>
                <div className="bg-white p-1.5 rounded-lg"><QRCodeSVG value={card.qrToken} size={84} level="M" /></div>
              </div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" />Cetak kartu</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
};

export default PocketMoney;
