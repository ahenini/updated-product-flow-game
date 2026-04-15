import { useEffect } from "react";
import { getWorkshopSocket, isWorkshopSocketEnabled } from "@/realtime/workshopSocket";
import { useSessionStore } from "@/store/sessionStore";

/**
 * After socket reconnects, re-claims the team slot using stored credentials.
 */
export function TeamSessionBootstrap() {
  useEffect(() => {
    if (!isWorkshopSocketEnabled()) return;
    const s = getWorkshopSocket();
    if (!s) return;

    const rejoin = () => {
      const { teamName, reconnectToken, tableNumber } = useSessionStore.getState();
      if (!teamName || !reconnectToken) return;
      s.emit(
        "join-game",
        teamName,
        tableNumber,
        reconnectToken,
        (success: boolean, error?: string, teamId?: number, newToken?: string) => {
          if (success && teamId != null && newToken) {
            useSessionStore.getState().setTeamSession({
              teamId,
              teamName,
              reconnectToken: newToken,
              tableNumber,
            });
            return;
          }
          // Server restarted, game reset, or token rotated server-side — drop stale keys
          if (!success && error && /invalid token|token does not match/i.test(error)) {
            useSessionStore.getState().clearTeamSession();
          }
        },
      );
    };

    s.on("connect", rejoin);
    if (s.connected) rejoin();
    return () => {
      s.off("connect", rejoin);
    };
  }, []);

  return null;
}
