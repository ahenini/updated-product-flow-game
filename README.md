# Nike Workshop Tooling Package

This package bundles the current JSX starting points plus a build plan for turning them into a cohesive workshop tool.

## Included code entry points

- `jsx/round1_flow_simulation_starting_point.tsx`
  - Earlier role-based flow with merch, sales, planning, supply, and reveal logic.
- `jsx/round2_integrated_lab.tsx`
  - Cleaned standalone Round 2 integrated planning page.
- `jsx/planning_sandbox.tsx`
  - Isolated draggable planning editor for week-by-week demand shaping.
- `jsx/round_comparison_view.tsx`
  - Reveal page comparing Round 1 and Round 2 outcomes.
- `archive/early_value_shift_game_prototype.jsx`
  - Earlier pre-refactor concept for reference.

## Included implementation docs

- `docs/IMPLEMENTATION_PLAN.md`
- `docs/DESIGN_LANGUAGE.md`
- `docs/DATA_LOAD_AND_CSV_SCHEMAS.md`
- `docs/REPO_STRUCTURE.md`

## Included Cursor subagent prompts

See `cursor_subagents/` for direct prompts that can be handed to Cursor agents or subagents.

## Included sample data templates

See `data_templates/` for CSV starter files that can be loaded when the game starts.

## Notes

- The JSX files are intentionally packaged as independent starting points, not a final wired application.
- The implementation plan assumes a greenfield project with React, TypeScript, Tailwind, Recharts, and CSV-based data loading.
- The Round 2 file in this package is a cleaned implementation derived from the latest mockup state and the later planning sandbox refinements.
