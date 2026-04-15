import { create } from "zustand";
import type { ServerGameState } from "@/types/session";

type WorkshopServerState = {
  serverGameState: ServerGameState | null;
  isSocketConnected: boolean;
  connectionError: string | null;
  setServerGameState: (s: ServerGameState | null) => void;
  setSocketConnected: (v: boolean) => void;
  setConnectionError: (e: string | null) => void;
};

export const useWorkshopServerStore = create<WorkshopServerState>((set) => ({
  serverGameState: null,
  isSocketConnected: false,
  connectionError: null,
  setServerGameState: (serverGameState) => set({ serverGameState }),
  setSocketConnected: (isSocketConnected) => set({ isSocketConnected }),
  setConnectionError: (connectionError) => set({ connectionError }),
}));
