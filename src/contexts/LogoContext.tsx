import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { rememberSetting, siteBrandingStore, type LogoMode, type SiteBranding } from "@/data/settingsData";
import defaultLogo from "@/assets/logo-mockup-pesantren-alhikmah.png";

export type { LogoMode };

export const DEFAULT_LOGO_URL = defaultLogo;

interface LogoState {
  logoMode: LogoMode;
  logoUrl: string | null;
  /** Logo yang selalu tersedia (fallback ke logo bawaan pesantren) */
  displayLogoUrl: string;
  institutionName: string;
  tagline: string;
  setLogoMode: (mode: LogoMode) => void;
  setLogoUrl: (url: string | null) => void;
  setInstitutionName: (name: string) => void;
  setTagline: (tagline: string) => void;
}

const LogoContext = createContext<LogoState | undefined>(undefined);

/** Logo and name come from Admin › Pengaturan (database, shared by every visitor). */
export function LogoProvider({ children }: { children: ReactNode }) {
  const branding = useStore(siteBrandingStore);
  useEffect(() => rememberSetting("site_branding", branding), [branding]);
  const value = useMemo<LogoState>(() => {
    const patch = (p: Partial<SiteBranding>) => siteBrandingStore.set((prev) => ({ ...prev, ...p }));
    return {
      ...branding,
      displayLogoUrl: branding.logoUrl || DEFAULT_LOGO_URL,
      setLogoMode: (logoMode) => patch({ logoMode }),
      setLogoUrl: (logoUrl) => patch({ logoUrl }),
      setInstitutionName: (institutionName) => patch({ institutionName }),
      setTagline: (tagline) => patch({ tagline }),
    };
  }, [branding]);
  return <LogoContext.Provider value={value}>{children}</LogoContext.Provider>;
}

export function useLogo() {
  const ctx = useContext(LogoContext);
  if (!ctx) throw new Error("useLogo must be used within LogoProvider");
  return ctx;
}
