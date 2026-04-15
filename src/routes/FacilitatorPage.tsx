import { useCallback, useEffect, useState } from "react";
import { FacilitatorDecisionsTab } from "@/components/facilitator/FacilitatorDecisionsTab";
import { useFacilitator } from "@/hooks/useFacilitator";
import { useWorkshopServerStore } from "@/store/workshopServerStore";
import { useWorkshopStore } from "@/store/workshopStore";

type FacilitatorTab = "overview" | "round1" | "round2";

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function FacilitatorPage() {
  const {
    authenticate,
    checkStoredAuth,
    logout,
    getStatus,
    configureTeamCount,
    configureRoundDuration,
    startGame,
    pauseRound,
    resumeRound,
    endRound,
    nextRound,
    resetGame,
  } = useFacilitator();

  const serverGameState = useWorkshopServerStore((s) => s.serverGameState);
  const isSocketConnected = useWorkshopServerStore((s) => s.isSocketConnected);
  const connectionError = useWorkshopServerStore((s) => s.connectionError);

  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authed, setAuthed] = useState(false);
  const [booting, setBooting] = useState(true);

  const [teamCountInput, setTeamCountInput] = useState(8);
  const [durationInput, setDurationInput] = useState(600);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [facilitatorTab, setFacilitatorTab] = useState<FacilitatorTab>("overview");
  const scenario = useWorkshopStore((s) => s.scenario);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await checkStoredAuth();
      if (!cancelled && ok) setAuthed(true);
      if (!cancelled) setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [checkStoredAuth]);

  const refreshInputsFromServer = useCallback(async () => {
    const st = await getStatus();
    if (st) {
      setTeamCountInput(st.teamsTotal);
      if (typeof st.roundDurationSeconds === "number") {
        setDurationInput(st.roundDurationSeconds);
      }
    }
  }, [getStatus]);

  useEffect(() => {
    if (authed) void refreshInputsFromServer();
  }, [authed, refreshInputsFromServer]);

  useEffect(() => {
    if (serverGameState) {
      setTeamCountInput(serverGameState.teamCount);
      setDurationInput(serverGameState.roundDurationSeconds);
    }
  }, [serverGameState?.teamCount, serverGameState?.roundDurationSeconds]);

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const ok = await authenticate(pinInput);
    if (ok) {
      setAuthed(true);
      setPinInput("");
    } else {
      setAuthError("Invalid PIN");
    }
  };

  const run = async (fn: () => Promise<{ success?: boolean; error?: string }>) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (r && "success" in r && r.success === false) {
        setMsg({ type: "err", text: r.error || "Action failed" });
      } else {
        setMsg({ type: "ok", text: "Saved" });
      }
    } finally {
      setBusy(false);
    }
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">
        Loading facilitator…
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-black text-slate-900">Facilitator</h1>
          <p className="mt-2 text-sm text-slate-600">Enter the admin PIN (same as server `ADMIN_PIN`).</p>
          <form className="mt-6 space-y-4" onSubmit={onLogin}>
            <input
              type="password"
              autoComplete="off"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-slate-900 outline-none focus:ring-2 focus:ring-slate-900"
            />
            {authError ? <p className="text-sm text-rose-600">{authError}</p> : null}
            <button
              type="submit"
              disabled={!pinInput}
              className="w-full rounded-full bg-slate-900 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              Continue
            </button>
          </form>
        </div>
      </div>
    );
  }

  const gs = serverGameState;
  const teams = gs ? Object.values(gs.teams).sort((a, b) => a.teamId - b.teamId) : [];

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Nike Workshop</div>
            <h1 className="text-lg font-black text-slate-900">Facilitator</h1>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                isSocketConnected ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
              }`}
            >
              {isSocketConnected ? "Live" : "Connecting…"}
            </span>
            {connectionError ? <span className="text-xs text-rose-600">{connectionError}</span> : null}
            <button
              type="button"
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
              onClick={() => {
                logout();
                setAuthed(false);
              }}
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              ["overview", "Overview"],
              ["round1", "Round 1 decisions"],
              ["round2", "Round 2 decisions"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFacilitatorTab(id)}
              className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                facilitatorTab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {msg ? (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {msg.text}
          </div>
        ) : null}

        {facilitatorTab === "overview" ? (
          <>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Session</h2>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600">Status</label>
              <div className="mt-1 text-2xl font-black capitalize text-slate-900">{gs?.status ?? "—"}</div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Workshop round</label>
              <div className="mt-1 text-2xl font-black text-slate-900">{gs?.currentRound ?? "—"}</div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Time remaining</label>
              <div className="mt-1 font-mono text-2xl font-black text-slate-900">
                {gs ? fmtTime(gs.timeRemaining) : "—"}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Configuration</h2>
          <div className="mt-4 flex flex-wrap gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600">Team slots</label>
              <input
                type="number"
                min={2}
                max={64}
                value={teamCountInput}
                onChange={(e) => setTeamCountInput(Number(e.target.value))}
                className="mt-1 w-28 rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Round duration (sec)</label>
              <input
                type="number"
                min={30}
                value={durationInput}
                onChange={(e) => setDurationInput(Number(e.target.value))}
                className="mt-1 w-36 rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <button
              type="button"
              disabled={busy}
              className="self-end rounded-full bg-slate-200 px-4 py-2 text-sm font-bold text-slate-900 hover:bg-slate-300 disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                try {
                  const a = await configureTeamCount(teamCountInput);
                  if (!a.success) {
                    setMsg({ type: "err", text: a.error || "Could not set team count" });
                    return;
                  }
                  const b = await configureRoundDuration(durationInput);
                  if (!b.success) {
                    setMsg({ type: "err", text: b.error || "Could not set duration" });
                  } else {
                    setMsg({ type: "ok", text: "Configuration saved" });
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              Apply config
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Round controls</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              onClick={() => run(() => startGame())}
            >
              Start game
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"
              onClick={() => run(() => pauseRound())}
            >
              Pause
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full bg-sky-600 px-4 py-2 text-sm font-bold text-white hover:bg-sky-700 disabled:opacity-50"
              onClick={() => run(() => resumeRound())}
            >
              Resume
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full bg-slate-800 px-4 py-2 text-sm font-bold text-white hover:bg-slate-900 disabled:opacity-50"
              onClick={() => run(() => endRound())}
            >
              End round
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              onClick={() => run(() => nextRound())}
            >
              Next
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full border border-rose-300 bg-white px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              onClick={() => {
                if (window.confirm("Reset entire session to lobby?")) {
                  void run(() => resetGame(true));
                }
              }}
            >
              Reset
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Flow: Start game (Round 1) → End round when time is up or you want to stop → Next (Round 2 or finish) →
            Reset clears teams when needed.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-500">Teams & scores</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">#</th>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Claimed</th>
                  <th className="py-2 pr-4">R1 done</th>
                  <th className="py-2 pr-4">R2 done</th>
                  <th className="py-2 pr-4">System R1</th>
                  <th className="py-2">System R2</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.teamId} className="border-b border-slate-100">
                    <td className="py-2 pr-4 font-mono">{t.teamId}</td>
                    <td className="py-2 pr-4 font-medium text-slate-900">{t.teamName}</td>
                    <td className="py-2 pr-4">{t.isClaimed ? "Yes" : "—"}</td>
                    <td className="py-2 pr-4">{t.hasSubmittedRound1 ? "Yes" : "—"}</td>
                    <td className="py-2 pr-4">{t.hasSubmittedRound2 ? "Yes" : "—"}</td>
                    <td className="py-2 pr-4 font-mono">
                      {t.round1Outcome != null ? t.round1Outcome.systemScore.toFixed(1) : "—"}
                    </td>
                    <td className="py-2 font-mono">
                      {t.round2Outcome != null ? t.round2Outcome.systemScore.toFixed(1) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
          </>
        ) : facilitatorTab === "round1" ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <FacilitatorDecisionsTab round={1} teams={teams} scenario={scenario} />
          </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <FacilitatorDecisionsTab round={2} teams={teams} scenario={scenario} />
          </section>
        )}
      </main>
    </div>
  );
}
