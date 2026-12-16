# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A DIY smart-home product (TruongHA) deployed to many customer homes from one repo, all YAML config plus a Python build step:
- **`core/`** — the shared Home Assistant config (packages, dashboards, themes, www). Never run HA on it directly.
- **`sites/<site>/site.yaml`** — one profile per home: name, owner, features, areas, devices (`sites/README.md` documents every field). `sites/demo/` is the client-demo apartment (`demo: true`), `sites/example/` the template for a new customer. A profile may also live outside the repo (`--site <path>`).
- **`tools/build.py --site <site>`** — assembles `build/<site>/` = the HA `/config` dir for that home (core + generated files). `docker-compose.yml` mounts `build/${TRUONGHA_SITE:-demo}`; runtime data (`.storage/`, db, logs) lives there too and is never touched by the build.
- **`esphome/`** — firmware for real ESP32 nodes (currently one: `rentalroom-bed-led`).
- **TruongHA demo** — the demo site, a simulated 2-bedroom apartment on virtual devices, used when meeting clients (`docs/demo-script.md`). Real homes get no demo parts.

`docs/design/2026-11-19-multi-site.md` is the multi-site plan (phases 1–3 done: sites + build, blueprints/features, imported `.glb` models; next: Pi deploy).

Docs, comments and user-facing names are in Vietnamese. `docs/system-proposal.md` holds the architecture and roadmap.

## Commands

```bash
python tools/build.py --site demo         # build sites/demo -> build/demo (needs PyYAML); rerun after editing core/ or a site
docker compose up -d                      # start HA on build/demo at http://localhost:8123 (login truongha / truongha123)
TRUONGHA_SITE=example docker compose up -d   # run another built site
docker compose restart homeassistant      # reload after rebuilding
docker compose logs -f homeassistant
docker compose exec homeassistant python -m homeassistant --script check_config -c /config   # validate HA config
python tools/check_sim_boundary.py        # sim_ may only appear in core/packages/simulation, core/packages/demo
python tools/test_scenes.py               # run every demo scene against the running HA and check states + notifications

# ESPHome (needs esphome/secrets.yaml, copied from secrets.yaml.example)
esphome config esphome/rentalroom-bed-led.yaml    # validate
esphome run esphome/rentalroom-bed-led.yaml       # compile + flash/OTA
```

The `setup` service runs `setup/onboard.py` once (stdlib-only Python) to create the admin user and skip onboarding; it is idempotent. `HA_USERNAME`/`HA_PASSWORD` env vars override defaults on first run.

`tools/test_scenes.py` (stdlib only, logs in with the setup account or `HA_TOKEN`) is the behaviour test: it plays the whole demo, out-of-order presses included, and fails on any wrong state or any missing/extra notification. When an automation or demo script changes, update its `SCENES` table. Otherwise verify with `check_config` on the build dir, `tools/check_sim_boundary.py` and the dashboards. CI (`.github/workflows/validate.yml`) runs yamllint, the boundary check, `esphome config`, builds every `sites/*` and runs `check_config` on each (failing if a non-demo build contains `sim_` or `script.demo_`), and the scene test on a fresh HA running `build/demo`. `tools/inventory.py` lists every stable identifier (helpers, scripts, automation ids, entity ids) — diff its output before/after a refactor. The HA image is pinned in `docker-compose.yml`; bump it deliberately.

## Architecture

**Site profile — single source of truth per home.** `sites/<site>/site.yaml` declares the home (`site.name`, `site.owner`, `site.demo`), its `features` (see below), areas and every device once (id = contract entity_id, Vietnamese name, icon, watts, 3D position). `tools/build.py` copies `core/` (dropping `packages/demo/`, `packages/simulation/` and `dashboards/demo_control.yaml` unless `demo: true`, and the rental-room files unless that feature is on; the `# >>> demo` block of `configuration.yaml` is cut likewise), writes `homeassistant.yaml` (the `homeassistant:` section: name, location, packages), `packages/core/generated/site_info.yaml` (`input_text.owner_name`), `packages/core/generated/device_names.yaml` (Vietnamese names for real devices), `dashboards/truongha.yaml` (view list), `DEVICES.md`, and `packages/simulation/generated/sim_<area>.yaml` (helpers + template entities), `packages/apartment/generated/groups.yaml` and `energy_power.yaml`, `packages/demo/generated/demo_reset_devices.yaml`, the 3D panel package `packages/core/generated/digital_twin_panel.yaml` (`panel_custom` with the registry as `config` and `?v=` = hash of the twin JS files), the Rooms view `dashboards/truongha/generated/rooms.yaml` (one section per area with an `icon`; areas marked `rooms_view: false` are skipped), the Overview floor plan card `dashboards/truongha/generated/floorplan.yaml` with its SVGs in `www/floorplan/generated/` (floors from area `twin.rects`, one icon per device with a `twin` position, one plan-sized glow SVG per light; URLs carry a content hash so browsers never show a stale plan) — all paths relative to the build dir; simulation and `demo_reset_devices` only for demo sites. Build output is not committed; the build tracks what it wrote in `.truongha-build.json` and removes only its own stale files. In a demo site devices default to simulated and `simulated: false` drops one's virtual implementation; in a real site a simulated device is a build error. Existing `unique_id`s must not change (profiles have `unique_id` overrides for climate/media_player). The other dashboard views are hand-written. The rental room is a feature, not devices in the profile.

**Features and blueprints.** Every apartment behaviour (security/break-in, smoke, gas, hazard cleared, water heater schedule, morning, leave home, precool, arrive home, night path; scripts `mode_movie`, `mode_sleep`) is a blueprint in `core/blueprints/{automation,script}/truongha/`. `tools/build.py` validates `features:` against `FEATURES` (field kinds; every entity must be in `devices:`; `FEATURE_NEEDS` dependencies) and writes `packages/apartment/generated/features.yaml`: `use_blueprint` automations/scripts with the home's own entities, plus small generated helpers (`script.lock_front_door_remotely`, `script.turn_off_left_on_devices`, the phone-notification action automation, `binary_sensor.left_on_devices`, `binary_sensor.front_door_unlocked`). "Whole home" inputs (all lights/ACs/covers) come from `devices:`. Blueprint entity inputs are lists (empty = skip that step) so a home without, say, curtains needs no special case. Automation ids/aliases are stable (`demo_reset` and tests turn some off by entity id). Core YAML may wrap lines in `# >>> demo` / `# >>> feature:<name>` … `# <<< …`; the build keeps a block only for demo sites / homes with that feature and drops YAML files left with only comments. The Security view is generated per features; the illustrative electricity bill exists only in the demo. Adding a feature = blueprint + `FEATURES` entry + stub in `features_file()` + `sites/README.md` row (+ a `test_scenes.py` scene if the demo uses it).

**HA packages.** `configuration.yaml` loads every file under `packages/` of the build dir recursively via `!include_dir_named`; the file name is the package key, so file names must be unique across subfolders. Layers: `core/` (notifications, home mode, scenario clock, theme), `apartment/` (home modes, security helpers, energy; feature automations are generated), `rental_room/`, `simulation/` (hand-written simulation only: `sim_rental_room.yaml`, `sim_front_door_extras.yaml`, `sim_climate_physics.yaml`), `demo/` (presenter scripts), plus the `generated/` subfolders described above. Dashboards are YAML-mode Lovelace (`dashboards/truongha.yaml` = client view at `/truongha-home`, one file per view under `dashboards/truongha/`, the Rooms view generated; `dashboards/demo_control.yaml` = presenter view at `/truongha-demo`), stock cards only. HA caches a YAML dashboard until its main file changes, so after rebuilding restart HA or force-reload the dashboard. `build/` (config + runtime) is gitignored.

**Simulation pattern — the key invariant.** Each virtual device (e.g. `light.kitchen_light`) is a `template` entity whose state lives in a hidden helper `input_boolean.sim_<entity>` / `input_number.sim_*`. Automations and dashboards must reference only the device entity, never the `sim_*` helper, so real hardware can later replace it **with the same entity_id** without touching automations. The string `sim_` may only appear in `core/packages/simulation/`, `core/packages/demo/` and `core/dashboards/demo_control.yaml`; `tools/check_sim_boundary.py` and CI enforce this. `docs/device-contract.md` explains contract entity_ids and `build/<site>/DEVICES.md` lists a home's; `docs/hardware-onboarding.md` describes adding a device and swapping one to real hardware. ACs use `generic_thermostat` driven by simulated temperature; power is estimated from devices that are on and from each climate entity's `hvac_action` (generated `energy_power.yaml`), bill figures are illustrative. Template `image` entities need an absolute URL (HA fetches server-side), hence `http://127.0.0.1:8123` in `sim_front_door_extras.yaml`.

**3D twin.** `www/digital-twin/truongha-digital-twin.js` is a `panel_custom` element; areas (floor rects) and every registry device (optional 3D position) arrive as `panel.config` (from `packages/core/generated/digital_twin_panel.yaml`). It dynamically imports `twin-style.js`, `twin-text.js`, `twin-scene.js` (which imports `twin-build.js`, `twin-devices.js`) with its own `?v=` query; that version is a hash of the JS files, so after editing any of them rebuild and restart HA. The panel config also carries `title` and either `plan: demo` (demo site: walls, openings and furniture hand-written in `twin-plan.js`), or `model: {url, position, rotation, scale}` (a site's `model:` `.glb`, copied by the build to `www/digital-twin/models/<hash>.glb` and loaded with the vendored `GLTFLoader`; area floors become invisible pick planes), or neither (floors only). Camera home view is computed from the area rects (or the model bounds). Admins on non-demo sites get a **Lấy tọa độ** pick mode that raycasts the model and prints a `twin: {wall?, x, z}` snippet (wall from the hit normal). `sites/**/*.glb` is Git LFS (`.gitattributes`); `sites/example/make_model.py` generates the sample model. Scene sky/sun follow `sensor.home_clock`. Because the element is defined after those imports resolve, its constructor re-applies `hass`/`panel`/`narrow` that HA set before the upgrade — keep that block.

**Rental room bridge.** `simulation/sim_rental_room.yaml` fakes the ESPHome node using exactly the entity ids the real node produces (`light.rental_room_bed_led_strip`, `binary_sensor.rental_room_bed_presence`, `sensor.rental_room_bed_illuminance` — derived from the node's `friendly_name`). `rental_room/auto_light.yaml` is the real automation and works against either. When real hardware arrives the simulation file is deleted; nothing else changes. Renaming the node's `friendly_name` changes these entity ids.

**Home clock.** Everything outside `demo/` reads the time from `sensor.home_clock` ("HH:MM", `core/scenario_clock.yaml`), never from `input_datetime.scenario_time` or `now()` directly; time-of-day automations use template triggers like `states('sensor.home_clock') == '06:30'`. With `input_boolean.scenario_clock_enabled` on (turned on by `script.demo_set_time`) the clock follows the presenter's scenario time; off (the default on a fresh install) it follows real time, so a real install needs no automation edits. The owner's name in notifications and the dashboard comes from `input_text.owner_name` (generated from `site.owner`).

**Demo scripts vs. reactions.** `packages/demo/` scripts only simulate external events (time passing, door opening, smoke…). The apartment's response must come from the real feature automations (blueprints), configured in `sites/demo/site.yaml`. `script.demo_reset` restores the starting state: profile devices are reset by the generated `script.demo_reset_devices`; any other state (modes, climate, alarm, extra helpers) must be added to `demo/demo_reset.yaml` by hand. Notifications go through `script.truongha_notify`.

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

## Shared AI team and Git policy

Before any task, read `AGENTS.md` and `agents/WORKFLOW.md`; use the appropriate canonical role in `agents/`. Project subagent profiles live in `.claude/agents/`. The owner's mandatory rule is to branch from current remote `develop`, work on a `feature/` branch in this checkout (no separate worktree unless the owner asks) and hand it over committed; the owner merges it into `develop` with `git merge --no-ff`. Agents never merge into or push `develop` or `main`.

**Commits.** One line with a conventional prefix (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`…), no body and no trailers (no `Co-Authored-By`). Push only the feature branch, by name (`git push -u origin feature/<name>`), and only with the owner's approval. PR links must set base `develop`, because GitHub's default branch is `main`.

**Claude as CTO, Codex as worker.** These rules are for the main Claude Code session; a dispatched worker does its own task and never dispatches others. Claude acts as `agents/orchestrator.md`: show the owner the task scope before code is written, dispatch Codex CLI or Claude subagents, and have one provider review what the other wrote. Check every finding against the real files before acting on it, and tell the owner what was not run or not reviewed again. While an agent is writing, ask the owner not to edit files or switch branches.

Always set the Codex model explicitly and name it in the report. If a model is unavailable, propose a replacement; never switch silently. Keep models out of the agent profiles (`tools/validate_agents.py` enforces this).

| Step | Who | Reasoning effort |
| --- | --- | --- |
| Survey the code and report | Codex `gpt-6.2-sol` | `high` |
| Analyse users, journeys and UI fit before agreeing user-facing scope (`agents/business-analyst.md`) | Claude subagent, read-only | |
| Agree the scope with the owner | Claude | |
| Write code, tests and docs, run the checks | Codex `gpt-6.2-sol` | `high` |
| First review, debugging and fixes, in a new session | Codex `gpt-6.3-astra` | `medium` |
| Final review of the whole diff, rerun the key checks, commit, hand over | Claude | |
| Review docs or anything Claude wrote | Codex `gpt-6.3-astra` | `high` |

Adapt this to the task. For safety features (locks, alarm, smoke, gas, mains), architecture changes or hard problems, use `gpt-6.3-astra` at `high` for both writing and first review, in separate sessions. If `gpt-6.2-sol` has not met the acceptance criteria after one round of fixes, move the task to `gpt-6.3-astra` at `high`; if that fails too, stop and ask the owner. Skip the first review for trivial changes. A reviewer that also fixes code is no longer independent, so the final review is never skipped, even for trivial changes: Claude acts as `agents/qa-reviewer.md`, read-only, on the diff after the last fix. If Claude changed the code itself, a Codex session reviews that change instead. Claude is the authorized publisher for commits on the feature branch; pushing still needs the owner's approval. Checks that need Docker may not run inside the Codex sandbox; then Claude runs them.

Read-only Codex review from Git Bash on Windows (`-C` takes a Windows path; the prompt holds the task contract). The example fits docs, Claude-written changes, and safety or hard tasks; otherwise set model and effort from the table:

```bash
codex exec --ignore-user-config --ephemeral --sandbox read-only \
  -m gpt-6.3-astra -c 'model_reasoning_effort="high"' \
  -c 'windows.sandbox="unelevated"' -c 'approval_policy="never"' \
  -C "$(pwd -W)" -o "$TEMP/codex-report.md" - < "$TEMP/codex-prompt.md"
```

`--ignore-user-config` keeps personal MCP servers and plugins out of the run, but also drops the configured model, hence the explicit `-m`. Without `windows.sandbox` every command is blocked. Keep prompts and reports outside the repo. The run uses the owner's OS account, so only the sandbox stands between Codex and the owner's Git credentials (see the exception in `agents/OPERATIONS.md`): use it only on this repo's own content, and afterwards confirm that the diff, branch and commits are unchanged. Never use `--dangerously-bypass-approvals-and-sandbox`. What Codex reads is sent to OpenAI, so keep secrets and customer data out of its scope.
