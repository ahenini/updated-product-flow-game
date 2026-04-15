import { useEffect } from "react";
import { attachWorkshopSocketListeners, isWorkshopSocketEnabled } from "@/realtime/workshopSocket";

/**
 * Mount once when workshop realtime is enabled; keeps a single Socket.IO connection.
 */
export function WorkshopSocketProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!isWorkshopSocketEnabled()) return;
    return attachWorkshopSocketListeners();
  }, []);

  return <>{children}</>;
}
