import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getWorkshopSocket, isWorkshopSocketEnabled } from "@/realtime/workshopSocket";
import { useSessionStore } from "@/store/sessionStore";
import { useWorkshopServerStore } from "@/store/workshopServerStore";

export function TeamJoinPage() {
  const navigate = useNavigate();
  const setTeamSession = useSessionStore((s) => s.setTeamSession);
  const teamId = useSessionStore((s) => s.teamId);
  const reconnectToken = useSessionStore((s) => s.reconnectToken);
  const connected = useWorkshopServerStore((s) => s.isSocketConnected);
  const connErr = useWorkshopServerStore((s) => s.connectionError);

  useEffect(() => {
    if (!isWorkshopSocketEnabled()) return;
    if (teamId != null && reconnectToken) {
      navigate("/round1", { replace: true });
    }
  }, [teamId, reconnectToken, navigate]);

  const [name, setName] = useState("");
  const [table, setTable] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isWorkshopSocketEnabled()) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-6 text-center">
        <p className="max-w-md text-slate-600">
          Workshop session is not configured (set <code className="rounded bg-slate-200 px-1">VITE_SOCKET_URL</code>).
        </p>
        <button
          type="button"
          className="mt-4 rounded-full bg-slate-900 px-5 py-2 text-sm font-bold text-white"
          onClick={() => navigate("/round1", { replace: true })}
        >
          Continue offline
        </button>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const trimmed = name.trim();
    if (trimmed.length < 1) {
      setErr("Enter a team name");
      return;
    }
    const s = getWorkshopSocket();
    if (!s?.connected) {
      setErr("Not connected to workshop server yet.");
      return;
    }

    setBusy(true);
    const rawTable = table.trim();
    const parsedTable = rawTable === "" ? NaN : Number(rawTable);
    const tableNum = Number.isFinite(parsedTable) ? parsedTable : undefined;
    const prev = useSessionStore.getState();

    s.emit(
      "join-game",
      trimmed,
      tableNum,
      prev.reconnectToken ?? undefined,
      (success: boolean, error?: string, teamId?: number, newToken?: string) => {
        setBusy(false);
        if (success && teamId != null && newToken) {
          setTeamSession({
            teamId,
            teamName: trimmed,
            reconnectToken: newToken,
            tableNumber: tableNum,
          });
          navigate("/round1", { replace: true });
        } else {
          setErr(error || "Could not join");
        }
      },
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-black text-slate-900">Join workshop</h1>
        <p className="mt-2 text-sm text-slate-600">Pick a team name and claim a slot. Each browser is one team.</p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div>
            <label className="text-xs font-bold text-slate-600">Team name</label>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-900 outline-none focus:ring-2 focus:ring-slate-900"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              placeholder="e.g. Table 5"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-600">Table number (optional)</label>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-900 outline-none focus:ring-2 focus:ring-slate-900"
              value={table}
              onChange={(e) => setTable(e.target.value)}
              inputMode="numeric"
              placeholder="e.g. 12"
            />
          </div>
          {err ? <p className="text-sm text-rose-600">{err}</p> : null}
          {!connected ? (
            <p className="text-sm text-amber-700">
              {connErr ? `Connection: ${connErr}` : "Connecting to server…"}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy || !connected}
            className="w-full rounded-full bg-slate-900 py-3 text-sm font-bold text-white disabled:opacity-40"
          >
            {busy ? "Joining…" : "Join"}
          </button>
        </form>
      </div>
    </div>
  );
}
