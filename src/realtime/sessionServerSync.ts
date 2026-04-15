import type { ServerGameState } from "@/types/session";
import { useSessionStore } from "@/store/sessionStore";

/**
 * Drops persisted team credentials when they no longer match the server (e.g. game reset,
 * server restart, or team slot cleared).
 */
export function clearSessionIfStaleWithServer(serverState: ServerGameState): void {
  const { teamId, teamName } = useSessionStore.getState();
  if (teamId == null || !teamName) return;

  const t = serverState.teams[teamId];
  if (!t || !t.isClaimed) {
    useSessionStore.getState().clearTeamSession();
    return;
  }
  if (t.teamName.toLowerCase() !== teamName.toLowerCase()) {
    useSessionStore.getState().clearTeamSession();
  }
}
