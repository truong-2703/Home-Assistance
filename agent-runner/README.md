# TruongHA Agent Runner — MVP v0

This is the first automated end-to-end transport slice, not an autonomous coding system. The owner/CTO posts an exact command to [HA-000](https://github.com/truong-2703/Home-Assistance/issues/3); the local runner polls, validates identity, claims once in SQLite, calls the selected real CLI with a fixed public role challenge, and posts a bounded status. No issue body or arbitrary comment is passed to a model. No product edits, pushes, PR creation, native agent spawning or deployment are implemented. A PASS proves CLI transport only; it does not prove multi-agent execution or worktree security.

## One-time setup (Windows/Linux)
1. Review/merge this feature PR through the owner-approved Git process. Use a **separate low-privilege OS account or VM** with no production credentials, unrelated personal files, remote-write Git credentials, MCP servers, hooks or untrusted plugins. Install Python 3.11+, Git and the official Claude Code and/or Codex CLI. A VS Code extension alone may not expose an executable. Windows .cmd/.bat wrappers are rejected in v0; use a trusted native executable (or run the runner inside a dedicated Linux/WSL environment).
2. Authenticate the selected CLI once, using its supported login or API method. Verify usage/limits before starting. Test `claude --version` and/or `codex --version`. Provider flags are based on official CLI docs; actual version compatibility and permissions must be tested on the host. The runner never enables bypass mode.
3. Clone the public repo under the dedicated account and check out `develop` cleanly. Before running after new merges, fetch and fast-forward develop. The worker checks local HEAD against GitHub's current develop before each smoke call. The runner uses committed public Markdown and a temporary empty worker cwd, not the user's working checkout. A temporary directory is not a sandbox.
4. Create a fine-grained GitHub token restricted to Home-Assistance, with Issues read/write and metadata read only. No Contents write, Actions write, administration, secrets or PR write permissions. Store it in the runner account's secret store or inject it into the process as `TRUONGHA_GITHUB_TOKEN`; never paste it into chat, a public issue, a command history, a repository file or a model prompt. The runner removes it from its environment before starting subprocesses. The environment allowlist is not a substitute for account/VM isolation.
5. Choose a persistent private state file outside the repo. Initialize once (existing comments ignored):

   ```powershell
   python agent-runner/runner.py init --state "$env:LOCALAPPDATA/TruongHA/runner.sqlite3"
   python agent-runner/runner.py watch --state "$env:LOCALAPPDATA/TruongHA/runner.sqlite3"
   ```

   Default watch is dry-run: prints eligible IDs only, never calls AI or posts results. After verifying dedicated-account isolation and login, stop dry-run with Ctrl+C and start:

   ```powershell
   python agent-runner/runner.py watch --state "$env:LOCALAPPDATA/TruongHA/runner.sqlite3" --execute-smoke
   ```

   Linux: use an absolute private state path such as ~/.local/state/truongha/runner.sqlite3. Use Windows Task Scheduler or a user service to launch the exact command in the dedicated account with securely injected credentials. Run one service instance, no parallel installations. Do not schedule a privileged account. The local computer must remain powered on. Stop the service to pause all execution. The token may be revoked to stop API access.

## Dispatch (after setup)
An authorized owner comment on Issue #3 must be a single exact line:

```text
/truongha smoke claude qa-reviewer
/truongha smoke codex qa-reviewer
```

Each line is a separate comment. The CTO can post it using the existing GitHub connector if GitHub records that comment as the repository owner ID; verify this during smoke testing. Supported roles: orchestrator, core-platform, iot-engineer, digital-twin, devsecops, qa-tester, qa-reviewer. Other accounts, edited comments, old commands and arbitrary text are ignored. Each fresh command ID is executed at most once per persistent database; max seven claims/hour. AI output is not posted publicly; only fixed metadata/status. Issue must remain open. Closing Issue #3 stops new claims on subsequent polls. Do not use public issues for secrets.

```powershell
python agent-runner/runner.py status --state "$env:LOCALAPPDATA/TruongHA/runner.sqlite3"
```

RUNNING after a crash means uncertain execution, not a retry; inspect local runtime and post a NEW command only after confirming no worker remains. Never delete the state DB to retry. A lost comment POST response may duplicate a report but does not rerun AI. CLI timeout is 120 seconds; stop the service and inspect for child processes before recovery. The runner does not guarantee process-tree termination on all platforms.

## Tests and rollout
```sh
python -m unittest discover -s agent-runner -p "test_*.py" -v
```
Offline tests exercise authorization, replay defense, dry-run, fake provider dispatch, output parsing and credential filtering. CI never spends AI credits. Runtime HA-000 remains incomplete until owner-approved real smoke tests, native profile discovery, independent agent handoffs and workspace/tool-permission validation pass.

Next PRs: structured task authorization, dependency gates and worktree manager; isolated writer and QA executions; separate restricted publisher with diff/path/secret checks and feature-only push/PR; reporting and bounded repair loops. These are deliberately disabled in v0, not promised as existing capabilities.

References: https://code.claude.com/docs/en/cli-reference and https://developers.openai.com/codex/cli/reference and https://docs.github.com/en/rest/issues/comments

## Experimental draft pipeline
See [PIPELINE.md](PIPELINE.md) for the next slice: two separate model invocations and a separate trusted publisher, exact owner-approved scope, draft feature PR, CI and no merge. Default policy enables the roadmap documentation pilot only. The v0 smoke path above is unchanged; real execution and host preflight remain required.
