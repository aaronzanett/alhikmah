import { calculateServiceFee, parseRupiah, type Rupiah } from "../finance";

/**
 * Amount rules shared by the registration page and the API server. The server always recomputes the
 * amount itself; what the browser shows is only a preview.
 */

export interface FeeConfigLike {
  mode: string;
  globalAmount: string;
  programFees: Record<string, string>;
}

/** Registration fee for a program as text ("Rp 350.000"), or null when registration is free. */
export function registrationFeeFor(config: FeeConfigLike, program?: { id: string; title: string }): string | null {
  if (config.mode === "free") return null;
  if (config.mode === "global") return config.globalAmount;
  if (!program) return null;
  return config.programFees[program.id] ?? config.programFees[program.title] ?? "Rp 0";
}

export interface ChargeAmounts {
  base: Rupiah;
  fee: Rupiah;
  total: Rupiah;
}

/**
 * What the payer is charged. The service fee is added on top for gateway channels when the payer pays it;
 * manual transfers carry no fee.
 */
export function chargeAmounts(base: Rupiah | string, opts: { payerPaysFee: boolean; manual: boolean }): ChargeAmounts {
  const b = parseRupiah(base);
  const fee = opts.manual || !opts.payerPaysFee || b === 0 ? 0 : calculateServiceFee(b);
  return { base: b, fee, total: b + fee };
}
