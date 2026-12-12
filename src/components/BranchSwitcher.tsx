import { Building2, Lock } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_BRANCHES, useBranch } from "@/contexts/BranchContext";

/** Header control: Super Admin can switch branch scope; other roles see their locked branch. */
export function BranchSwitcher() {
  const { branch, isGlobal, setBranch, branches, label } = useBranch();

  if (!isGlobal) {
    return (
      <div
        className="flex items-center gap-1.5 rounded-lg border bg-muted/40 px-2.5 py-1.5 text-xs font-medium text-muted-foreground"
        title="Akun Anda terikat pada cabang ini / Your account is bound to this branch"
      >
        <Lock className="h-3 w-3" />
        <span className="max-w-[160px] truncate">{label}</span>
      </div>
    );
  }

  return (
    <Select value={branch} onValueChange={setBranch}>
      <SelectTrigger className="h-8 w-[190px] text-xs" aria-label="Pilih cabang / Select branch">
        <Building2 className="h-3.5 w-3.5 mr-1 text-muted-foreground shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_BRANCHES}>Semua Cabang / All branches</SelectItem>
        {branches.map((b) => (
          <SelectItem key={b.key} value={b.key}>
            {b.name}
            {b.status !== "Aktif" ? " (nonaktif)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
