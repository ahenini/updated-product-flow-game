# Data Loading and CSV Schemas

The tool should support loading a scenario bundle from a folder or zip of CSV files.

## Loading model

1. User loads a CSV bundle at app start.
2. `csvLoader.ts` parses all known files.
3. `scenarioNormalizer.ts` converts CSV rows into typed scenario objects.
4. The app hydrates default UI state from the normalized scenario.
5. If optional files are missing, the app falls back to safe defaults.

## Required CSV files

### 1. `scenario_config.csv`

| column | type | notes |
|---|---|---|
| scenario_id | string | Unique scenario identifier |
| season_weeks | number | Usually 13 |
| month1_weeks | number | Usually 4 |
| month2_weeks | number | Usually 4 |
| month3_weeks | number | Usually 5 |
| peak_capacity | number | Default supply capacity |
| starting_build_week | number | Default prebuild horizon |
| currency | string | Example: USD |

### 2. `skus.csv`

| column | type | notes |
|---|---|---|
| sku_id | string | Primary key |
| name | string | Display name |
| segment | string | Running, Lifestyle, etc. |
| trend | number | 0-100 |
| demand | number | 0-100 |
| wholesale_price | number | Currency units |
| hero_color | string | Display label |
| emoji | string | Optional fallback if image missing |
| image_url | string | Optional image asset |
| default_launch_week | number | Week or 0 for NA |
| preselected_round1 | boolean | Initial preselection |
| preselected_round2 | boolean | Initial preselection |
| hidden_partner_preference | number | 0-1 hidden weighting |

### 3. `market_pulse.csv`

| column | type |
|---|---|
| order | number |
| message | string |

### 4. `trend_pills.csv`

| column | type |
|---|---|
| label | string |
| tone | string |

### 5. `partner_comments.csv`

| column | type |
|---|---|
| order | number |
| comment | string |

### 6. `sales_defaults.csv`

| column | type | notes |
|---|---|---|
| sku_id | string | FK to `skus.csv` |
| volume | number | Default total sell-in volume |
| month1_pct | number | 0-100 |
| month2_pct | number | 0-100 |
| month3_pct | number | 0-100 |

### 7. `historical_demand.csv`

| column | type | notes |
|---|---|---|
| sku_id | string | FK to `skus.csv` |
| week | number | 1..13 |
| units | number | Historical actual demand |

## Optional CSV files

### 8. `planning_seed.csv`

Use this to prefill the planning curve.

| column | type |
|---|---|
| week | number |
| planned_units | number |

### 9. `comparison_snapshot.csv`

Use this to prefill the reveal page if comparison values should not be computed live.

| column | type |
|---|---|
| round_id | string |
| system_score | number |
| otif | number |
| peak_inventory | number |
| capacity_utilization | number |
| booking_dollars | number |
| stockout_weeks | number |
| prebuild_weeks | number |

### 10. `comparison_curves.csv`

| column | type |
|---|---|
| round_id | string |
| week | number |
| booking_units | number |
| planned_units | number |
| true_demand_units | number |
| inventory_units | number |

## Validation rules

- Reject duplicate `sku_id` values.
- Reject non-numeric week values.
- Normalize monthly percentages if they do not sum to 100.
- Allow optional image URLs.
- Surface row-level validation errors in a friendly loader modal.
