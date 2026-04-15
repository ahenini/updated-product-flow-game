import { useCallback } from "react";

const API_URL = import.meta.env.VITE_API_URL || import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

type ApiResponse<T = unknown> = {
  success: boolean;
  error?: string;
  state?: T;
};

export type FacilitatorTeamRow = {
  teamId: number;
  teamName: string;
  tableNumber?: number;
  isClaimed: boolean;
  hasSubmitted: boolean;
  hasSubmittedRound1: boolean;
  hasSubmittedRound2: boolean;
  isReadyForNextRound: boolean;
  decisionsCount: number;
};

export type FacilitatorStatus = {
  success: boolean;
  status: string;
  currentRound: number;
  roundTimeRemaining: number;
  roundDurationSeconds?: number;
  scenario: { type: string; narrative: string };
  teams: FacilitatorTeamRow[];
  teamsSubmitted: number;
  teamsClaimed: number;
  teamsTotal: number;
};

export type ScoreboardTeamRow = {
  teamId: number;
  teamName: string;
  systemScoreRound1: number | null;
  systemScoreRound2: number | null;
  merchScoreRound1: number | null;
  merchScoreRound2: number | null;
};

export type ScoreboardData = {
  success: boolean;
  currentRound: number;
  status: string;
  scenario: { type: string; narrative: string; eventTriggered: boolean };
  teams: ScoreboardTeamRow[];
};

function getPin(): string {
  return sessionStorage.getItem("nike_facilitator_pin") || "";
}

export function useFacilitator() {
  const adminRequest = useCallback(
    async <T = unknown>(endpoint: string, method: "GET" | "POST" = "POST", body?: Record<string, unknown>): Promise<ApiResponse<T>> => {
      const pin = getPin();
      if (!pin) return { success: false, error: "Not authenticated" };
      try {
        const options: RequestInit = {
          method,
          headers: { "Content-Type": "application/json" },
        };
        if (method === "POST") {
          options.body = JSON.stringify({ pin, ...body });
        }
        const url =
          method === "GET" ? `${API_URL}${endpoint}?pin=${encodeURIComponent(pin)}` : `${API_URL}${endpoint}`;
        const response = await fetch(url, options);
        const data = (await response.json()) as ApiResponse<T>;
        if (!response.ok) {
          return { success: false, error: data.error || response.statusText };
        }
        return data;
      } catch {
        return { success: false, error: "Connection error" };
      }
    },
    [],
  );

  const authenticate = useCallback(async (pin: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_URL}/admin/auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = (await response.json()) as ApiResponse;
      if (data.success) {
        sessionStorage.setItem("nike_facilitator_pin", pin);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const getStatus = useCallback(async (): Promise<FacilitatorStatus | null> => {
    const result = await adminRequest<FacilitatorStatus>("/admin/status", "GET");
    if (result.success && Array.isArray((result as FacilitatorStatus).teams)) {
      return result as FacilitatorStatus;
    }
    return null;
  }, [adminRequest]);

  const getScoreboard = useCallback(async (): Promise<ScoreboardData | null> => {
    const result = await adminRequest<ScoreboardData>("/admin/scoreboard", "GET");
    if (result.success && Array.isArray((result as ScoreboardData).teams)) {
      return result as ScoreboardData;
    }
    return null;
  }, [adminRequest]);

  const configureTeamCount = useCallback(
    async (teamCount: number) => adminRequest("/admin/config", "POST", { teamCount }),
    [adminRequest],
  );

  const configureRoundDuration = useCallback(
    async (roundDurationSeconds: number) => adminRequest("/admin/config", "POST", { roundDurationSeconds }),
    [adminRequest],
  );

  const startGame = useCallback(async () => adminRequest("/admin/start-game", "POST"), [adminRequest]);
  const pauseRound = useCallback(async () => adminRequest("/admin/pause", "POST"), [adminRequest]);
  const resumeRound = useCallback(async () => adminRequest("/admin/resume", "POST"), [adminRequest]);
  const endRound = useCallback(async () => adminRequest("/admin/end-round", "POST"), [adminRequest]);
  const nextRound = useCallback(async () => adminRequest("/admin/next-round", "POST"), [adminRequest]);
  const resetGame = useCallback(
    async (force?: boolean) => adminRequest("/admin/reset", "POST", force ? { force: true } : undefined),
    [adminRequest],
  );

  const checkStoredAuth = useCallback(async (): Promise<boolean> => {
    const pin = sessionStorage.getItem("nike_facilitator_pin");
    if (!pin) return false;
    return authenticate(pin);
  }, [authenticate]);

  const logout = useCallback(() => {
    sessionStorage.removeItem("nike_facilitator_pin");
  }, []);

  return {
    authenticate,
    checkStoredAuth,
    logout,
    getStatus,
    getScoreboard,
    configureTeamCount,
    configureRoundDuration,
    startGame,
    pauseRound,
    resumeRound,
    endRound,
    nextRound,
    resetGame,
  };
}
