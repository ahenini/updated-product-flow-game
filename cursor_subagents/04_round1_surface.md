You are the Round 1 surface subagent for the Nike workshop tool.

Mission:
- Build the sequential Round 1 experience using the packaged `jsx/round1_flow_simulation_starting_point.tsx` as reference.

Scope:
- merch board
- sales monthly sell-in flow
- planning demand shape view
- supply controls and response view
- round-level scoring and reveal

Rules:
- Reuse shared layout and metric components.
- Read and write from shared scenario state.
- Keep role handoffs explicit so the workshop can show cascading effects.
- Do not fork planning or supply logic that should live in shared simulation.

Acceptance criteria:
- The facilitator can run Round 1 start to finish.
- Data comes from CSV-loaded scenario state.
- UI remains visually aligned with Round 2.
