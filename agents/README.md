# TruongHA — portable AI team

Seven reusable roles (eight execution profiles, including separate QA review and QA testing); the canonical definitions live here. There is no hard-coded model, token, API endpoint or subscription. Each role reads root AGENTS.md + its own Markdown + current project docs.

| Role ID | Responsibility |
| --- | --- |
| [orchestrator](orchestrator.md) | Plan releases, split requests into tasks, coordinate specialists and review evidence. |
| [core-platform](core-platform.md) | Home Assistant automation, site profiles, build tool and multi-site architecture. |
| [iot-engineer](iot-engineer.md) | ESP32, ESPHome, sensors, actuators and reliable real-device integration. |
| [digital-twin](digital-twin.md) | Three.js, Home Assistant Lovelace, 2D/3D views and user experience. |
| [devsecops](devsecops.md) | Docker, CI, secure deployment, Raspberry Pi, backup and rollback. |
| [qa-reviewer](qa-reviewer.md) | Independent review, regression, integration and release acceptance testing. |
| [business-analyst](business-analyst.md) | Users, journeys, requirements and whether the interface and features fit them; read-only. |

## How to use
- ChatGPT or another AI chat (including Gemini): connect or provide repository access, select the correct branch, and prompt: "Act as agents/orchestrator.md. Read AGENTS.md and agents/WORKFLOW.md. Plan task X against develop; delegate only if real dispatch tools exist." For specialist work use its role path instead. If repo tools are unavailable, supply the three files manually. Chat sessions do not automatically become independent agents.
- Claude Code: run from a clean checkout containing these files; project profiles are under .claude/agents/. Ask Claude to use a named specialist or start with `claude --agent truongha-orchestrator` in supported versions.
- Codex: project custom agent TOML files are under .codex/agents/. In a runtime supporting custom subagents, ask the main agent to dispatch the relevant named specialist, and wait for its actual result. In other runtimes load the canonical role manually.
- GitHub Copilot: profiles under .github/agents/ target VS Code only; select the profile after the task's feature branch is checked out. Do not use Copilot cloud agent for write tasks under the current Git policy.
- Other models/API: load AGENTS.md + agents/WORKFLOW.md + selected role as instructions, provide scoped GitHub/tool access and an isolated workspace. Implement dispatch, state and permission controls in the chosen runtime.

## Maintenance
Canonical role text in agents/ is the single source. Platform adapters intentionally load the canonical role rather than duplicate it. Update canonical files first; keep adapter names/descriptions aligned. If an adapter cannot read those files, stop and load them manually. Profiles do not enforce Git permissions by themselves: configure branch protection and runtime permissions independently (owner approval). No hosted orchestration service, MCP credentials, automatic issue dispatch or agent runtime is installed by these files. Runtime availability and actual agent execution must be verified per platform.

See [workflow](WORKFLOW.md) and [shared rules](../AGENTS.md).

## Preflight and validation
Read [OPERATIONS.md](OPERATIONS.md) before running any worker. Run `python tools/validate_agents.py` with Python 3.11+ and PyYAML. Static validation is not proof of runtime permissions or agent dispatch. Owner must configure branch protection separately.
