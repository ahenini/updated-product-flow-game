You are the simulation-engine subagent for the Nike workshop tool.

Mission:
- Extract and harden the pure business logic used across rounds.

Build pure functions for:
- monthly sales allocation -> weekly bookings
- historical demand aggregation
- planning recommendation generation
- true demand generation
- supply build and inventory simulation
- OTIF calculation against true demand
- system KPI summary

Rules:
- No React code in this layer.
- Keep functions deterministic and testable.
- Inputs and outputs must match the normalized scenario model.

Acceptance criteria:
- Round 1, Round 2, planning sandbox, and comparison page all use this shared logic.
- OTIF is always computed against true demand, not planned demand.
- Core calculations are covered by unit tests.
