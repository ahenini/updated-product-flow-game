import { create } from "zustand";

const SK = {
  teamId: "nike_ws_team_id",
  teamName: "nike_ws_team_name",
  token: "nike_ws_reconnect",
  table: "nike_ws_table",
} as const;

/** Persist team credentials across tab close (sessionStorage did not). */
function migrateFromSessionStorageOnce(): void {
  if (typeof localStorage === "undefined" || typeof sessionStorage === "undefined") return;
  try {
    if (localStorage.getItem(SK.token)) return;
    const tok = sessionStorage.getItem(SK.token);
    if (!tok) return;
    for (const key of [SK.teamId, SK.teamName, SK.token, SK.table] as const) {
      const v = sessionStorage.getItem(key);
      if (v != null) localStorage.setItem(key, v);
      sessionStorage.removeItem(key);
    }
  } catch {
    /* ignore quota / private mode */
  }
}

function readStorage(): Pick<SessionState, "teamId" | "teamName" | "reconnectToken" | "tableNumber"> {
  if (typeof localStorage === "undefined") {
    return { teamId: null, teamName: null, reconnectToken: null, tableNumber: undefined };
  }
  try {
    migrateFromSessionStorageOnce();
    const teamId = localStorage.getItem(SK.teamId);
    const teamName = localStorage.getItem(SK.teamName);
    const reconnectToken = localStorage.getItem(SK.token);
    const table = localStorage.getItem(SK.table);
    return {
      teamId: teamId ? Number(teamId) : null,
      teamName: teamName || null,
      reconnectToken: reconnectToken || null,
      tableNumber: table ? Number(table) : undefined,
    };
  } catch {
    return { teamId: null, teamName: null, reconnectToken: null, tableNumber: undefined };
  }
}

function writeSession(p: {
  teamId: number;
  teamName: string;
  reconnectToken: string;
  tableNumber?: number;
}) {
  localStorage.setItem(SK.teamId, String(p.teamId));
  localStorage.setItem(SK.teamName, p.teamName);
  localStorage.setItem(SK.token, p.reconnectToken);
  if (p.tableNumber != null) localStorage.setItem(SK.table, String(p.tableNumber));
  else localStorage.removeItem(SK.table);
}

function clearStorage() {
  for (const key of [SK.teamId, SK.teamName, SK.token, SK.table] as const) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

export type SessionState = {
  teamId: number | null;
  teamName: string | null;
  reconnectToken: string | null;
  tableNumber: number | undefined;
  hasHydrated: boolean;
  setTeamSession: (p: { teamId: number; teamName: string; reconnectToken: string; tableNumber?: number }) => void;
  clearTeamSession: () => void;
};

const initialSession = readStorage();

export const useSessionStore = create<SessionState>((set) => ({
  ...initialSession,
  hasHydrated: true,

  setTeamSession: (p) => {
    writeSession(p);
    set({
      teamId: p.teamId,
      teamName: p.teamName,
      reconnectToken: p.reconnectToken,
      tableNumber: p.tableNumber,
    });
  },

  clearTeamSession: () => {
    clearStorage();
    set({
      teamId: null,
      teamName: null,
      reconnectToken: null,
      tableNumber: undefined,
    });
  },
}));
