import { useCallback } from "react";
import type { RoundOutcome } from "@/data/types";
import { toWorkshopOutcomePayload } from "@/lib/outcomePayload";
import { getWorkshopSocket, isWorkshopSocketEnabled } from "@/realtime/workshopSocket";
import { useSessionStore } from "@/store/sessionStore";
import type { Round1DecisionsPayload, Round2DecisionsPayload } from "@/types/session";

export function useSubmitWorkshopOutcome() {
  const teamId = useSessionStore((s) => s.teamId);

  return useCallback(
    (
      workshopRound: 1 | 2,
      outcome: RoundOutcome,
      decisions?: Round1DecisionsPayload | Round2DecisionsPayload,
    ) => {
      if (!isWorkshopSocketEnabled() || teamId == null) return;
      const socket = getWorkshopSocket();
      if (!socket?.connected) return;
      const payload = toWorkshopOutcomePayload(outcome);
      socket.emit("submit-round-result", teamId, workshopRound, payload, decisions ?? null, () => {});
    },
    [teamId],
  );
}
