import { useMemo, useState } from "react";

type Decision = {
  roundId: number;
  roundTitle: string;
  actionIds: string[];
  actionNames: string[];
  grossSavings: number;
  netSavings: number;
  riskPenalty: number;
  serviceBonus: number;
  discussionBonus: number;
  synergyBonus: number;
};

type Team = {
  id: number;
  name: string;
  decisions: Decision[];
};

type ActionCard = {
  id: string;
  name: string;
  type: "Stabilize" | "Optimize" | "Transform";
  summary: string;
  baseSavings: number;
  risk: number;
  service: number;
  difficulty: number;
  roi: number;
  discussion: string[];
  kpis: string[];
};

type Round = {
  id: number;
  title: string;
  shortTitle: string;
  lever: string;
  valuePool: number;
  prompt: string;
  metricFocus: string[];
  actions: ActionCard[];
};

const rounds: Round[] = [
  {
    id: 1,
    title: "Round 1 · Inventory Working Capital",
    shortTitle: "Inventory",
    lever: "Reduce early-season oversupply and inventory dwell time",
    valuePool: 180,
    prompt:
      "Month 1 inventory is too high versus true demand. Choose two moves to reduce excess inventory while protecting service.",
    metricFocus: ["Inventory", "Flow alignment", "Service"],
    actions: [
      {
        id: "r1a1",
        name: "Rephase carryover production",
        type: "Optimize",
        summary: "Delay a portion of predictable carryover supply into months 2–3 instead of loading month 1.",
        baseSavings: 155,
        risk: 10,
        service: 8,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Best when teams recognize carryover is a major source of the peak.",
          "Creates meaningful inventory reduction with limited consumer disruption.",
          "Requires planning discipline and confidence in replenishment timing.",
        ],
        kpis: ["Weeks of supply", "Inventory days held", "Demand plan vs. consumption gap"],
      },
      {
        id: "r1a2",
        name: "Split wholesale orders into monthly releases",
        type: "Transform",
        summary: "Move from one large seasonal order to monthly allocations tied to expected demand.",
        baseSavings: 165,
        risk: 20,
        service: 5,
        difficulty: 5,
        roi: 5,
        discussion: [
          "High upside because it attacks the behavioral source of front-loading.",
          "Can create account friction if introduced too broadly, too fast.",
          "Strong ideation topic for incentives, governance, and account negotiation.",
        ],
        kpis: ["Allocation adherence", "Call-off timing", "Partner service level"],
      },
      {
        id: "r1a3",
        name: "Pilot digital-first release logic",
        type: "Stabilize",
        summary: "Start in Nike-controlled digital channels to prove value before scaling to accounts.",
        baseSavings: 125,
        risk: 6,
        service: 12,
        difficulty: 2,
        roi: 3,
        discussion: [
          "Lower-value near-term move, but strongest proof-of-value path.",
          "Creates a safe test bed for the broader flow agenda.",
          "Good option for teams prioritizing feasibility and learning.",
        ],
        kpis: ["Pilot sell-through", "Digital availability", "Test-and-learn speed"],
      },
      {
        id: "r1a4",
        name: "Create single demand owner for pilot",
        type: "Stabilize",
        summary: "Assign one accountable owner to reconcile Merch, Sales, and Supply assumptions.",
        baseSavings: 115,
        risk: 4,
        service: 10,
        difficulty: 2,
        roi: 3,
        discussion: [
          "Lower direct savings, but a strong enabler for later rounds.",
          "Useful if the workshop wants to emphasize operating model change.",
          "May feel less exciting, but often improves decision quality downstream.",
        ],
        kpis: ["Forecast bias", "Decision latency", "Cross-functional alignment"],
      },
    ],
  },
  {
    id: 2,
    title: "Round 2 · DC Storage Capacity",
    shortTitle: "DC Capacity",
    lever: "Reduce artificial peak storage and handling costs",
    valuePool: 110,
    prompt: "DC capacity is inflated by early-season peaks. Choose two moves to smooth volume through the network.",
    metricFocus: ["Network cost", "Peak utilization", "Service"],
    actions: [
      {
        id: "r2a1",
        name: "Convert selected nodes to flow-through",
        type: "Transform",
        summary: "Use DCs as distribution flow-through points instead of short-term storage for selected volume.",
        baseSavings: 108,
        risk: 18,
        service: 4,
        difficulty: 5,
        roi: 5,
        discussion: [
          "High upside if teams believe the peak is operationally artificial.",
          "Can break if inbound and outbound synchronization is weak.",
          "Good card for discussing supply chain design vs. planning behavior.",
        ],
        kpis: ["Days in DC", "Peak-to-average volume ratio", "Cost per unit handled"],
      },
      {
        id: "r2a2",
        name: "Cross-dock predictable carryover volume",
        type: "Optimize",
        summary: "Fast-track high-confidence carryover styles with minimal dwell time in DCs.",
        baseSavings: 92,
        risk: 9,
        service: 10,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Balanced choice with good economics and manageable complexity.",
          "Works best where styles are predictable and allocation logic is clear.",
          "A practical workshop option because it is tangible and easy to debate.",
        ],
        kpis: ["Cross-dock share", "Dwell time", "Outbound variance"],
      },
      {
        id: "r2a3",
        name: "Smooth inbound calendar by week",
        type: "Optimize",
        summary: "Stagger receipts weekly instead of pre-positioning most volume for month 1.",
        baseSavings: 98,
        risk: 12,
        service: 7,
        difficulty: 4,
        roi: 4,
        discussion: [
          "Targets the root cause of the peak directly.",
          "Requires confidence in call-off visibility and planning adherence.",
          "A strong option if teams want to address process before network redesign.",
        ],
        kpis: ["Inbound profile", "Days at capacity threshold", "Weekly variance"],
      },
      {
        id: "r2a4",
        name: "Re-route overflow across Nike and 3P nodes",
        type: "Stabilize",
        summary: "Shift volume across network nodes to reduce the highest peaks without redesigning the model.",
        baseSavings: 80,
        risk: 8,
        service: 8,
        difficulty: 2,
        roi: 3,
        discussion: [
          "Safer move, but may treat the symptom more than the source.",
          "Good for teams focused on near-term execution practicality.",
          "Useful discussion on regional cost-to-serve tradeoffs.",
        ],
        kpis: ["Node utilization", "Regional service cost", "Overflow usage"],
      },
    ],
  },
  {
    id: 3,
    title: "Round 3 · Manufacturing Capacity",
    shortTitle: "Manufacturing",
    lever: "Reduce overtime, peak inefficiency, and wasted capacity",
    valuePool: 140,
    prompt: "Factories are ramping to serve artificial early peaks. Choose two moves to make production more flexible and efficient.",
    metricFocus: ["Factory utilization", "Overtime", "Flexibility"],
    actions: [
      {
        id: "r3a1",
        name: "Stagger seasonal color launches",
        type: "Transform",
        summary: "Spread style-color launches across the season instead of setting all first-available dates to day 1.",
        baseSavings: 132,
        risk: 14,
        service: 8,
        difficulty: 4,
        roi: 5,
        discussion: [
          "Directly attacks merchandising-created production peaks.",
          "Strong strategic fit, but requires courage around launch cadence and newness.",
          "Excellent discussion starter for Merch + Supply alignment.",
        ],
        kpis: ["Launch cadence", "Peak vs. average utilization", "Line efficiency"],
      },
      {
        id: "r3a2",
        name: "Reserve chase capacity for proven winners",
        type: "Optimize",
        summary: "Keep a portion of capacity uncommitted so late winners can be replenished quickly.",
        baseSavings: 118,
        risk: 10,
        service: 12,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Very strong if teams understand value comes from preserving optionality.",
          "Less dramatic near-term than launch staggering, but powerful in later rounds.",
          "Links well to unmet demand and markdown discussions.",
        ],
        kpis: ["Reserved capacity", "Late-season fill rate", "Premium labor share"],
      },
      {
        id: "r3a3",
        name: "Pre-position materials, not finished goods",
        type: "Optimize",
        summary: "Shift flexibility upstream by staging materials and components rather than fully built product.",
        baseSavings: 112,
        risk: 9,
        service: 10,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Operationally elegant and strong for discussion with supply chain teams.",
          "Requires material visibility and some vendor readiness.",
          "Good option for balancing cost and responsiveness.",
        ],
        kpis: ["Material availability", "Lead-time compression", "Production responsiveness"],
      },
      {
        id: "r3a4",
        name: "Cap overtime and accept lower month-1 readiness",
        type: "Stabilize",
        summary: "Force a cost discipline by reducing overtime dependence, even if month 1 supply is slightly tighter.",
        baseSavings: 96,
        risk: 16,
        service: 2,
        difficulty: 3,
        roi: 3,
        discussion: [
          "Can save money, but service risk rises fast without supporting moves.",
          "Useful to test whether teams over-index on cost vs. demand capture.",
          "Often sparks debate on tradeoffs rather than absolute answers.",
        ],
        kpis: ["% production in overtime", "Unit cost", "Initial availability"],
      },
    ],
  },
  {
    id: 4,
    title: "Round 4 · Unmet Demand",
    shortTitle: "Demand Capture",
    lever: "Capture late-season demand that is currently lost",
    valuePool: 260,
    prompt: "Early peaks consumed flexibility, and demand is still there later in the season. Choose two moves to recover lost sales.",
    metricFocus: ["Fill rate", "Late-season availability", "Revenue recovery"],
    actions: [
      {
        id: "r4a1",
        name: "Reserve chase capacity for late winners",
        type: "Transform",
        summary: "Protect capacity and inventory flexibility so the team can refill proven winners later in the season.",
        baseSavings: 245,
        risk: 14,
        service: 14,
        difficulty: 4,
        roi: 5,
        discussion: [
          "Highest value option when teams understand the cost of running out later.",
          "Works best if earlier rounds protected flexibility.",
          "Powerful link between supply agility and commercial value.",
        ],
        kpis: ["Stockout rate", "Fill rate", "Recovered demand"],
      },
      {
        id: "r4a2",
        name: "Trigger weekly replenishment from sell-through",
        type: "Optimize",
        summary: "Shift from seasonal assumptions to weekly replenishment based on live demand signals.",
        baseSavings: 220,
        risk: 9,
        service: 12,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Strong balanced choice and easy for teams to understand.",
          "Requires analytics, decision cadence, and supply follow-through.",
          "Good workshop bridge into process redesign and operating rhythm.",
        ],
        kpis: ["Replenishment frequency", "Demand signal accuracy", "Service level"],
      },
      {
        id: "r4a3",
        name: "Dynamically reallocate supply across channels",
        type: "Transform",
        summary: "Move supply to the strongest demand signals in-season rather than locking allocation early.",
        baseSavings: 230,
        risk: 22,
        service: 10,
        difficulty: 5,
        roi: 5,
        discussion: [
          "Very high upside, but high political and channel-management complexity.",
          "Great for sparking debate around governance and incentives.",
          "Teams choosing this are betting on strong enterprise orchestration.",
        ],
        kpis: ["Channel fill rate", "Reallocation speed", "Margin protection"],
      },
      {
        id: "r4a4",
        name: "Fast-follow only on hero SKUs",
        type: "Stabilize",
        summary: "Focus replenishment agility on a small set of hero styles instead of the broader portfolio.",
        baseSavings: 185,
        risk: 5,
        service: 10,
        difficulty: 2,
        roi: 3,
        discussion: [
          "Conservative but practical.",
          "Captures less value, though it is easy to pilot.",
          "Useful when teams want a sharp test case rather than full-system change.",
        ],
        kpis: ["Hero SKU in-stock", "Speed-to-replenish", "Revenue on top items"],
      },
    ],
  },
  {
    id: 5,
    title: "Round 5 · Markdown Reduction",
    shortTitle: "Markdown",
    lever: "Keep inventory in the full-price selling window and avoid overhang",
    valuePool: 130,
    prompt: "Too much volume lands too early and too broadly. Choose two moves to reduce end-of-season overhang and markdown pressure.",
    metricFocus: ["Markdown rate", "Full-price sell-through", "Portfolio discipline"],
    actions: [
      {
        id: "r5a1",
        name: "Phase color launches through the season",
        type: "Transform",
        summary: "Launch core colors first and hold seasonal variations for later drops tied to demand visibility.",
        baseSavings: 124,
        risk: 12,
        service: 8,
        difficulty: 4,
        roi: 5,
        discussion: [
          "Highly aligned to the theme that newness does not need to be day 1 only.",
          "Strong link to both markdown reduction and manufacturing smoothing.",
          "Excellent cross-functional ideation topic.",
        ],
        kpis: ["Full-price window sell-through", "Launch density", "Markdown exposure"],
      },
      {
        id: "r5a2",
        name: "Set weekly sell-through gates for early exits",
        type: "Optimize",
        summary: "Throttle underperforming styles earlier using minimum weekly sell-through thresholds.",
        baseSavings: 108,
        risk: 7,
        service: 7,
        difficulty: 3,
        roi: 4,
        discussion: [
          "Disciplined commercial play that usually sparks good debate.",
          "Requires teams to accept quicker exits on weak bets.",
          "Useful for discussing decision rights and review cadence.",
        ],
        kpis: ["Weekly sell-through", "Exit speed", "Markdown dollars"],
      },
      {
        id: "r5a3",
        name: "Move to rolling open-to-buy reviews",
        type: "Optimize",
        summary: "Reset seasonal commitment logic with monthly or weekly open-to-buy refreshes.",
        baseSavings: 114,
        risk: 11,
        service: 8,
        difficulty: 4,
        roi: 4,
        discussion: [
          "Good balance of structural impact and realism.",
          "Works best when combined with stronger demand governance.",
          "Strong topic for sessions focused on planning cadence and incentives.",
        ],
        kpis: ["OTB flexibility", "Inventory overhang", "Margin"],
      },
      {
        id: "r5a4",
        name: "Add end-of-season commitment gate",
        type: "Stabilize",
        summary: "Force an explicit risk review before committing low-confidence tail volume.",
        baseSavings: 92,
        risk: 4,
        service: 9,
        difficulty: 2,
        roi: 3,
        discussion: [
          "Lower upside, but easy to explain and adopt.",
          "Often chosen by teams favoring governance over bigger commercial moves.",
          "Good way to reveal how bold different teams are.",
        ],
        kpis: ["Tail volume", "Commitment approval rate", "End-of-season WOS"],
      },
    ],
  },
];

const teamColors = [
  "from-orange-500 to-red-600",
  "from-slate-700 to-slate-900",
  "from-amber-400 to-orange-500",
  "from-neutral-500 to-neutral-700",
];

const defaultTeams: Team[] = [
  { id: 1, name: "Team Pegasus", decisions: [] },
  { id: 2, name: "Team Air", decisions: [] },
  { id: 3, name: "Team Swoosh", decisions: [] },
  { id: 4, name: "Team Zoom", decisions: [] },
];

export default function NikeFlowShiftGame() {
  const [screen, setScreen] = useState<"intro" | "round" | "results" | "final">("intro");
  const [currentRound, setCurrentRound] = useState(0);
  const [selectedTeamId, setSelectedTeamId] = useState(1);
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([]);
  const [activeActionId, setActiveActionId] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>(defaultTeams);

  const round = rounds[currentRound];
  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || teams[0];
  const activeAction = round?.actions.find((a) => a.id === activeActionId) || null;
  const selectedActions = round?.actions.filter((a) => selectedActionIds.includes(a.id)) || [];

  const derivedTeams = useMemo(() => {
    return teams
      .map((team) => {
        const totals = team.decisions.reduce(
          (acc, d) => {
            acc.grossSavings += d.grossSavings;
            acc.netSavings += d.netSavings;
            acc.risk += d.riskPenalty;
            acc.service += d.serviceBonus;
            acc.discussion += d.discussionBonus;
            return acc;
          },
          { grossSavings: 0, netSavings: 0, risk: 0, service: 0, discussion: 0 }
        );

        const flowIndex = Math.round(100 + totals.netSavings / 25 - totals.risk / 2 + totals.service / 3);
        return { ...team, ...totals, flowIndex };
      })
      .sort((a, b) => b.netSavings - a.netSavings);
  }, [teams]);

  const leaderboardMap = new Map(derivedTeams.map((team, idx) => [team.id, idx + 1]));
  const latestDecision = selectedTeam.decisions[selectedTeam.decisions.length - 1];

  function teamColor(idx: number) {
    return teamColors[idx % teamColors.length];
  }

  function toggleAction(actionId: string) {
    setActiveActionId(actionId);
    setSelectedActionIds((prev) => {
      if (prev.includes(actionId)) return prev.filter((id) => id !== actionId);
      if (prev.length >= 2) return [prev[1], actionId];
      return [...prev, actionId];
    });
  }

  function computeRoundOutcome(actions: ActionCard[], roundIndex: number) {
    const roundNumber = roundIndex + 1;
    const priorIds = selectedTeam.decisions.flatMap((d) => d.actionIds);

    let synergyBonus = 0;
    if (roundNumber === 2 && priorIds.some((id) => id === "r1a1" || id === "r1a3")) synergyBonus = 8;
    if (roundNumber === 3 && priorIds.some((id) => id === "r1a1" || id === "r2a3")) synergyBonus = 10;
    if (roundNumber === 4 && priorIds.some((id) => id === "r3a2" || id === "r3a3")) synergyBonus = 12;
    if (roundNumber === 5 && priorIds.some((id) => id === "r3a1" || id === "r4a2")) synergyBonus = 9;

    const grossBase = actions.reduce((sum, action) => sum + action.baseSavings, 0);
    const totalRisk = actions.reduce((sum, action) => sum + action.risk, 0);
    const totalService = actions.reduce((sum, action) => sum + action.service, 0);
    const discussionBonus = actions.reduce(
      (sum, action) => sum + (action.type === "Transform" ? 6 : action.type === "Optimize" ? 4 : 2),
      0
    );
    const pairingBonus = actions.length === 2 ? 6 : 0;
    const overlapPenalty = actions.length === 2 && actions[0].type === actions[1].type ? 3 : 0;

    const grossSavings = Math.min(rounds[roundIndex].valuePool, grossBase + synergyBonus);
    const riskPenalty = totalRisk + overlapPenalty;
    const serviceBonus = totalService + pairingBonus;
    const netSavings = Math.max(0, grossSavings - riskPenalty + serviceBonus + discussionBonus);

    return { grossSavings, riskPenalty, serviceBonus, discussionBonus, netSavings, synergyBonus };
  }

  function confirmDecision() {
    if (selectedActions.length !== 2) return;
    const outcome = computeRoundOutcome(selectedActions, currentRound);

    setTeams((prev) =>
      prev.map((team) =>
        team.id === selectedTeamId
          ? {
              ...team,
              decisions: [
                ...team.decisions,
                {
                  roundId: round.id,
                  roundTitle: round.shortTitle,
                  actionIds: selectedActions.map((a) => a.id),
                  actionNames: selectedActions.map((a) => a.name),
                  grossSavings: outcome.grossSavings,
                  netSavings: outcome.netSavings,
                  riskPenalty: outcome.riskPenalty,
                  serviceBonus: outcome.serviceBonus,
                  discussionBonus: outcome.discussionBonus,
                  synergyBonus: outcome.synergyBonus,
                },
              ],
            }
          : team
      )
    );

    setScreen("results");
  }

  function nextStep() {
    setSelectedActionIds([]);
    setActiveActionId(null);
    if (currentRound < rounds.length - 1) {
      setCurrentRound((r) => r + 1);
      setScreen("round");
    } else {
      setScreen("final");
    }
  }

  function resetGame() {
    setTeams(defaultTeams);
    setCurrentRound(0);
    setSelectedTeamId(1);
    setSelectedActionIds([]);
    setActiveActionId(null);
    setScreen("intro");
  }

  const card = "rounded-3xl border border-stone-200 bg-white shadow-sm";
  const pill = "rounded-full px-3 py-1 text-xs font-semibold tracking-wide";

  return (
    <div className="min-h-screen bg-stone-100 text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-6">
        <header className="mb-6 rounded-[28px] bg-white px-5 py-4 shadow-sm ring-1 ring-stone-200">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-600 text-xl font-black text-white">N</div>
              <div>
                <div className="text-2xl font-black tracking-tight">Flow Shift</div>
                <div className="text-sm text-slate-500">Nike product flow workshop challenge</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatTile label="Round" value={`${Math.min(currentRound + 1, 5)} / 5`} />
              <StatTile label="Teams" value="4" />
              <StatTile label="Winner Score" value={`$${Math.round(derivedTeams[0]?.netSavings || 0).toLocaleString()}M`} />
              <StatTile label="Format" value="Competitive" />
            </div>
          </div>
        </header>

        {screen === "intro" && (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
            <div className={`${card} p-8`}>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-sm font-semibold text-orange-700">
                Workshop game prototype
              </div>
              <h1 className="max-w-3xl text-4xl font-black tracking-tight text-slate-900">
                Compete to unlock the most value from Nike’s five product-flow levers.
              </h1>
              <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
                Teams play five fast rounds. In each round they choose two actions to improve flow, reduce cost,
                protect service, and spark discussion on what it would actually take to capture the opportunity.
              </p>

              <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <FeatureCard title="5 rounds" body="One round per lever with 5–10 minute decision windows." />
                <FeatureCard title="2 actions per round" body="Teams must combine two moves and manage the tradeoffs between them." />
                <FeatureCard title="Hidden scoring" body="Potential is removed from cards and stays in the background logic." />
                <FeatureCard title="4-team leaderboard" body="Teams compare results live after every round." />
                <FeatureCard title="Nike workshop style" body="Built for discussion, not just simulation." />
                <FeatureCard title="Decision support" body="Risk, difficulty, and ROI are shown only inside the detail panel." />
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <button onClick={() => setScreen("round")} className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700">
                  Start round 1
                </button>
                <button onClick={resetGame} className="rounded-2xl border border-stone-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-stone-50">
                  Reset demo
                </button>
              </div>
            </div>

            <div className={`${card} p-6`}>
              <div className="mb-4 text-lg font-black">Rounds</div>
              <div className="space-y-3">
                {rounds.map((r, idx) => (
                  <div key={r.id} className="rounded-2xl border border-stone-200 p-4">
                    <div className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Round {idx + 1}</div>
                    <div className="mt-1 text-lg font-bold text-slate-900">{r.shortTitle}</div>
                    <div className="mt-1 text-sm text-slate-600">{r.lever}</div>
                    <div className="mt-3 text-sm font-semibold text-orange-700">Decision combo challenge</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {screen === "round" && (
          <div className="grid gap-6 xl:grid-cols-[1.5fr_.9fr]">
            <div className="space-y-6">
              <section className={`${card} overflow-hidden`}>
                <div className="bg-gradient-to-r from-orange-600 to-red-600 px-6 py-6 text-white">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold uppercase tracking-[0.2em] text-orange-100">Decision round</div>
                      <h2 className="mt-2 text-3xl font-black tracking-tight">{round.title}</h2>
                      <p className="mt-2 max-w-3xl text-sm leading-7 text-orange-50">{round.prompt}</p>
                    </div>
                    <div className="rounded-3xl bg-white/10 px-5 py-4 text-right backdrop-blur-sm">
                      <div className="text-xs font-bold uppercase tracking-[0.16em] text-orange-100">Selection rule</div>
                      <div className="mt-1 text-3xl font-black">Pick 2</div>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 p-6 md:grid-cols-3">
                  {round.metricFocus.map((metric) => (
                    <div key={metric} className="rounded-2xl bg-stone-50 px-4 py-4">
                      <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Metric focus</div>
                      <div className="mt-2 text-base font-bold text-slate-900">{metric}</div>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <div className="text-xl font-black">Choose two actions</div>
                    <div className="text-sm text-slate-500">Cards show only a short description. Click one to open more detail before locking two choices.</div>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-stone-200">
                    Team in turn: <span className="text-orange-700">{selectedTeam.name}</span>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {round.actions.map((action) => {
                    const selected = selectedActionIds.includes(action.id);
                    return (
                      <button
                        key={action.id}
                        onClick={() => toggleAction(action.id)}
                        className={`text-left ${card} p-5 transition ${selected ? "ring-2 ring-orange-500" : "hover:-translate-y-0.5 hover:shadow-md"}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div
                              className={`inline-flex ${pill} ${
                                action.type === "Transform"
                                  ? "bg-red-50 text-red-700"
                                  : action.type === "Optimize"
                                  ? "bg-orange-50 text-orange-700"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {action.type}
                            </div>
                            <h3 className="mt-3 text-xl font-black tracking-tight text-slate-900">{action.name}</h3>
                          </div>
                        </div>
                        <p className="mt-3 text-sm leading-7 text-slate-600">{action.summary}</p>
                        <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
                          <span className="rounded-full bg-stone-100 px-3 py-1 text-slate-700">Tap for details</span>
                          <span className="rounded-full bg-orange-50 px-3 py-1 text-orange-700">Decision card</span>
                          {selected && <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">Selected</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            <aside className="space-y-6">
              <div className={`${card} p-5`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Teams</div>
                <div className="mt-4 space-y-3">
                  {teams.map((team, idx) => (
                    <button
                      key={team.id}
                      onClick={() => setSelectedTeamId(team.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        selectedTeamId === team.id ? "border-orange-400 bg-orange-50" : "border-stone-200 bg-white hover:bg-stone-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-2xl bg-gradient-to-br ${teamColor(idx)}`} />
                          <div>
                            <div className="font-bold text-slate-900">{team.name}</div>
                            <div className="text-xs text-slate-500">{team.decisions.length} rounds completed</div>
                          </div>
                        </div>
                        <div className="text-sm font-bold text-slate-600">#{leaderboardMap.get(team.id) || "-"}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className={`${card} p-5`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Action details</div>
                {activeAction ? (
                  <div>
                    <h3 className="mt-3 text-2xl font-black tracking-tight text-slate-900">{activeAction.name}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">{activeAction.summary}</p>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      <MiniStat label="Risk" value={`${Math.ceil(activeAction.risk / 5)}/5`} />
                      <MiniStat label="Difficulty" value={`${activeAction.difficulty}/5`} />
                      <MiniStat label="ROI" value={`${activeAction.roi}/5`} />
                    </div>
                    <div className="mt-5">
                      <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Why teams might choose it</div>
                      <ul className="mt-3 space-y-2 text-sm leading-7 text-slate-600">
                        {activeAction.discussion.map((item) => (
                          <li key={item} className="rounded-2xl bg-stone-50 px-3 py-2">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-5">
                      <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">KPIs influenced</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {activeAction.kpis.map((kpi) => (
                          <span key={kpi} className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-slate-700">
                            {kpi}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-2xl bg-stone-50 p-4 text-sm text-slate-500">
                    Select a card to view risk, difficulty, ROI, tradeoffs, and discussion prompts.
                  </div>
                )}
              </div>

              <div className={`${card} p-5`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Confirm choice</div>
                {selectedActions.length > 0 ? (
                  <div>
                    <div className="mt-3 text-lg font-black text-slate-900">Selected actions</div>
                    <div className="mt-3 space-y-2">
                      {selectedActions.map((action) => (
                        <div key={action.id} className="rounded-2xl bg-stone-50 px-3 py-3 text-sm font-semibold text-slate-700">
                          {action.name}
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-sm text-slate-600">
                      Choose exactly two actions for {selectedTeam.name}. Scoring is hidden and results will reflect savings adjusted for risk and service impact.
                    </p>
                    <button
                      onClick={confirmDecision}
                      disabled={selectedActions.length !== 2}
                      className="mt-5 w-full rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-stone-300"
                    >
                      Lock 2 decisions for {selectedTeam.name}
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 rounded-2xl bg-stone-50 p-4 text-sm text-slate-500">Choose two actions to proceed.</div>
                )}
              </div>
            </aside>
          </div>
        )}

        {screen === "results" && latestDecision && (
          <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr]">
            <div className={`${card} overflow-hidden`}>
              <div className="bg-black px-6 py-6 text-white">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold uppercase tracking-[0.18em] text-orange-300">Round result</div>
                    <h2 className="mt-2 text-3xl font-black tracking-tight">{selectedTeam.name} completed {round.shortTitle}</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-7 text-stone-300">
                      The selected moves generated gross savings, then were adjusted for execution risk, service impact, and discussion value.
                    </p>
                  </div>
                  <div className="rounded-3xl bg-white/10 px-5 py-4 text-right backdrop-blur-sm">
                    <div className="text-xs font-bold uppercase tracking-[0.16em] text-stone-300">Net savings</div>
                    <div className="mt-1 text-4xl font-black text-white">${latestDecision.netSavings}M</div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 p-6 md:grid-cols-4">
                <ResultStat label="Gross savings" value={`$${latestDecision.grossSavings}M`} tone="orange" />
                <ResultStat label="Risk penalty" value={`-${latestDecision.riskPenalty}`} tone="slate" />
                <ResultStat label="Service bonus" value={`+${latestDecision.serviceBonus}`} tone="emerald" />
                <ResultStat label="Discussion bonus" value={`+${latestDecision.discussionBonus}`} tone="amber" />
              </div>

              <div className="border-t border-stone-200 p-6">
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Coach commentary</div>
                <div className="mt-3 rounded-2xl bg-stone-50 p-4 text-sm leading-7 text-slate-700">
                  {latestDecision.actionNames.join(" + ")} {latestDecision.synergyBonus > 0 ? `benefited from earlier choices and earned a synergy bonus of +$${latestDecision.synergyBonus}M.` : `created standalone impact without synergy carryover.`} This round is designed to spark debate on whether the chosen combination is bold enough, feasible enough, and targeted at the true root cause.
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className={`${card} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Leaderboard</div>
                    <div className="mt-1 text-2xl font-black">After round {currentRound + 1}</div>
                  </div>
                  <div className="rounded-full bg-orange-50 px-3 py-1 text-sm font-bold text-orange-700">Live ranking</div>
                </div>
                <div className="mt-4 space-y-3">
                  {derivedTeams.map((team, idx) => (
                    <div key={team.id} className={`rounded-2xl border p-4 ${idx === 0 ? "border-orange-300 bg-orange-50" : "border-stone-200 bg-white"}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`h-10 w-10 rounded-2xl bg-gradient-to-br ${teamColor(idx)}`} />
                          <div>
                            <div className="font-bold text-slate-900">#{idx + 1} · {team.name}</div>
                            <div className="text-xs text-slate-500">Flow Index {team.flowIndex}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Net</div>
                          <div className="text-xl font-black text-slate-900">${team.netSavings}M</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`${card} p-5`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Continue</div>
                <p className="mt-3 text-sm leading-7 text-slate-600">Move to the next lever and continue building the team’s value capture story.</p>
                <button onClick={nextStep} className="mt-5 w-full rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-700">
                  {currentRound < rounds.length - 1 ? "Go to next round" : "View final results"}
                </button>
              </div>
            </div>
          </div>
        )}

        {screen === "final" && (
          <div className="space-y-6">
            <section className={`${card} overflow-hidden`}>
              <div className="bg-black px-6 py-8 text-white">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <div className="text-sm font-bold uppercase tracking-[0.2em] text-orange-300">Game complete</div>
                    <h2 className="mt-2 text-4xl font-black tracking-tight">{derivedTeams[0]?.name} wins the Flow Shift challenge</h2>
                    <p className="mt-2 max-w-3xl text-sm leading-7 text-stone-300">
                      Final rankings reflect savings captured across all five levers, adjusted for risk, service impact, and the quality of the chosen moves.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    <StatTileDark label="Winning net value" value={`$${Math.round(derivedTeams[0]?.netSavings || 0)}M`} />
                    <StatTileDark label="Flow Index" value={`${derivedTeams[0]?.flowIndex || 100}`} />
                    <StatTileDark label="Rounds played" value="5" />
                  </div>
                </div>
              </div>
            </section>

            <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
              <div className={`${card} p-6`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Final leaderboard</div>
                <div className="mt-4 space-y-3">
                  {derivedTeams.map((team, idx) => (
                    <div key={team.id} className={`rounded-2xl border p-4 ${idx === 0 ? "border-orange-300 bg-orange-50" : "border-stone-200 bg-white"}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-lg font-black text-slate-900">#{idx + 1} · {team.name}</div>
                          <div className="mt-1 text-sm text-slate-500">Flow Index {team.flowIndex} · Risk penalties {team.risk}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Net value</div>
                          <div className="text-2xl font-black text-slate-900">${team.netSavings}M</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`${card} p-6`}>
                <div className="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Winning team decision review</div>
                <div className="mt-4 grid gap-4">
                  {(derivedTeams[0]?.decisions || []).map((decision, idx) => (
                    <div key={`${decision.roundId}-${decision.actionIds.join("-")}`} className="rounded-2xl border border-stone-200 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Round {idx + 1}</div>
                          <div className="mt-1 text-lg font-black text-slate-900">{decision.roundTitle}</div>
                          <div className="mt-1 text-sm text-slate-600">{decision.actionNames.join(" + ")}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Net</div>
                          <div className="text-xl font-black text-slate-900">${decision.netSavings}M</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button onClick={resetGame} className="rounded-2xl bg-orange-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-orange-700">
                    Restart game
                  </button>
                  <button onClick={() => setScreen("intro")} className="rounded-2xl border border-stone-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-stone-50">
                    Back to intro
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-4 py-3 ring-1 ring-stone-200">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</div>
      <div className="mt-1 text-xl font-black text-slate-900">{value}</div>
    </div>
  );
}

function StatTileDark({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-stone-300">{label}</div>
      <div className="mt-1 text-2xl font-black text-white">{value}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-3 py-3 text-center">
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</div>
      <div className="mt-1 text-lg font-black text-slate-900">{value}</div>
    </div>
  );
}

function ResultStat({ label, value, tone }: { label: string; value: string; tone: "orange" | "slate" | "emerald" | "amber" }) {
  const toneClass =
    tone === "orange"
      ? "bg-orange-50 text-orange-800"
      : tone === "emerald"
      ? "bg-emerald-50 text-emerald-800"
      : tone === "amber"
      ? "bg-amber-50 text-amber-800"
      : "bg-stone-100 text-slate-800";

  return (
    <div className={`rounded-2xl px-4 py-4 ${toneClass}`}>
      <div className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-black">{value}</div>
    </div>
  );
}

function FeatureCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
      <div className="text-base font-black text-slate-900">{title}</div>
      <div className="mt-2 text-sm leading-7 text-slate-600">{body}</div>
    </div>
  );
}
