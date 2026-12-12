import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { maintenanceStore } from "@/data/settingsData";

interface MaintenanceContextType {
  isMaintenanceMode: boolean;
  maintenanceMessage: string;
  estimatedEnd: string;
  setMaintenanceMode: (enabled: boolean) => void;
  setMaintenanceMessage: (msg: string) => void;
  setEstimatedEnd: (date: string) => void;
}

const MaintenanceContext = createContext<MaintenanceContextType | undefined>(undefined);

/** Maintenance mode is stored in the database, so switching it on takes the public site down for every visitor. */
export function MaintenanceProvider({ children }: { children: ReactNode }) {
  const m = useStore(maintenanceStore);
  const value = useMemo<MaintenanceContextType>(() => {
    const patch = (p: Partial<typeof m>) => maintenanceStore.set((prev) => ({ ...prev, ...p }));
    return {
      isMaintenanceMode: m.enabled,
      maintenanceMessage: m.message,
      estimatedEnd: m.estimatedEnd,
      setMaintenanceMode: (enabled) => patch({ enabled }),
      setMaintenanceMessage: (message) => patch({ message }),
      setEstimatedEnd: (estimatedEnd) => patch({ estimatedEnd }),
    };
  }, [m]);
  return <MaintenanceContext.Provider value={value}>{children}</MaintenanceContext.Provider>;
}

export function useMaintenance() {
  const context = useContext(MaintenanceContext);
  if (!context) {
    throw new Error('useMaintenance must be used within a MaintenanceProvider');
  }
  return context;
}
