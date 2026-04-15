import { NavLink, Outlet } from "react-router-dom";
import { SessionTimerBanner } from "@/components/session/SessionTimerBanner";

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-4 py-2 text-sm font-semibold transition ${
    isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
  }`;

export function AppShell() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="text-sm font-black tracking-tight text-slate-900">Nike Workshop</div>
          <nav className="flex flex-wrap items-center gap-2">
            <NavLink to="/round1" className={linkCls} end>
              Round 1
            </NavLink>
            <NavLink to="/round2" className={linkCls}>
              Round 2
            </NavLink>
            <NavLink to="/comparison" className={linkCls}>
              Comparison
            </NavLink>
            {import.meta.env.VITE_SOCKET_URL ? (
              <NavLink
                to="/facilitator"
                className="rounded-full px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                Facilitator
              </NavLink>
            ) : null}
          </nav>
        </div>
      </header>
      <SessionTimerBanner />
      <main className="w-full min-w-0 p-6">
        <Outlet />
      </main>
    </div>
  );
}
