import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { loadScenarioBundle } from "@/data/loadScenarioBundle";
import { AppShell } from "@/components/layout/AppShell";
import { TeamSessionBootstrap } from "@/components/session/TeamSessionBootstrap";
import { WorkshopRouteGuard } from "@/components/session/WorkshopRouteGuard";
import { WorkshopSocketProvider } from "@/components/session/WorkshopSocketProvider";
import { ComparisonPage } from "@/routes/ComparisonPage";
import { FacilitatorPage } from "@/routes/FacilitatorPage";
import { Round1Page } from "@/routes/Round1Page";
import { Round2Page } from "@/routes/Round2Page";
import { TeamJoinPage } from "@/routes/TeamJoinPage";
import { useWorkshopStore } from "@/store/workshopStore";

export default function App() {
  const setScenario = useWorkshopStore((s) => s.setScenario);
  const [fatal, setFatal] = useState<string | null>(null);
  const [banner, setBanner] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await loadScenarioBundle("/data");
      if (cancelled) return;
      if (!res.ok) {
        setFatal(res.errors.join(" "));
        return;
      }
      setScenario(res.scenario, res.warnings);
      if (res.warnings.length) setBanner(res.warnings);
    })();
    return () => {
      cancelled = true;
    };
  }, [setScenario]);

  if (fatal) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Could not load scenario</h1>
        <p className="mt-2 max-w-lg text-sm text-slate-600">{fatal}</p>
      </div>
    );
  }

  return (
    <>
      {banner.length > 0 ? (
        <div
          className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm text-amber-950"
          role="status"
        >
          <div className="flex w-full min-w-0 flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-bold">Data warnings</div>
              <ul className="mt-1 list-inside list-disc text-amber-900">
                {banner.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900"
              onClick={() => setBanner([])}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}
      <WorkshopSocketProvider>
        <TeamSessionBootstrap />
        <Routes>
          <Route path="/facilitator" element={<FacilitatorPage />} />
          <Route path="/join" element={<TeamJoinPage />} />
          <Route element={<WorkshopRouteGuard />}>
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/round1" replace />} />
              <Route path="round1" element={<Round1Page />} />
              <Route path="round2" element={<Round2Page />} />
              <Route path="comparison" element={<ComparisonPage />} />
            </Route>
          </Route>
        </Routes>
      </WorkshopSocketProvider>
    </>
  );
}
