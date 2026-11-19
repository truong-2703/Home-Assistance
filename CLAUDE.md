# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A DIY smart-home project, all YAML config (no app code to build):
- **`esphome/`** — firmware for real ESP32 nodes (currently one: `rentalroom-bed-led`).
- **`homeassistant/`** — the *only* Home Assistant config dir; mounted as `/config` by `docker-compose.yml`.
- **TruongHA demo** — a simulated 2-bedroom apartment that runs entirely on virtual devices, used for client demos (`docs/demo-script.md`).

Docs, comments and user-facing names are in Vietnamese. `docs/system-proposal.md` holds the architecture and roadmap.

## Commands

```bash
docker compose up -d                      # start HA at http://localhost:8123 (login truongha / truongha123)
docker compose restart homeassistant      # reload after editing YAML
docker compose logs -f homeassistant
docker compose exec homeassistant python -m homeassistant --script check_config -c /config   # validate HA config
python tools/check_sim_boundary.py        # sim_ may only appear in packages/simulation, packages/demo
python tools/generate.py                  # regenerate generated/ files after editing registry/apartment.yaml (needs PyYAML)
python tools/generate.py --check          # fail if generated files drift from the registry
python tools/test_scenes.py               # run every demo scene against the running HA and check states + notifications

# ESPHome (needs esphome/secrets.yaml, copied from secrets.yaml.example)
esphome config esphome/rentalroom-bed-led.yaml    # validate
esphome run esphome/rentalroom-bed-led.yaml       # compile + flash/OTA
```

The `setup` service runs `setup/onboard.py` once (stdlib-only Python) to create the admin user and skip onboarding; it is idempotent. `HA_USERNAME`/`HA_PASSWORD` env vars override defaults on first run.

`tools/test_scenes.py` (stdlib only, logs in with the setup account or `HA_TOKEN`) is the behaviour test: it plays the whole demo, out-of-order presses included, and fails on any wrong state or any missing/extra notification. When an automation or demo script changes, update its `SCENES` table. Otherwise verify with `check_config`, `tools/check_sim_boundary.py`, `tools/generate.py --check` and the dashboards. CI (`.github/workflows/validate.yml`) runs yamllint, `check_config`, `esphome config`, the boundary check, the generator check and the scene test on a fresh HA from `docker-compose.yml`. `tools/inventory.py` lists every stable identifier (helpers, scripts, automation ids, entity ids) — diff its output before/after a refactor. The HA image is pinned in `docker-compose.yml`; bump it deliberately.

## Architecture

**Device registry — single source of truth.** `registry/apartment.yaml` declares every apartment device once (id = contract entity_id, Vietnamese name, icon, watts, 3D position, `simulated`). `tools/generate.py` writes `packages/simulation/generated/sim_<area>.yaml` (helpers + template entities), `packages/apartment/generated/groups.yaml` and `energy_power.yaml`, `packages/demo/generated/demo_reset_devices.yaml`, the 3D panel package `packages/core/generated/digital_twin_panel.yaml` (`panel_custom` with the registry as `config` and `?v=` = hash of the twin JS files), the Rooms view `dashboards/truongha/generated/rooms.yaml` (one section per area with an `icon`; areas marked `rooms_view: false` are skipped), the Overview floor plan card `dashboards/truongha/generated/floorplan.yaml` with its SVGs in `www/floorplan/generated/` (floors from area `twin.rects`, one icon per device with a `twin` position, one plan-sized glow SVG per light; URLs carry a content hash so browsers never show a stale plan) and the table in `docs/device-contract.md`. Never hand-edit `generated/`; edit the registry (or the generator) and re-run. Generated files are committed. `simulated: false` drops a device's virtual implementation but keeps it in groups, power, twin and docs. Existing `unique_id`s must not change (the registry has `unique_id` overrides for climate/media_player). The other dashboard views are hand-written. The rental room is not in the registry.

**HA packages.** `configuration.yaml` loads every file under `homeassistant/packages/` recursively via `!include_dir_named`; the file name is the package key, so file names must be unique across subfolders. Layers: `core/` (notifications, home mode, scenario clock, theme), `apartment/` (real automations, energy), `rental_room/`, `simulation/` (hand-written simulation only: `sim_rental_room.yaml`, `sim_front_door_extras.yaml`, `sim_climate_physics.yaml`), `demo/` (presenter scripts), plus the `generated/` subfolders described above. Dashboards are YAML-mode Lovelace (`dashboards/truongha.yaml` = client view at `/truongha-home`, one file per view under `dashboards/truongha/`, the Rooms view generated; `dashboards/demo_control.yaml` = presenter view at `/truongha-demo`), stock cards only. HA caches a YAML dashboard until its main file changes, so after editing only an included view file (or regenerating one) restart HA or force-reload the dashboard. Runtime files (`.storage/`, db, logs…) are gitignored.

**Simulation pattern — the key invariant.** Each virtual device (e.g. `light.kitchen_light`) is a `template` entity whose state lives in a hidden helper `input_boolean.sim_<entity>` / `input_number.sim_*`. Automations and dashboards must reference only the device entity, never the `sim_*` helper, so real hardware can later replace it **with the same entity_id** without touching automations. The string `sim_` may only appear in `packages/simulation/`, `packages/demo/` and `dashboards/demo_control.yaml`; `tools/check_sim_boundary.py` and CI enforce this. `docs/device-contract.md` lists every contract entity_id; `docs/hardware-onboarding.md` describes adding a device and swapping one to real hardware. ACs use `generic_thermostat` driven by simulated temperature; power is estimated from devices that are on and from each climate entity's `hvac_action` (generated `energy_power.yaml`), bill figures are illustrative. Template `image` entities need an absolute URL (HA fetches server-side), hence `http://127.0.0.1:8123` in `sim_front_door_extras.yaml`.

**3D twin.** `www/digital-twin/truongha-digital-twin.js` is a `panel_custom` element; areas (floor rects) and every registry device (optional 3D position) arrive as `panel.config` (from `packages/core/generated/digital_twin_panel.yaml`). It dynamically imports `twin-style.js`, `twin-text.js`, `twin-scene.js` (which imports `twin-build.js`, `twin-devices.js`) with its own `?v=` query; that version is a hash of the JS files, so after editing any of them run `tools/generate.py` (CI's `--check` fails otherwise) and restart HA. Walls, openings and furniture of the illustrative floor plan are hand-written in `twin-plan.js`, not in the registry. Scene sky/sun follow `sensor.home_clock`. Because the element is defined after those imports resolve, its constructor re-applies `hass`/`panel`/`narrow` that HA set before the upgrade — keep that block.

**Rental room bridge.** `simulation/sim_rental_room.yaml` fakes the ESPHome node using exactly the entity ids the real node produces (`light.rental_room_bed_led_strip`, `binary_sensor.rental_room_bed_presence`, `sensor.rental_room_bed_illuminance` — derived from the node's `friendly_name`). `rental_room/auto_light.yaml` is the real automation and works against either. When real hardware arrives the simulation file is deleted; nothing else changes. Renaming the node's `friendly_name` changes these entity ids.

**Home clock.** Everything outside `demo/` reads the time from `sensor.home_clock` ("HH:MM", `core/scenario_clock.yaml`), never from `input_datetime.scenario_time` or `now()` directly; time-of-day automations use template triggers like `states('sensor.home_clock') == '06:30'`. With `input_boolean.scenario_clock_enabled` on (turned on by `script.demo_set_time`) the clock follows the presenter's scenario time; off (the default on a fresh install) it follows real time, so a real install needs no automation edits. The owner's name in notifications and the dashboard comes from `input_text.owner_name` (`core/home_mode.yaml`).

**Demo scripts vs. reactions.** `packages/demo/` scripts only simulate external events (time passing, door opening, smoke…). The apartment's response must come from real automations in `packages/apartment/`. `script.demo_reset` restores the starting state: registry devices are reset by the generated `script.demo_reset_devices`; any other state (modes, climate, alarm, extra helpers) must be added to `demo/demo_reset.yaml` by hand. Notifications go through `script.truongha_notify`.

**ESPHome composition.** A node file declares `substitutions` (`device_name`, `friendly_name`, `area`, pins) and composes `packages:` from `esphome/common/` (`base.yaml` = WiFi/API/OTA/web server shared by all nodes; board file; feature modules like `led-strip`, `presence-ld2410`, `lux-bh1750`, `local-button`). New device = copy `esphome/templates/node-template.yaml` to `esphome/<area>-<function>.yaml`, change substitutions, pick modules. Each module's entity name is a substitution with a default (`led_name: LED Strip`, `presence_name: Presence`, `illuminance_name: Illuminance`); a node overrides it so `friendly_name` + entity name yields the contract entity_id (e.g. `Kitchen` + `Light` → `light.kitchen_light`).

## Naming conventions

Area first, function second. **All technical identifiers in English** (entity ids, helpers, scripts, automation ids, files, ESPHome node names); **display names in Vietnamese**, formatted `Khu vực · Chức năng`.
- ESPHome node: `<area>-<function>` (e.g. `rentalroom-bed-led`); HA entity: `<area>_<function>` (e.g. `climate.living_room_ac`).
- Areas: `living_room`, `master_bedroom`, `kids_room`, `kitchen`, `bathroom`, `hallway`, `front_door`, `apartment`, `outdoor`, `rental_room`.
- Simulation helpers: `sim_<entity>`, named `"[Giả lập] ..."`.
- `input_select.home_mode` holds English keys (`home`, `away`, `night`); translate to Vietnamese only where displayed.
- Whole-home actions target `light.apartment_lights` / `cover.apartment_curtains` / `group.apartment_acs` (generated `groups.yaml`), never `entity_id: all`.
- Entities whose id derives from their name (ESPHome nodes, climate, media_player, alarm) get an English name and a Vietnamese `friendly_name` via `homeassistant: customize:` in the package.

Branding: product name is TruongHA, "based on Home Assistant" — never use the Home Assistant name/logo as the product brand.
