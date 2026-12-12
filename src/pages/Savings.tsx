import { useState } from "react";
import { motion } from "framer-motion";
import { Search, PiggyBank, ArrowUpRight, ArrowDownRight, MinusCircle, X, ChevronLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { DataList, DataTable } from "@/components/kit";
import { applySavingsTx } from "@/lib/finance";
import { useAudit } from "@/lib/audit";
import { useBranch } from "@/contexts/BranchContext";
import { useStore } from "@/lib/store";
import { savingsStore, type SavingsStudent as Student, type SavingsTransaction as Transaction } from "@/data/schoolData";
import { api, ApiError } from "@/lib/api";


const formatRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

const Savings = () => {
  const { scope } = useBranch();
  const audit = useAudit();
  const allStudents = useStore(savingsStore);
  const students = scope(allStudents, (s) => s.branch);
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawDesc, setWithdrawDesc] = useState("Penarikan jajan mingguan");
  const [showDropdown, setShowDropdown] = useState(false);

  const filteredStudents = search.length >= 2
    ? students.filter(s =>
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.nis.includes(search)
      )
    : [];

  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setSearch("");
    setShowDropdown(false);
  };

  const [withdrawing, setWithdrawing] = useState(false);
  /** The server takes the money out of the stored balance (never a copy on screen), so no deposit can be lost. */
  const handleWithdraw = async () => {
    if (!selectedStudent) return;
    const amt = Number(withdrawAmount);
    try {
      applySavingsTx(selectedStudent.balance, { type: "withdraw", amount: amt });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Transaksi tidak valid");
      return;
    }
    setWithdrawing(true);
    try {
      const r = await api<{ before: number; account: Student; transaction: Transaction }>("/savings/withdraw", {
        body: { nis: selectedStudent.nis, amount: amt, description: withdrawDesc },
      });
      setSelectedStudent({ ...selectedStudent, ...r.account });
      audit({
        module: "Tabungan", action: "create", recordId: r.transaction.id, summary: `Penarikan tabungan ${selectedStudent.name} ${formatRp(amt)}`,
        before: { balance: r.before }, after: { balance: r.account.balance, amount: amt, description: withdrawDesc }, branch: selectedStudent.branch ?? "",
      });
      toast.success(`Penarikan ${formatRp(amt)} berhasil diproses`, { description: `Saldo baru ${formatRp(r.account.balance)}` });
      setShowWithdraw(false);
      setWithdrawAmount("");
      setWithdrawDesc("Penarikan jajan mingguan");
    } catch (e) {
      toast.error("Penarikan gagal", { description: e instanceof ApiError ? e.message : "Coba lagi." });
    } finally {
      savingsStore.reset();
      setWithdrawing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Tabungan / Savings</h1>
        <p className="text-sm text-muted-foreground">Kelola tabungan santri — cari santri untuk melihat detail transaksi</p>
      </div>

      {!selectedStudent && (
        <div className="bg-card border rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-3.5 border-b">
            <h3 className="text-sm font-semibold text-foreground">Daftar tabungan santri</h3>
            <p className="text-xs text-muted-foreground">Klik baris untuk melihat riwayat & melakukan penarikan</p>
          </div>
          <DataTable
            rows={students}
            rowKey={(s) => s.id}
            unit="santri"
            onRowClick={handleSelectStudent}
            filter={{
              urlSearch: true,
              search: (s) => `${s.name} ${s.nis}`,
              searchPlaceholder: "Cari santri / NIS...",
              filters: [
                { key: "class", label: "Kelas", get: (s) => s.class },
                { key: "balance", label: "Saldo", get: (s) => (s.balance <= 0 ? "Kosong" : s.balance < 100000 ? "< Rp 100.000" : s.balance < 500000 ? "Rp 100.000–500.000" : "≥ Rp 500.000") },
                { key: "branch", label: "Cabang", get: (s) => s.branch ?? "" },
              ],
            }}
            columns={[
              { header: "NIS", cell: (s) => <span className="font-mono text-xs">{s.nis}</span> },
              { header: "Santri", cell: (s) => <span className="font-medium">{s.name}</span> },
              { header: "Kelas", cell: (s) => <span className="text-xs">{s.class}</span> },
              { header: "Transaksi", cell: (s) => s.transactions.length, className: "text-right" },
              { header: "Transaksi terakhir", cell: (s) => <span className="text-xs text-muted-foreground">{s.transactions[0]?.date ?? "-"}</span> },
              { header: "Saldo", cell: (s) => <span className="font-semibold">{formatRp(s.balance)}</span>, className: "text-right whitespace-nowrap" },
            ]}
          />
        </div>
      )}

      {/* Search Bar */}
      {!selectedStudent && (
        <div className="relative">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama santri atau NIS..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
              onFocus={() => setShowDropdown(true)}
              className="pl-10 h-12 text-base"
            />
            {search && (
              <button onClick={() => { setSearch(""); setShowDropdown(false); }} className="absolute right-3 top-1/2 -translate-y-1/2">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Dropdown Results */}
          {showDropdown && filteredStudents.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute z-20 top-full mt-1 w-full bg-card border rounded-xl shadow-lg overflow-hidden"
            >
              {filteredStudents.map(s => (
                <button
                  key={s.id}
                  onClick={() => handleSelectStudent(s)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted transition-colors text-left border-b last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{s.name}</p>
                    <p className="text-[11px] text-muted-foreground">NIS: {s.nis} · {s.class}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-primary">{formatRp(s.balance)}</p>
                    <p className="text-[10px] text-muted-foreground">Saldo</p>
                  </div>
                </button>
              ))}
            </motion.div>
          )}

          {showDropdown && search.length >= 2 && filteredStudents.length === 0 && (
            <div className="absolute z-20 top-full mt-1 w-full bg-card border rounded-xl shadow-lg p-6 text-center">
              <p className="text-sm text-muted-foreground">Santri tidak ditemukan</p>
            </div>
          )}

          {/* Empty State */}
          {search.length < 2 && (
            <div className="mt-12 text-center">
              <div className="mx-auto h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                <PiggyBank className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-1">Cari Santri</h3>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                Ketik minimal 2 karakter nama atau NIS santri untuk melihat detail tabungan dan transaksi.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Student Detail View */}
      {selectedStudent && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          <button onClick={() => setSelectedStudent(null)} className="flex items-center gap-1 text-sm text-primary hover:underline">
            <ChevronLeft className="h-4 w-4" />
            Kembali ke pencarian
          </button>

          {/* Balance Card */}
          <div className="rounded-2xl gradient-primary p-6 text-primary-foreground">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-primary-foreground/70 text-xs mb-1">Saldo Tabungan</p>
                <p className="text-3xl font-extrabold">{formatRp(selectedStudent.balance)}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="gap-1.5 text-xs bg-white/20 hover:bg-white/30 text-primary-foreground border-0"
                onClick={() => setShowWithdraw(true)}
              >
                <MinusCircle className="h-3.5 w-3.5" />
                Penarikan
              </Button>
            </div>
            <p className="text-primary-foreground/60 text-xs">{selectedStudent.name} · NIS {selectedStudent.nis} · {selectedStudent.class}</p>

            <div className="grid grid-cols-2 gap-4 mt-5">
              <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 mb-1">
                  <ArrowUpRight className="h-3.5 w-3.5 text-green-300" />
                  <p className="text-[11px] text-primary-foreground/70">Total Setoran</p>
                </div>
                <p className="font-bold text-sm">
                  {formatRp(selectedStudent.transactions.filter(t => t.type === "deposit").reduce((s, t) => s + t.amount, 0))}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 mb-1">
                  <ArrowDownRight className="h-3.5 w-3.5 text-red-300" />
                  <p className="text-[11px] text-primary-foreground/70">Total Penarikan</p>
                </div>
                <p className="font-bold text-sm">
                  {formatRp(selectedStudent.transactions.filter(t => t.type === "withdraw").reduce((s, t) => s + t.amount, 0))}
                </p>
              </div>
            </div>
          </div>

          {/* Transaction History */}
          <div className="bg-card border rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b">
              <h3 className="text-sm font-semibold text-foreground">Riwayat Transaksi</h3>
              <p className="text-xs text-muted-foreground">{selectedStudent.transactions.length} transaksi tercatat</p>
            </div>
            <DataList
              rows={selectedStudent.transactions}
              rowKey={(t) => t.id}
              unit="transaksi"
              filter={{
                search: (t) => `${t.description} ${t.operator ?? ""}`,
                searchPlaceholder: "Cari keterangan / operator...",
                filters: [
                  { key: "type", label: "Jenis", get: (t) => (t.type === "deposit" ? "Setoran" : "Penarikan") },
                  { key: "operator", label: "Operator", get: (t) => t.operator },
                ],
                dateRange: { get: (t) => t.date },
              }}
              render={(t) => (
                  <div className="flex items-center px-5 py-3.5 gap-4">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                      t.type === "deposit" ? "bg-green-100" : "bg-red-100"
                    }`}>
                      {t.type === "deposit" ? (
                        <ArrowUpRight className="h-4 w-4 text-green-600" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4 text-red-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{t.description}</p>
                      <p className="text-[10px] text-muted-foreground">{t.date}{t.operator ? ` · oleh ${t.operator}` : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${t.type === "deposit" ? "text-green-600" : "text-red-500"}`}>
                        {t.type === "deposit" ? "+" : "-"}{formatRp(t.amount)}
                      </p>
                      <Badge variant="outline" className="text-[10px]">{t.type === "deposit" ? "Setoran" : "Penarikan"}</Badge>
                    </div>
                  </div>
              )}
            />
          </div>
        </motion.div>
      )}

      {/* Withdraw Dialog */}
      <Dialog open={showWithdraw} onOpenChange={setShowWithdraw}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MinusCircle className="h-5 w-5 text-red-500" />
              Penarikan Tabungan
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted/30 rounded-xl p-3 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Santri</p>
                <p className="text-sm font-medium text-foreground">{selectedStudent?.name}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Saldo saat ini</p>
                <p className="text-sm font-bold text-primary">{selectedStudent && formatRp(selectedStudent.balance)}</p>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Jumlah Penarikan</label>
              <Input
                type="number"
                placeholder="Masukkan jumlah"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="text-lg font-semibold"
              />
              {Number(withdrawAmount) > 0 && (
                <p className="text-xs text-muted-foreground mt-1">{formatRp(Number(withdrawAmount))}</p>
              )}
              {selectedStudent && Number(withdrawAmount) > selectedStudent.balance && (
                <p className="text-xs text-red-500 mt-1">Saldo tidak mencukupi</p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Keterangan</label>
              <Input
                placeholder="Keterangan penarikan"
                value={withdrawDesc}
                onChange={(e) => setWithdrawDesc(e.target.value)}
              />
            </div>
            <Button
              className="w-full"
              variant="destructive"
              disabled={withdrawing || !withdrawAmount || Number(withdrawAmount) <= 0 || (selectedStudent ? Number(withdrawAmount) > selectedStudent.balance : true)}
              onClick={handleWithdraw}
            >
              Proses Penarikan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Savings;
