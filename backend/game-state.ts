import { randomBytes } from "node:crypto";
import type {
  GameState,
  GameStatus,
  Round1DecisionsPayload,
  Round2DecisionsPayload,
  RoundOutcomePayload,
  TeamPublic,
  WorkshopRound,
} from "./types.ts";

const DEFAULT_TEAM_COUNT = 8;
const DEFAULT_ROUND_DURATION = 600;

function emptyTeams(teamCount: number): Record<number, TeamPublic> {
  const teams: Record<number, TeamPublic> = {};
  for (let i = 1; i <= teamCount; i++) {
    teams[i] = {
      teamId: i,
      teamName: `Team ${i}`,
      isClaimed: false,
      hasSubmittedRound1: false,
      hasSubmittedRound2: false,
    };
  }
  return teams;
}

export type GameStateManager = ReturnType<typeof createGameStateManager>;

export function createGameStateManager(deps: {
  onStateChange: (state: GameState) => void;
  onTimerTick: (secondsRemaining: number) => void;
  onRoundEnd?: (workshopRound: WorkshopRound) => void;
}) {
  let teamCount = DEFAULT_TEAM_COUNT;
  let roundDurationSeconds = DEFAULT_ROUND_DURATION;
  let status: GameStatus = "lobby";
  let currentRound: WorkshopRound = 0;
  let timeRemaining = 0;
  let startedAt: string | null = null;

  let teams = emptyTeams(teamCount);
  /** teamId -> reconnect token */
  const reconnectByTeam = new Map<number, string>();
  /** token -> teamId */
  const teamByToken = new Map<string, number>();

  let timer: ReturnType<typeof setInterval> | null = null;

  const broadcast = () => deps.onStateChange(getState());

  const clearTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const tick = () => {
    if (status !== "active") return;
    timeRemaining = Math.max(0, timeRemaining - 1);
    deps.onTimerTick(timeRemaining);
    deps.onStateChange(getState());
    if (timeRemaining <= 0) {
      clearTimer();
      status = "results";
      broadcast();
      deps.onRoundEnd?.(currentRound);
    }
  };

  const startTimerFrom = (seconds: number) => {
    clearTimer();
    timeRemaining = seconds;
    deps.onTimerTick(timeRemaining);
    timer = setInterval(tick, 1000);
  };

  const getState = (): GameState => ({
    status,
    currentRound,
    timeRemaining,
    teamCount,
    roundDurationSeconds,
    teams: structuredClone(teams),
    startedAt,
  });

  function issueToken(teamId: number): string {
    const tok = randomBytes(24).toString("hex");
    const old = reconnectByTeam.get(teamId);
    if (old) teamByToken.delete(old);
    reconnectByTeam.set(teamId, tok);
    teamByToken.set(tok, teamId);
    return tok;
  }

  function configure(opts: { teamCount?: number; roundDurationSeconds?: number }) {
    if (opts.teamCount !== undefined) {
      const n = Math.max(2, Math.min(64, Math.floor(opts.teamCount)));
      teamCount = n;
      teams = emptyTeams(teamCount);
      reconnectByTeam.clear();
      teamByToken.clear();
    }
    if (opts.roundDurationSeconds !== undefined) {
      roundDurationSeconds = Math.max(30, Math.min(24 * 3600, Math.floor(opts.roundDurationSeconds)));
    }
    broadcast();
  }

  function startGame() {
    if (status !== "lobby") return { ok: false as const, error: "Game already started" };
    startedAt = new Date().toISOString();
    currentRound = 1;
    status = "active";
    startTimerFrom(roundDurationSeconds);
    broadcast();
    return { ok: true as const };
  }

  function pauseRound() {
    if (status !== "active") return { ok: false as const, error: "Not active" };
    status = "paused";
    clearTimer();
    broadcast();
    return { ok: true as const };
  }

  function resumeRound() {
    if (status !== "paused") return { ok: false as const, error: "Not paused" };
    status = "active";
    startTimerFrom(timeRemaining > 0 ? timeRemaining : roundDurationSeconds);
    broadcast();
    return { ok: true as const };
  }

  function endRound() {
    if (status !== "active" && status !== "paused") {
      return { ok: false as const, error: "No round in progress" };
    }
    clearTimer();
    status = "results";
    broadcast();
    deps.onRoundEnd?.(currentRound);
    return { ok: true as const };
  }

  function nextRound() {
    if (status !== "results") return { ok: false as const, error: "Not in results" };
    if (currentRound === 1) {
      currentRound = 2;
      status = "active";
      startTimerFrom(roundDurationSeconds);
      broadcast();
      return { ok: true as const };
    }
    if (currentRound === 2) {
      status = "finished";
      clearTimer();
      timeRemaining = 0;
      broadcast();
      return { ok: true as const };
    }
    return { ok: false as const, error: "Invalid state" };
  }

  function resetGame(force?: boolean) {
    if (!force && (status === "active" || status === "paused")) {
      return { ok: false as const, error: "Round in progress; pass force" };
    }
    clearTimer();
    status = "lobby";
    currentRound = 0;
    timeRemaining = 0;
    startedAt = null;
    teams = emptyTeams(teamCount);
    reconnectByTeam.clear();
    teamByToken.clear();
    broadcast();
    return { ok: true as const };
  }

  type JoinResult =
    | { ok: true; teamId: number; reconnectToken: string }
    | { ok: false; error: string };

  function joinGame(teamName: string, tableNumber: number | undefined, reconnectToken: string | undefined): JoinResult {
    const name = teamName.trim();
    if (name.length < 1) return { ok: false, error: "Team name required" };
    if (name.length > 80) return { ok: false, error: "Team name too long" };

    if (reconnectToken) {
      const teamId = teamByToken.get(reconnectToken);
      if (!teamId || !teams[teamId]) return { ok: false, error: "Invalid token" };
      const t = teams[teamId];
      if (t.teamName.toLowerCase() !== name.toLowerCase()) {
        return { ok: false, error: "Token does not match team name" };
      }
      const newTok = issueToken(teamId);
      return { ok: true, teamId, reconnectToken: newTok };
    }

    const taken = Object.values(teams).find(
      (t) => t.isClaimed && t.teamName.toLowerCase() === name.toLowerCase(),
    );
    if (taken) return { ok: false, error: "Team name already taken" };

    const free = Object.values(teams).find((t) => !t.isClaimed);
    if (!free) return { ok: false, error: "No open team slots" };

    free.isClaimed = true;
    free.teamName = name;
    free.tableNumber = tableNumber;
    const tok = issueToken(free.teamId);
    broadcast();
    return { ok: true, teamId: free.teamId, reconnectToken: tok };
  }

  function submitRoundResult(
    teamId: number,
    workshopRound: 1 | 2,
    outcome: RoundOutcomePayload,
    decisions?: Round1DecisionsPayload | Round2DecisionsPayload,
  ) {
    const t = teams[teamId];
    if (!t?.isClaimed) return { ok: false as const, error: "Unknown team" };
    if (workshopRound === 1) {
      t.hasSubmittedRound1 = true;
      t.round1Outcome = outcome;
      if (decisions && "selectedSkuIds" in decisions) {
        t.round1Decisions = structuredClone(decisions);
      }
    } else {
      t.hasSubmittedRound2 = true;
      t.round2Outcome = outcome;
      if (decisions && "placements" in decisions) {
        t.round2Decisions = structuredClone(decisions);
      }
    }
    broadcast();
    return { ok: true as const };
  }

  return {
    getState,
    configure,
    startGame,
    pauseRound,
    resumeRound,
    endRound,
    nextRound,
    resetGame,
    joinGame,
    submitRoundResult,
    issueToken,
  };
}

export { DEFAULT_ROUND_DURATION, DEFAULT_TEAM_COUNT };
