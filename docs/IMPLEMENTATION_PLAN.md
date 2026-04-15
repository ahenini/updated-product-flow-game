# Detailed Implementation Plan

## Goal

Build a cohesive Nike workshop application with:

- Round 1: role-based sequential planning flow
- Round 2: integrated collaborative planning flow
- Planning sandbox: isolated draggable demand curve tool
- Final comparison page: Round 1 vs Round 2 reveal
- CSV-driven scenario initialization
- Common design language and reusable components

## Target stack

- React + TypeScript
- Tailwind CSS
- Recharts for conventional charts
- Inline SVG for high-control interactions such as draggable planning curves and annotated KPI bars
- Papa Parse or equivalent CSV parser
- Zod or a typed validator for scenario normalization
- Zustand or React context for shared scenario state

## Architecture principles

1. **Separate UI from simulation**
   - UI components should read from typed scenario state and call pure simulation functions.
2. **Single normalized scenario model**
   - All pages should consume the same scenario shape.
3. **Shared components first**
   - Do not fork metric cards, section cards, legends, or slider styles.
4. **CSV-first initialization**
   - The entire scenario should be reproducible from CSV bundle inputs.
5. **Pages can stand alone during development**
   - Each round page can remain independently runnable while the full app is being assembled.

## Phase plan

### Phase 0 - Foundation

- Set up React + TypeScript + Tailwind app shell.
- Define design tokens and shared layout primitives.
- Define normalized scenario types.
- Implement CSV loader with schema validation.

### Phase 1 - Simulation core

- Implement monthly-to-weekly booking expansion.
- Implement historical demand assembly.
- Implement planning smoothing / normalization helpers.
- Implement true-demand model.
- Implement supply build model and KPI calculations.
- Implement scoring helpers for role and system outcomes.

### Phase 2 - Round 1

- Build merch selection board.
- Build monthly sales allocation table.
- Build planning view.
- Build supply chain view.
- Build round reveal state.

### Phase 3 - Planning sandbox

- Build isolated draggable planning chart.
- Add preset actions.
- Add normalize-to-bookings action.
- Keep the planner exportable as a reusable shared component.

### Phase 4 - Round 2 integrated lab

- Reuse common merch, sales, planning, and supply modules.
- Allow iterative cross-functional editing.
- Keep planning chart shared with sandbox variant.
- Add common summary KPI band at top.

### Phase 5 - Comparison / reveal

- Build side-by-side round snapshots.
- Build custom KPI comparison chart with annotation bubbles.
- Build demand and inventory comparison charts.
- Add facilitator narrative panels and discussion prompts.

### Phase 6 - Facilitator tooling

- Add facilitator notes page.
- Add workshop reset / load scenario controls.
- Add export of decisions and outcomes.
- Add hidden reveal controls if needed.

### Phase 7 - Hardening

- Accessibility pass.
- Keyboard pass for core interactions.
- CSV validation errors and fallback handling.
- Visual QA and responsive QA.

## Shared component extraction plan

Extract these before wiring the final app:

- `SectionCard`
- `MetricCard`
- `LegendRow`
- `PillButton`
- `SliderField`
- `SKUCard`
- `DemandComparisonChart`
- `PlanningInteractiveChart`
- `SupplyResponseChart`

## State model recommendation

Use a shared store with slices:

- `scenarioSlice`
- `merchSlice`
- `salesSlice`
- `planningSlice`
- `supplySlice`
- `comparisonSlice`
- `facilitatorSlice`

## Definition of done for MVP

- Can load a CSV scenario bundle.
- Can run Round 1 end to end.
- Can run Round 2 end to end.
- Planning chart is reusable in standalone and embedded contexts.
- Comparison page reads live or seeded scenario outputs.
- All core pages share the same design language.
