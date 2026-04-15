# Nike Workshop Tooling Package

This package bundles the current JSX starting points plus a build plan for turning them into a cohesive workshop tool.

## Quick start

1. **Prerequisites:** [Node.js](https://nodejs.org/) 20+ (LTS recommended). The dev backend uses `node --experimental-strip-types`.

2. **Install dependencies:** from the repo root, run:

   ```bash
   npm install
   ```

3. **Run the app in development:** 

   ```bash
   npm run dev
   ```

   This starts **both** the Vite dev server (React UI) and the Express + Socket.IO backend. Check the terminal for URLs—by default the UI is at **http://localhost:5173** and the API/socket server on **port 3000** (override with `PORT` in `.env` if needed).

4. **Build for production:**

   ```bash
   npm run build
   npm run preview
   ```

   `preview` serves the built client locally; deploy the `dist/` output as you would any static SPA.

5. **Typecheck:** `npm run typecheck` (frontend and `backend/` TypeScript).

6. **Scenario CSVs:** Workshop data is loaded from **`public/data/`** (requested as `/data/...` in the browser). `data_templates/` holds reference CSVs; use **`npm run data:pack`** / **`npm run data:unpack`** if you use the Excel workbook workflow (see `scripts/`).

**Optional:** Run only the backend with `npm run start:server`. For CORS, admin PIN, and ports, see `backend/.env` or a root `.env` (defaults allow `localhost:5173` / `5174`).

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
