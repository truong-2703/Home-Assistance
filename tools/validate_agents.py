"""Validate portable agent profiles (static checks, not runtime permissions)."""
from pathlib import Path
import sys
import tomllib

import yaml

ROOT = Path(__file__).resolve().parents[1]
ROLES = ("orchestrator", "core-platform", "iot-engineer", "digital-twin",
         "devsecops", "qa-reviewer", "business-analyst")
PROFILES = {role: role for role in ROLES} | {"qa-tester": "qa-reviewer"}
READ_ONLY = {"orchestrator", "qa-reviewer", "business-analyst"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def frontmatter(path):
    raw = path.read_text(encoding="utf-8")
    parts = raw.split("---", 2)
    require(len(parts) == 3 and not parts[0].strip(), f"{path}: frontmatter")
    metadata = yaml.safe_load(parts[1])
    require(isinstance(metadata, dict), f"{path}: metadata")
    return metadata, parts[2]


def validate(root=ROOT):
    for file in ("AGENTS.md", "agents/README.md", "agents/WORKFLOW.md",
                 "agents/OPERATIONS.md", *(f"agents/{r}.md" for r in ROLES)):
        require((root / file).is_file(), f"missing {file}")
    for directory, suffix in ((".claude/agents", ".md"),
                              (".github/agents", ".agent.md"),
                              (".codex/agents", ".toml")):
        expected = {f"truongha-{p}{suffix}" for p in PROFILES}
        found = {p.name for p in (root / directory).glob(f"truongha-*{suffix}")}
        require(found == expected, f"{directory}: expected {expected}, got {found}")
    for profile, role in PROFILES.items():
        name = f"truongha-{profile}"
        ro = profile in READ_ONLY
        c, cb = frontmatter(root / f".claude/agents/{name}.md")
        g, gb = frontmatter(root / f".github/agents/{name}.agent.md")
        with (root / f".codex/agents/{name}.toml").open("rb") as stream:
            o = tomllib.load(stream)
        for metadata in (c, g, o):
            require(metadata.get("name") == name, f"{name}: name")
            require(metadata.get("description") == c["description"], f"{name}: description drift")
            require(bool(metadata.get("description")), f"{name}: missing description")
        require(cb.strip() == gb.strip() == o["developer_instructions"].strip(),
                f"{name}: instruction drift")
        for token in ("AGENTS.md", "agents/WORKFLOW.md", "agents/OPERATIONS.md",
                      f"agents/{role}.md", "Never push directly to develop or main"):
            require(token in cb, f"{name}: missing {token}")
        require(o.get("sandbox_mode") == ("read-only" if ro else "workspace-write"),
                f"{name}: sandbox")
        require(g.get("target") == "vscode", f"{name}: cloud target not allowed")
        expected_g = (["read", "search", "agent"] if profile == "orchestrator"
                      else ["read", "search"] if ro else ["read", "search", "edit", "execute"])
        require(g.get("tools") == expected_g, f"{name}: Copilot tools")
        expected_c = ("Read, Grep, Glob, Agent(truongha-core-platform, "
                      "truongha-iot-engineer, truongha-digital-twin, truongha-devsecops, "
                      "truongha-qa-reviewer, truongha-qa-tester, truongha-business-analyst)"
                      if profile == "orchestrator"
                      else "Read, Grep, Glob" if ro else "Read, Grep, Glob, Edit, Write, Bash")
        require(c.get("tools") == expected_c, f"{name}: Claude tools")
        require(c.get("permissionMode") == ("plan" if ro else "default"),
                f"{name}: Claude permission mode")
        require("model" not in c and "model" not in g and "model" not in o,
                f"{name}: model must remain portable")
    print(f"OK: {len(ROLES)} roles, {len(PROFILES)} profiles, 3 adapters (static only)")


if __name__ == "__main__":
    try:
        validate()
    except (OSError, ValueError, KeyError, yaml.YAMLError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        sys.exit(1)
