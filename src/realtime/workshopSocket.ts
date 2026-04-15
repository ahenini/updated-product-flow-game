import { io, type Socket } from "socket.io-client";
import type { ServerGameState } from "@/types/session";
import { useWorkshopServerStore } from "@/store/workshopServerStore";
import { clearSessionIfStaleWithServer } from "./sessionServerSync";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL as string | undefined;

let socket: Socket | null = null;

export function getWorkshopSocket(): Socket | null {
  if (!SOCKET_URL) return null;
  if (!socket) {
    socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
  }
  return socket;
}

export function isWorkshopSocketEnabled(): boolean {
  return Boolean(SOCKET_URL);
}

/**
 * Idempotent: wires listeners once per socket instance.
 */
export function attachWorkshopSocketListeners(): () => void {
  const s = getWorkshopSocket();
  if (!s) return () => {};

  const store = useWorkshopServerStore.getState();

  const onGs = (state: ServerGameState) => {
    clearSessionIfStaleWithServer(state);
    store.setServerGameState(state);
  };
  const onConnect = () => {
    store.setSocketConnected(true);
    store.setConnectionError(null);
  };
  const onDisconnect = () => {
    store.setSocketConnected(false);
  };
  const onErr = (err: Error) => {
    store.setConnectionError(err.message || "Connection failed");
  };

  s.on("game-state-update", onGs);
  s.on("connect", onConnect);
  s.on("disconnect", onDisconnect);
  s.on("connect_error", onErr);

  if (s.connected) {
    onConnect();
  }

  return () => {
    s.off("game-state-update", onGs);
    s.off("connect", onConnect);
    s.off("disconnect", onDisconnect);
    s.off("connect_error", onErr);
  };
}
