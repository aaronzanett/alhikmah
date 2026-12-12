/**
 * Site-wide settings that used to live in each browser's localStorage. Stored as database "doc" collections
 * (one settings object each) or small lists; access rules are in src/lib/collections.ts.
 */
import { createStore } from "@/lib/store";

/**
 * Last-seen branding/theme kept in this browser only so the first paint already looks right;
 * the database copy replaces it as soon as it loads.
 */
const CACHE_PREFIX = "alh-cache:";
function cached<T>(key: string, fallback: T): T {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(CACHE_PREFIX + key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
export function rememberSetting(key: string, value: unknown) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable — fine, it is only a first-paint hint */
  }
}

// ─── Website identity (public) ───
export type LogoMode = "complete" | "manual";
export interface SiteBranding {
  logoMode: LogoMode;
  /** Uploaded logo (data URL) or null for the bundled logo. */
  logoUrl: string | null;
  institutionName: string;
  tagline: string;
}
export const defaultBranding: SiteBranding = {
  logoMode: "manual",
  logoUrl: null,
  institutionName: "Pesantren Al-Hikmah",
  tagline: "Modern Islamic Boarding School",
};
export const siteBrandingStore = createStore<SiteBranding>("site_branding", cached("site_branding", defaultBranding));

export interface SiteTheme {
  themeId: string;
  customHex: string;
}
export const siteThemeStore = createStore<SiteTheme>("site_theme", cached("site_theme", { themeId: "green", customHex: "#2d6b4f" }));

export interface SiteMaintenance {
  enabled: boolean;
  message: string;
  estimatedEnd: string;
}
export const maintenanceStore = createStore<SiteMaintenance>("site_maintenance", {
  enabled: false,
  message: "Website sedang dalam pemeliharaan. Silakan kunjungi kembali nanti.",
  estimatedEnd: "",
});

export interface SiteProfile {
  description: string;
  address: string;
}
export const siteProfileStore = createStore<SiteProfile>("site_profile", {
  description: "Mencetak generasi Qur'ani yang berilmu, beramal, dan berakhlak mulia sejak 1985.",
  address: "Jl. Pondok Pesantren No. 123, Kec. Cikarang, Kabupaten Bekasi, Jawa Barat 17530",
});

export interface SocialLink {
  id: string;
  platform: string;
  username: string;
  url: string;
  isActive: boolean;
}
export const socialStore = createStore<SocialLink[]>("site_socials", [
  { id: "S001", platform: "Instagram", username: "@pesantren.alhikmah", url: "https://instagram.com/pesantren.alhikmah", isActive: true },
  { id: "S002", platform: "YouTube", username: "Pesantren Al-Hikmah Official", url: "https://youtube.com/@alhikmah", isActive: true },
  { id: "S003", platform: "Facebook", username: "Pesantren Al-Hikmah", url: "https://facebook.com/pesantren.alhikmah", isActive: false },
  { id: "S004", platform: "WhatsApp", username: "+62 812-3456-7890", url: "https://wa.me/6281234567890", isActive: true },
]);

// ─── Internal settings (staff) ───
export interface SystemSettings {
  microFee: string;
  paymentGateway: string;
  language: string;
  timezone: string;
}
export const systemSettingsStore = createStore<SystemSettings>("system_settings", {
  microFee: "500",
  paymentGateway: "midtrans",
  language: "bilingual",
  timezone: "Asia/Jakarta",
});

export interface ManagedOption {
  value: string;
  label: string;
}
/** Editable dropdown lists, keyed by list name (e.g. "class_levels_options"). */
export const optionListsStore = createStore<Record<string, ManagedOption[]>>("option_lists", {});

/** PSB applicant statuses shown on the Pendaftaran page (order = progress). */
export interface PsbStatusStep {
  id: string;
  status: string;
  iconKey: string;
  color: string;
  bgColor: string;
  /** "Tidak Lulus"-type end state — left out of the progress line. */
  isFinal?: boolean;
}
export const psbStatusStepsStore = createStore<PsbStatusStep[]>("psb_status_steps", [
  { id: "1", status: "Baru Mendaftar", iconKey: "ClipboardList", color: "text-muted-foreground", bgColor: "bg-muted" },
  { id: "2", status: "Verifikasi Berkas", iconKey: "FileText", color: "text-info", bgColor: "bg-info/10" },
  { id: "3", status: "Menunggu Tes", iconKey: "Clock", color: "text-warning", bgColor: "bg-warning/10" },
  { id: "4", status: "Lulus Seleksi", iconKey: "CheckCircle2", color: "text-success", bgColor: "bg-success/10" },
  { id: "5", status: "Daftar Ulang", iconKey: "RefreshCw", color: "text-primary", bgColor: "bg-primary/10" },
  { id: "6", status: "Tidak Lulus", iconKey: "XCircle", color: "text-destructive", bgColor: "bg-destructive/10", isFinal: true },
]);

/** Report-card layout (shape owned by src/lib/reportCardExport.ts); null until first saved. */
export const reportCardConfigStore = createStore<{ config: unknown | null }>("report_card_config", { config: null });

export interface ReportCardTemplate {
  id: string;
  name: string;
  [key: string]: unknown;
}
export const reportCardTemplateStore = createStore<ReportCardTemplate[]>("report_card_templates", []);

/** Managed tutorial content (shape owned by src/data/tutorialData.ts); null means "use the bundled tutorial". */
export const tutorialContentStore = createStore<{ data: unknown | null }>("tutorial_content", { data: null });
