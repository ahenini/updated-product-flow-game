import cors from "cors";
import dotenv from "dotenv";
import express, { type Request, type Response } from "express";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import { createGameStateManager } from "./game-state.ts";
import type {
  GameState,
  Round1DecisionsPayload,
  Round2DecisionsPayload,
  RoundOutcomePayload,
} from "./types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, ".env") });
dotenv.config({ path: resolve(__dirname, "..", ".env") });

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "nike2026";

function pinMatches(pin: string): boolean {
  return pin === ADMIN_PIN;
}

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
  : [
      "http://localhost:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5173",
      "http://127.0.0.1:5174",
    ];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.some((a) => origin.startsWith(a) || a === "*")) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  methods: ["GET", "POST", "OPTIONS"],
  credentials: true,
};

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: corsOptions });

const gameManager = createGameStateManager({
  onStateChange: (state: GameState) => {
    io.emit("game-state-update", state);
  },
  onTimerTick: (secondsRemaining: number) => {
    io.emit("timer-tick", secondsRemaining);
  },
});

function requirePin(req: Request, res: Response): string | null {
  const bodyPin = typeof req.body?.pin === "string" ? req.body.pin : "";
  const qPin = typeof req.query.pin === "string" ? req.query.pin : "";
  const pin = bodyPin || qPin;
  if (!pin || !pinMatches(pin)) {
    res.status(401).json({ success: false, error: "Unauthorized" });
    return null;
  }
  return pin;
}

app.use(cors(corsOptions));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    game: gameManager.getState(),
  });
});

app.post("/admin/auth", (req, res) => {
  const pin = req.body?.pin;
  if (typeof pin !== "string" || !pinMatches(pin)) {
    return res.json({ success: false, error: "Invalid PIN" });
  }
  return res.json({ success: true });
});

app.get("/admin/status", (req, res) => {
  if (!requirePin(req, res)) return;
  const s = gameManager.getState();
  const teams = Object.values(s.teams).map((t) => ({
    teamId: t.teamId,
    teamName: t.teamName,
    tableNumber: t.tableNumber,
    isClaimed: t.isClaimed,
    hasSubmitted: s.currentRound === 1 ? t.hasSubmittedRound1 : t.hasSubmittedRound2,
    hasSubmittedRound1: t.hasSubmittedRound1,
    hasSubmittedRound2: t.hasSubmittedRound2,
    isReadyForNextRound: false,
    decisionsCount: 0,
  }));
  res.json({
    success: true,
    status: s.status,
    currentRound: s.currentRound,
    roundTimeRemaining: s.timeRemaining,
    roundDurationSeconds: s.roundDurationSeconds,
    scenario: { type: "nike_workshop", narrative: "Nike workshop" },
    teams,
    teamsSubmitted: teams.filter((t) => t.isClaimed && (s.currentRound === 1 ? t.hasSubmittedRound1 : t.hasSubmittedRound2)).length,
    teamsClaimed: teams.filter((t) => t.isClaimed).length,
    teamsTotal: s.teamCount,
  });
});

app.get("/admin/scoreboard", (req, res) => {
  if (!requirePin(req, res)) return;
  const s = gameManager.getState();
  const teams = Object.values(s.teams)
    .filter((t) => t.isClaimed)
    .map((t) => ({
      teamId: t.teamId,
      teamName: t.teamName,
      systemScoreRound1: t.round1Outcome?.systemScore ?? null,
      systemScoreRound2: t.round2Outcome?.systemScore ?? null,
      merchScoreRound1: t.round1Outcome?.merchScore ?? null,
      merchScoreRound2: t.round2Outcome?.merchScore ?? null,
      round1Outcome: t.round1Outcome ?? null,
      round2Outcome: t.round2Outcome ?? null,
    }));
  res.json({
    success: true,
    currentRound: s.currentRound,
    status: s.status,
    scenario: { type: "nike_workshop", narrative: "Nike workshop", eventTriggered: false },
    teams,
  });
});

app.post("/admin/config", (req, res) => {
  if (!requirePin(req, res)) return;
  const { teamCount, roundDurationSeconds } = req.body ?? {};
  gameManager.configure({
    teamCount: typeof teamCount === "number" ? teamCount : undefined,
    roundDurationSeconds: typeof roundDurationSeconds === "number" ? roundDurationSeconds : undefined,
  });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/start-game", (req, res) => {
  if (!requirePin(req, res)) return;
  const r = gameManager.startGame();
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/pause", (req, res) => {
  if (!requirePin(req, res)) return;
  const r = gameManager.pauseRound();
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/resume", (req, res) => {
  if (!requirePin(req, res)) return;
  const r = gameManager.resumeRound();
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/end-round", (req, res) => {
  if (!requirePin(req, res)) return;
  const r = gameManager.endRound();
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/next-round", (req, res) => {
  if (!requirePin(req, res)) return;
  const r = gameManager.nextRound();
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

app.post("/admin/reset", (req, res) => {
  if (!requirePin(req, res)) return;
  const force = req.body?.force === true;
  const r = gameManager.resetGame(force);
  if (!r.ok) return res.status(400).json({ success: false, error: r.error });
  res.json({ success: true, state: gameManager.getState() });
});

type SocketData = { teamId?: number };

io.on("connection", (socket) => {
  socket.emit("game-state-update", gameManager.getState());

  socket.on(
    "join-game",
    (
      teamName: string,
      tableNumber: number | undefined,
      reconnectToken: string | undefined,
      ack?: (success: boolean, error?: string, teamId?: number, newToken?: string) => void,
    ) => {
      const r = gameManager.joinGame(
        typeof teamName === "string" ? teamName : "",
        typeof tableNumber === "number" ? tableNumber : undefined,
        typeof reconnectToken === "string" ? reconnectToken : undefined,
      );
      if (!r.ok) {
        ack?.(false, r.error);
        return;
      }
      (socket.data as SocketData).teamId = r.teamId;
      ack?.(true, undefined, r.teamId, r.reconnectToken);
    },
  );

  socket.on("submit-round-result", (...args: unknown[]) => {
    const ack = args[args.length - 1];
    if (typeof ack !== "function") return;

    const teamId = args[0] as number;
    const workshopRound = args[1] as 1 | 2;
    const outcome = args[2] as RoundOutcomePayload;
    let decisions: Round1DecisionsPayload | Round2DecisionsPayload | undefined;
    if (args.length === 5) {
      const d = args[3];
      if (d !== null && typeof d === "object") {
        decisions = d as Round1DecisionsPayload | Round2DecisionsPayload;
      }
    }

    const bound = (socket.data as SocketData).teamId;
    if (bound === undefined || bound !== teamId) {
      (ack as (success: boolean, error?: string) => void)(false, "Join a team on this browser before submitting");
      return;
    }
    if (typeof teamId !== "number" || (workshopRound !== 1 && workshopRound !== 2)) {
      (ack as (success: boolean, error?: string) => void)(false, "Invalid payload");
      return;
    }
    const r = gameManager.submitRoundResult(teamId, workshopRound, outcome, decisions);
    if (!r.ok) {
      (ack as (success: boolean, error?: string) => void)(false, r.error);
      return;
    }
    (ack as (success: boolean, error?: string) => void)(true);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[nike-workshop-server] listening on http://localhost:${PORT}`);
});
