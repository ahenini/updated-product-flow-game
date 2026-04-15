# Common Design Language

## Visual rules

- Use rounded cards throughout: `rounded-2xl` for internal panels, `rounded-3xl` for major containers.
- Use a light neutral canvas background (`bg-slate-100`) and white cards.
- Use a restrained palette:
  - Slate / gray for baseline and context
  - Orange for active planning / Round 2 actions
  - Blue for historical or true demand signals
  - Emerald for inventory or positive status only when semantically useful
- Keep metric cards consistent across all pages.
- Keep chart legends explicit and positioned above charts.
- Use the same headline scale and spacing rhythm on every page.

## Shared components to standardize

- `SectionCard`
- `MetricCard`
- `PageHeader`
- `PillButton`
- `SliderField`
- `InfoCallout`
- `LegendRow`
- `EmptyStateCard`
- `SKUCard`

## Interaction rules

- Direct manipulation beats abstract sliders when possible.
- Show cause and effect immediately after user input.
- Prefer a single source of truth for draggable boards.
- Any editable curve should have:
  - a reset action
  - a suggested action
  - a normalization action when totals matter

## Accessibility rules

- Never rely on color alone to indicate improvement or degradation.
- Keep axis labels and legends readable at workshop distance.
- Ensure all controls have keyboard focus states and visible labels.
- Preserve enough contrast in text and chart annotation bubbles.
