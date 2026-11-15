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

# ESPHome (needs esphome/secrets.yaml, copied from secrets.yaml.example)
esphome config esphome/rentalroom-bed-led.yaml    # validate
esphome run esphome/rentalroom-bed-led.yaml       # compile + flash/OTA
```

The `setup` service runs `setup/onboard.py` once (stdlib-only Python) to create the admin user and skip onboarding; it is idempotent. `HA_USERNAME`/`HA_PASSWORD` env vars override defaults on first run.

There is no test suite. Verify changes with `check_config`, `tools/check_sim_boundary.py` and by exercising the demo dashboards. CI (`.github/workflows/validate.yml`) runs yamllint, `check_config`, `esphome config` and the boundary check. `tools/inventory.py` lists every stable identifier (helpers, scripts, automation ids, entity ids) — diff its output before/after a refactor. The HA image is pinned in `docker-compose.yml`; bump it deliberately.

## Architecture

**HA packages.** `configuration.yaml` loads every file under `homeassistant/packages/` recursively via `!include_dir_named`; the file name is the package key, so file names must be unique across subfolders. Layers: `core/` (notifications, home mode, scenario clock, theme), `apartment/` (real automations, device groups, energy), `rental_room/`, `simulation/` (virtual devices, one `sim_<area>.yaml` per area, plus `sim_climate_physics.yaml`), `demo/` (presenter scripts). Dashboards are YAML-mode Lovelace (`dashboards/truongha.yaml` = client view at `/truongha-home`, one file per view under `dashboards/truongha/`; `dashboards/demo_control.yaml` = presenter view at `/truongha-demo`), stock cards only. Runtime files (`.storage/`, db, logs…) are gitignored.

**Simulation pattern — the key invariant.** Each virtual device (e.g. `light.kitchen_light`) is a `template` entity whose state lives in a hidden helper `input_boolean.sim_<entity>` / `input_number.sim_*`. Automations and dashboards must reference only the device entity, never the `sim_*` helper, so real hardware can later replace it **with the same entity_id** without touching automations. The string `sim_` may only appear in `packages/simulation/`, `packages/demo/` and `dashboards/demo_control.yaml`; `tools/check_sim_boundary.py` and CI enforce this. `docs/device-contract.md` lists every contract entity_id; `docs/hardware-onboarding.md` describes swapping an area to real hardware. ACs use `generic_thermostat` driven by simulated temperature; power is estimated from devices that are on (`apartment/energy.yaml`, which still reads the simulated `switch.<area>_ac_compressor`), bill figures are illustrative. Template `image` entities need an absolute URL (HA fetches server-side), hence `http://127.0.0.1:8123` in `sim_front_door.yaml`.

**Rental room bridge.** `simulation/sim_rental_room.yaml` fakes the ESPHome node using exactly the entity ids the real node produces (`light.rental_room_bed_led_strip`, `binary_sensor.rental_room_bed_presence`, `sensor.rental_room_bed_illuminance` — derived from the node's `friendly_name`). `rental_room/auto_light.yaml` is the real automation and works against either. When real hardware arrives the simulation file is deleted; nothing else changes. Renaming the node's `friendly_name` changes these entity ids.

**Scenario clock.** Demo automations trigger on `input_datetime.scenario_time` (template triggers like `states('input_datetime.scenario_time')[:5] == '06:30'`) instead of real time, so the presenter can jump between scenes. For a real install these become `trigger: time`.

**Demo scripts vs. reactions.** `packages/demo/` scripts only simulate external events (time passing, door opening, smoke…). The apartment's response must come from real automations in `packages/apartment/`. `script.demo_reset` restores the starting state — keep it in sync when adding state. Notifications go through `script.truongha_notify`.

**ESPHome composition.** A node file declares `substitutions` (`device_name`, `friendly_name`, `area`, pins) and composes `packages:` from `esphome/common/` (`base.yaml` = WiFi/API/OTA/web server shared by all nodes; board file; feature modules like `led-strip`, `presence-ld2410`, `lux-bh1750`, `local-button`). New device = copy `esphome/templates/node-template.yaml` to `esphome/<area>-<function>.yaml`, change substitutions, pick modules. Module entity names are fixed (`LED Strip`, `Presence`, `Illuminance`), so they only match the rental-room contract today.

## Naming conventions

Area first, function second. **All technical identifiers in English** (entity ids, helpers, scripts, automation ids, files, ESPHome node names); **display names in Vietnamese**, formatted `Khu vực · Chức năng`.
- ESPHome node: `<area>-<function>` (e.g. `rentalroom-bed-led`); HA entity: `<area>_<function>` (e.g. `climate.living_room_ac`).
- Areas: `living_room`, `master_bedroom`, `kids_room`, `kitchen`, `bathroom`, `hallway`, `front_door`, `apartment`, `outdoor`, `rental_room`.
- Simulation helpers: `sim_<entity>`, named `"[Giả lập] ..."`.
- `input_select.home_mode` holds English keys (`home`, `away`, `night`); translate to Vietnamese only where displayed.
- Whole-home actions target `light.apartment_lights` / `cover.apartment_curtains` (`apartment/groups.yaml`) and an explicit AC list, never `entity_id: all`.
- Entities whose id derives from their name (ESPHome nodes, climate, media_player, alarm) get an English name and a Vietnamese `friendly_name` via `homeassistant: customize:` in the package.

Branding: product name is TruongHA, "based on Home Assistant" — never use the Home Assistant name/logo as the product brand.
