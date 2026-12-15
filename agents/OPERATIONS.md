# Agent operations — safe execution across providers

## Required owner-side GitHub settings
Open Settings -> Rules -> Rulesets (or Branches -> branch protection). Protect develop and main; require pull requests, required status checks (select the actual successful check names for lint, homeassistant, scenes, esphome and agent-policy), block force pushes and deletions, apply to administrators where appropriate, and restrict bypass to the role the owner chooses; only the owner may use it. Require independent review when an eligible reviewer exists; a PR author cannot approve their own PR, so do not enable an impossible approval gate on a solo repository without arranging a second reviewer. Owner retains merge decision. Validate settings with a harmless feature PR; do not test by attempting a direct push to protected branches. No agent changes repository rules. Until protection is active, use no agent credentials capable of writing protected refs.

Current owner decision: the repository admin role may bypass the ruleset, so the owner can push `develop` after a local merge. Agents running on the owner's machine share those Git credentials, so GitHub will not stop an agent from pushing a protected branch. Agents must therefore name the feature branch in every push (`git push origin feature/<name>`) and never run a bare `git push`. This is the owner's accepted exception to the credential-free rule for agents, limited to this machine and this repo's own content; reviewing code from outside contributors still needs a session without those credentials.

## Checkout preflight
Work happens in the owner's main checkout, one writing agent at a time. Before starting a writer:
```sh
git status --short              # must be empty; otherwise stop and ask the owner
git fetch origin
git switch --no-track -c feature/ha-001 origin/develop
git branch --show-current
git rev-parse HEAD
git rev-parse origin/develop
```
The two SHAs must match. Record branch and base SHA in the task contract. Use the same branch for revisions; a moved develop does not justify rewriting the task history. Read-only reviewers may run in the same checkout once the writer has stopped. When the task is done, commit and leave the checkout clean.

Use a separate worktree only when the owner asks for parallel work. Git allows a branch in only one worktree at a time, so after committing remove it (`git worktree remove <path>`) to let the owner check out the branch. If agents use a native isolation feature, verify its base first: Claude's automatic worktree may start from default main (currently not the integration branch). Neither a branch nor a worktree is a security sandbox; use restricted credentials and host sandbox separately.

## Permission matrix
| Profile | Read | Edit | Run commands | Remote write |
| --- | --- | --- | --- | --- |
| orchestrator | yes | no | no by policy | no |
| qa-reviewer | yes | no | no untrusted code | no |
| business-analyst | yes | no | no by policy | no |
| core-platform / iot-engineer / digital-twin / devsecops / qa-tester | yes | assigned paths only | approved local tests | no by default |
| authorized publisher (human or separately scoped session) | yes | commit reviewed diff | git checks | feature branch or PR only, with owner approval |

Claude profiles use tool allowlists, Codex profiles specify sandbox modes, Copilot profiles use explicit tool lists and target vscode. They do not prevent all host-level actions: shell can access more than intended, Codex read-only sandbox is not a remote MCP ACL, and tool names vary by runtime. Start workers without production credentials or write-capable MCP; keep network/Git publishing separately approved. Do not run agents in a permission-bypass mode (such as `--dangerously-bypass-approvals-and-sandbox`) or with an unrestricted filesystem. Review profiles must receive read-only input and no write tools or credentials, apart from the owner's-machine credential exception above. QA tester is a mode of QA, not an additional specialist.

## Publishing gate
Before committing or pushing, authorized publisher verifies the current branch is the recorded feature branch (not develop/main), base SHA is an ancestor, git diff contains only approved paths and test evidence is attached; for a PR, also that its base is develop. Do not push if any check is uncertain. Do not merge; the owner does. GitHub Actions checks PR branch names, not direct pushes; actual protection is owner-side.

## Runtime smoke test (not performed by static CI)
For each installed runtime: confirm profile discovery; start CTO and QA review read-only against a pinned commit; confirm no write-capable tools, and no credentials beyond the exception above; start one specialist and then QA tester, one after the other, on a task branch, verify branch/base, execute a harmless local test, and confirm the parent receives real handoff results. Do not write production or attempt unauthorized pushes. Record runtime/version, observed tool availability, branch, result and blockers. If any gate fails, disable that mode. Chat-only environments without dispatch use role prompts and manual handoffs.

Official references:
- https://code.claude.com/docs/en/sub-agents
- https://developers.openai.com/codex/subagents
- https://docs.github.com/en/copilot/reference/custom-agents-configuration
