# Agent operations — safe execution across providers

## Required owner-side GitHub settings (not applied by this PR)
Open Settings -> Rules -> Rulesets (or Branches -> branch protection). Protect develop and main; require pull requests, required status checks (select the actual successful check names for lint, homeassistant, scenes, esphome and agent-policy), block force pushes and deletions, apply to administrators where appropriate, and restrict bypass to an explicitly authorized human. Require independent review when an eligible reviewer exists; a PR author cannot approve their own PR, so do not enable an impossible approval gate on a solo repository without arranging a second reviewer. Owner retains merge decision. Validate settings with a harmless feature PR; do not test by attempting a direct push to protected branches. No agent changes repository rules. Until protection is active, use no agent credentials capable of writing protected refs.

## Worktree preflight
The operator creates a separate workspace before starting each writer. The example assumes a new unique branch and path. Use a terminal from the repository, with no changes to the current checkout:
```sh
git fetch origin
git worktree add -b feature/ha-001 ../truongha-ha-001 origin/develop
cd ../truongha-ha-001
git branch --show-current
git rev-parse HEAD
git rev-parse origin/develop
git status --short
```
At creation the two SHAs must match and status must be clean. Record base SHA and path in task contract. Reuse only the same task's worktree for revisions; a moved develop does not justify rewriting the task history. If agents use a native isolation feature, verify its base first: Claude's automatic worktree may start from default main (currently not the integration branch). Prefer explicit worktrees launched as separate sessions. Never switch a shared checkout. If a dispatcher cannot launch a worker in the specified isolated workspace, use manual handoff rather than fake isolation. A worktree is not a security sandbox; use restricted credentials and host sandbox separately.

## Permission matrix
| Profile | Read | Edit | Run commands | Remote write |
| --- | --- | --- | --- | --- |
| orchestrator | yes | no | no by policy | no |
| qa-reviewer | yes | no | no untrusted code | no |
| core-platform / iot-engineer / digital-twin / devsecops / qa-tester | yes | assigned paths only | approved local tests | no by default |
| authorized publisher (human or separately scoped session) | yes | commit reviewed diff | git checks | feature branch and PR only |

Claude profiles use tool allowlists, Codex profiles specify sandbox modes, Copilot profiles use explicit tool lists and target vscode. They do not prevent all host-level actions: shell can access more than intended, Codex read-only sandbox is not a remote MCP ACL, and tool names vary by runtime. Start workers without production credentials or write-capable MCP; keep network/Git publishing separately approved. Do not run with bypass permissions or unrestricted filesystem. Review profiles must receive read-only input and no write tools/credentials. QA tester is a mode of QA, not an additional specialist.

## Publishing gate
Before pushing, authorized publisher verifies actual worktree branch is the recorded feature branch (not develop/main), base SHA is an ancestor, git diff contains only approved paths, test evidence is attached, and target PR base is develop. Do not push if any check is uncertain. Do not auto-merge. GitHub Actions checks PR branch names, not direct pushes; actual protection is owner-side.

## Runtime smoke test (not performed by static CI)
For each installed runtime: confirm profile discovery; start CTO and QA review read-only against a pinned commit; confirm no write-capable tools or credentials; start one specialist and QA tester in distinct operator-created worktrees, verify branch/base/path, execute a harmless local test, and confirm the parent receives real handoff results. Do not write production or attempt unauthorized pushes. Record runtime/version, observed tool availability, worktree paths, result and blockers. If any gate fails, disable that mode. Chat-only environments without dispatch use role prompts and manual handoffs.

Official references:
- https://code.claude.com/docs/en/sub-agents
- https://developers.openai.com/codex/subagents
- https://docs.github.com/en/copilot/reference/custom-agents-configuration
