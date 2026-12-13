# Draft pipeline v1 (experimental)

The v0 smoke path remains available. This adds an actual bounded author/reviewer/publisher pipeline, not unrestricted coding. A specialist proposes complete text replacements; a separate provider invocation reviews the candidate; the trusted publisher validates an exact path allowlist and creates a draft PR from the latest develop. No untrusted code is run locally, no automatic merge, no automatic deployment. GitHub CI performs configured tests after PR creation. QA here is static model review, not an independently verified human or native subagent. No automatic repair loop: a rejection blocks the task.

## One-time provisioning

Do not run until the v0 transport tests and host security preflight pass. Use separate dedicated low-privilege accounts/VMs for the worker and publisher; neither has access to the other's credentials or private policy/state. Do not run both as the same user. The shared spool is a bounded untrusted-input channel, not a security boundary; grant the worker write and publisher read access only as needed, protect the publisher's trusted checkout and private SQLite from the worker, and use an OS/VM boundary. Configure CLI auth only on worker, no remote Git write credentials or production secrets. Publisher has no AI credentials and never runs a model. The worker token needs Issues read/write and Contents read (restricted to this repository). Publisher token needs Issues read/write, Contents read/write and Pull requests read/write; no administration, secrets, Actions write or workflow permission. GitHub token scope is broader than feature-only; active repository rulesets and trusted publisher code are required. Store credentials in secret store and inject into each process, never in shell history/chat/commits.

Copy policy.example.json into a private configuration path outside the repo for each account, with identical contents; default enables **only issue #4**, the roadmap documentation pilot. Owner explicitly controls other task scopes, exact write paths, context and dependencies; do not enable a task until its prerequisites and risks are reviewed. The pipeline has hard-coded roots and excludes workflow/deploy/credentials/firmware/automation/agent-policy edits; it cannot implement all product tasks. UI JS remains opt-in, requires CI and human review, and is not executed on the runner. Do not send private files or secrets to providers: public repo contents and approved issue text go to the selected AI. A secret pattern check is only a heuristic, not a guarantee.

Initialize both stages once **before dispatching new commands** (examples PowerShell; adjust paths to dedicated accounts and a shared spool). Use distinct DBs; do not mix with v0 smoke database. Keep both programs at a reviewed revision. Initialize discards existing commands, not just older jobs.

```powershell
python agent-runner/pipeline.py worker init --state C:/AgentWorker/worker.sqlite3 --policy C:/AgentWorker/policy.json --spool C:/AgentSpool
python agent-runner/pipeline.py publisher init --state C:/AgentPublisher/publisher.sqlite3 --policy C:/AgentPublisher/policy.json --spool C:/AgentSpool
```

Run in the appropriate account with its own injected token (TRUONGHA_GITHUB_TOKEN for worker, TRUONGHA_PUBLISH_TOKEN for publisher). Start each with watch and without --execute to see eligible jobs without external writes. After the preflight, enable:

```powershell
python agent-runner/pipeline.py worker watch --state C:/AgentWorker/worker.sqlite3 --policy C:/AgentWorker/policy.json --spool C:/AgentSpool --execute
python agent-runner/pipeline.py publisher watch --state C:/AgentPublisher/publisher.sqlite3 --policy C:/AgentPublisher/policy.json --spool C:/AgentSpool --execute
```

Use Windows Task Scheduler (or Linux user services) for two persistent services in the respective dedicated accounts. One instance per stage/database. Host must be running. Stop both services and revoke tokens to suspend. No automatically installed services.

## Dispatch without copying prompts

After both stages are initialized, the CTO reads the exact issue title/body and computes SHA-256 of UTF-8 JSON with sorted keys and compact separators, ensure_ascii=False, keys title/body (null body becomes empty string). Or use the worker's digest command with --issue 4. Post **one** owner-authenticated, unedited comment on Issue #3:

```text
/truongha draft claude codex 4 <64-character-task-digest>
```

The connector's identity must be verified as the repository owner's immutable GitHub ID. A changed task body invalidates the command. Unknown authors, bot accounts, arbitrary prose, old/edited commands and unapproved issue numbers are ignored or blocked. Dependencies must be closed as completed. The worker gets public source blobs pinned to a develop SHA; both AI calls use the same context in empty temporary directories with restricted CLI flags. The publisher re-fetches the authorization, exact policy, current base, existing files and tree modes; if develop moved it fails closed. The publisher creates **only** a new feature/agent-task-<issue>-<comment> ref with develop as parent, then a draft PR to develop. API-only text proposals do not perform a Git checkout or worktree; native agent/worktree smoke validation remains separate. No force updates, direct protected branch writes or merges. Static checks and CI are not proof of behavior or safety.

Results appear as bounded comments on Issue #3 and a draft PR. A worker PASS does not imply publication; a publisher PASS does not imply CI success. CTO can read the PR and CI from GitHub. If a crash leaves RUNNING or a partial branch/PR, inspect state and GitHub before creating a fresh command. Never blindly retry publication. No model-generated commands or raw logs are posted. The spool retains proposed text; restrict, monitor and purge it manually after resolving jobs. Do not place private state inside the spool.

## Verification

```sh
python -m unittest discover -s agent-runner -p 'test_*.py' -v
```

Offline fake API/model tests cover owner checks, body digest, dependency gate, exact scope, independent model calls, QA rejection, base changes, dry-run, and creation of a feature ref + draft PR. These are not real CLI executions. Production automation, native subagents, hardware tests, full worktree-based coding and iterative QA repair are NOT RUN/not enabled in this slice. Owner still approves merging.

