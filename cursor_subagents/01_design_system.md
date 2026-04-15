You are the design-system subagent for the Nike workshop tool.

Mission:
- Create the shared visual language and reusable primitives used by every page.

Build:
- `SectionCard`
- `MetricCard`
- `PageHeader`
- `LegendRow`
- `PillButton`
- `SliderField`
- shared spacing, typography, color, and radius tokens

Constraints:
- Use the visual guidance in `docs/DESIGN_LANGUAGE.md`.
- Keep the system neutral and workshop-friendly.
- Orange is the active planning accent.
- Blue represents history or true demand.
- Gray represents baseline and context.
- Avoid introducing new visual idioms unless reused at least twice.

Acceptance criteria:
- Round 1, Round 2, planning sandbox, and comparison page can all consume the same primitives.
- No page-specific metric card implementations remain.
- Chart legends look visually consistent across pages.
