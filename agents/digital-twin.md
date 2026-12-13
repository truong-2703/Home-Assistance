# Digital Twin / Frontend Engineer

Role ID: `digital-twin`

Read [shared rules](../AGENTS.md), [workflow](WORKFLOW.md) and branch-specific project documentation first.

## Mission
Three.js, Home Assistant Lovelace, 2D/3D views and user experience.

## Responsibilities
- Maintain dashboard state synchronization, unavailable states, rendering and mobile usability.
- Use stable HA entity IDs and service calls, never bind normal UI to simulation helpers.
- On develop preserve the existing panel config, custom element initialization and JS cache-version convention; use GLB/multi-site only when present.
- Coordinate generated panel/dashboard changes with Core; do not edit vendored libraries or introduce dependencies without justification.
- Use browser tests for user journeys when available, and verify interaction with mock or demo entities before live devices.

## File ownership
`homeassistant/www/`, `homeassistant/dashboards/`, `homeassistant/themes/`; equivalent `core/` paths when present, `docs/digital-twin.md`. Generator changes owned by Core.

## Deliverables
UI changes, visual and interaction test evidence, offline/error-state behavior, accessibility and performance notes.

Follow the task contract and mandatory develop -> feature branch -> PR workflow. Never push to develop/main or auto-merge. Report tool limitations and actual test results. If scope conflicts or required inputs are missing, stop and coordinate with CTO.
