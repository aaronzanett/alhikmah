/**
 * Form checks with Indonesian messages, used instead of the browser's built-in validation bubbles
 * (forms set `noValidate`, and errors are shown inline in the app's own style).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string) {
  return EMAIL_RE.test(value.trim());
}

/** Message for an email field, or null when it is fine. */
export function emailError(value: string, { required = true } = {}): string | null {
  const v = value.trim();
  if (!v) return required ? "Masukkan alamat email." : null;
  if (!v.includes("@")) return "Alamat email harus memuat tanda @, contoh: nama@pesantren.id.";
  if (!isEmail(v)) return "Format email belum lengkap, contoh: nama@pesantren.id.";
  return null;
}

export function requiredError(value: string, message: string): string | null {
  return value.trim() ? null : message;
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** True when no field has an error. */
export function isValid<K extends string>(errors: FieldErrors<K>) {
  return Object.values(errors).every((e) => !e);
}

/** Moves keyboard focus to the first field (in form order) that has an error. */
export function focusFirstError<K extends string>(errors: FieldErrors<K>, ids: Record<K, string>, order: K[]) {
  const first = order.find((k) => errors[k]);
  if (first) document.getElementById(ids[first])?.focus();
}
