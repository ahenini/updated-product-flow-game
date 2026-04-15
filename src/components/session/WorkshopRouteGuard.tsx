import { Navigate, Outlet } from "react-router-dom";
import { useSessionStore } from "@/store/sessionStore";

/** When `VITE_SOCKET_URL` is set, players must join via `/join` before workshop routes. */
export function WorkshopRouteGuard() {
  const sessionMode = Boolean(import.meta.env.VITE_SOCKET_URL);
  const teamId = useSessionStore((s) => s.teamId);

  if (!sessionMode) return <Outlet />;
  if (teamId == null) return <Navigate to="/join" replace />;
  return <Outlet />;
}
