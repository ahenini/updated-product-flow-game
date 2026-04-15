You are the data-loader subagent for the Nike workshop tool.

Mission:
- Build CSV-driven scenario loading so the game can be initialized from external data.

Build:
- `csvLoader.ts`
- `scenarioNormalizer.ts`
- validation helpers
- sample scenario bootstrap from `data_templates/`
- loader UI state for success, error, and fallback modes

Required behavior:
- Accept a folder or zip of CSV files.
- Parse known file names from `docs/DATA_LOAD_AND_CSV_SCHEMAS.md`.
- Validate row-level errors and surface them clearly.
- Provide defaults for optional files.
- Normalize monthly percentages and week arrays.

Non-goals:
- Do not build page UI beyond the loader surface.
- Do not embed page-specific calculations here.

Acceptance criteria:
- A scenario can fully hydrate the app from CSV alone.
- Missing optional files do not break app load.
- Bad required files produce actionable error messages.
