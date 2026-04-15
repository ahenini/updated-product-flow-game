import { useSessionStore } from "@/store/sessionStore";
import { useWorkshopServerStore } from "@/store/workshopServerStore";
import { isWorkshopSocketEnabled } from "@/realtime/workshopSocket";

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SessionTimerBanner() {
  const sessionMode = isWorkshopSocketEnabled();
  const teamId = useSessionStore((s) => s.teamId);
  const gs = useWorkshopServerStore((s) => s.serverGameState);
  const connected = useWorkshopServerStore((s) => s.isSocketConnected);

  if (!sessionMode || teamId == null) return null;

  return (
    <div
      className="border-b border-slate-200 bg-slate-900 px-6 py-2 text-xs text-white"
      role="status"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-bold">Workshop</span>
          {connected ? null : <span className="ml-2 text-amber-300">Reconnecting…</span>}
        </span>
        {gs ? (
          <span className="font-mono">
            Phase: <strong className="capitalize">{gs.status}</strong>
            {" · "}
            Round <strong>{gs.currentRound}</strong>
            {" · "}
            {gs.status === "active" || gs.status === "paused" ? (
              <>
                Time <strong>{fmt(gs.timeRemaining)}</strong>
              </>
            ) : (
              <span>Timer idle</span>
            )}
          </span>
        ) : (
          <span>Waiting for session…</span>
        )}
      </div>
    </div>
  );
}
