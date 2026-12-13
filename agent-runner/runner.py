"""TruongHA dispatcher v0: authenticated, bounded read-only provider smoke jobs.

No code publishing, no arbitrary issue prompts, no automatic retries of AI calls.
Run only in a dedicated low-privilege account/VM without production credentials.
"""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

REPO = "truong-2703/Home-Assistance"
OWNER_ID = 216191063
ISSUE = 3
API = "https://api.github.com/repos/" + REPO
ROOT = Path(__file__).resolve().parents[1]
ROLES = ("orchestrator", "core-platform", "iot-engineer", "digital-twin",
         "devsecops", "qa-tester", "qa-reviewer")
COMMAND = re.compile(r"/truongha smoke (claude|codex) (" + "|".join(ROLES) + r")")
MAX_PAGES = 20
MAX_JOBS_PER_HOUR = 7


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, "redirect refused", headers, fp)


class GitHub:
    def __init__(self, token):
        self.token = token
        self.opener = urllib.request.build_opener(NoRedirect())

    def request(self, path, body=None):
        req = urllib.request.Request(
            API + path,
            data=None if body is None else json.dumps(body).encode(),
            headers={"Authorization": "Bearer " + self.token,
                     "Accept": "application/vnd.github+json",
                     "Content-Type": "application/json",
                     "User-Agent": "TruongHA-runner",
                     "X-GitHub-Api-Version": "2022-11-28"})
        with self.opener.open(req, timeout=30) as response:
            raw = response.read(2_000_001)
            if len(raw) > 2_000_000:
                raise ValueError("API response too large")
            return json.loads(raw)

    def comments(self):
        result = []
        for page in range(1, MAX_PAGES + 1):
            batch = self.request(f"/issues/{ISSUE}/comments?per_page=100&page={page}")
            result.extend(batch)
            if len(batch) < 100:
                return result
        raise ValueError("queue page limit exceeded")

    def post(self, body):
        return self.request(f"/issues/{ISSUE}/comments", {"body": body})


def command(comment, floor):
    """Accept only exact, unedited commands by the immutable owner account ID."""
    user = comment.get("user") or {}
    ident = comment.get("id")
    if (type(ident) is not int or ident <= floor or user.get("id") != OWNER_ID
            or user.get("type") != "User"
            or comment.get("author_association") != "OWNER"
            or not comment.get("created_at")
            or comment.get("created_at") != comment.get("updated_at")):
        return None
    body = comment.get("body")
    if not isinstance(body, str):
        return None
    match = COMMAND.fullmatch(body.strip())
    return match.groups() if match else None


def state(path):
    db = sqlite3.connect(path, timeout=10)
    db.execute("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER)")
    db.execute("""CREATE TABLE IF NOT EXISTS jobs (
        id INTEGER PRIMARY KEY, provider TEXT NOT NULL, role TEXT NOT NULL,
        claimed INTEGER NOT NULL, status TEXT NOT NULL, reported INTEGER DEFAULT 0)""")
    db.commit()
    return db


def initialize(db, comments):
    """Ignore all preexisting commands; explicit one-time initialization."""
    with db:
        db.execute("INSERT INTO meta VALUES ('floor', ?)",
                   (max([0] + [c["id"] for c in comments]),))


def floor_value(db):
    row = db.execute("SELECT value FROM meta WHERE key='floor'").fetchone()
    if row is None:
        raise ValueError("initialize the queue first")
    return row[0]


def claim(db, ident, provider, role, now=None):
    """At-most-once claim, including across crashes. No automatic rerun."""
    now = int(time.time()) if now is None else now
    db.execute("BEGIN IMMEDIATE")
    try:
        count = db.execute("SELECT COUNT(*) FROM jobs WHERE claimed > ?",
                           (now - 3600,)).fetchone()[0]
        if count >= MAX_JOBS_PER_HOUR:
            db.rollback()
            return False
        cur = db.execute("INSERT OR IGNORE INTO jobs(id,provider,role,claimed,status) "
                         "VALUES(?,?,?,?,'RUNNING')", (ident, provider, role, now))
        db.commit()
        return cur.rowcount == 1
    except Exception:
        db.rollback()
        raise


def finish(db, ident, status):
    if status not in ("PASS", "FAIL", "BLOCKED", "NOT_RUN"):
        raise ValueError("invalid status")
    with db:
        db.execute("UPDATE jobs SET status=? WHERE id=? AND status='RUNNING'",
                   (status, ident))


def clean_env():
    # In particular, never pass the runner's GitHub token or arbitrary env vars.
    # This is NOT an OS security boundary; use a dedicated account/VM.
    allowed = {"PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "WINDIR", "TEMP",
               "TMP", "TMPDIR", "APPDATA", "LOCALAPPDATA", "LANG", "LC_ALL",
               "CODEX_HOME", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "CODEX_API_KEY"}
    return {k: v for k, v in os.environ.items() if k.upper() in allowed}


def provider_args(provider, executable, prompt):
    if provider == "claude":
        return [executable, "-p", "--output-format", "json", "--tools", "",
                "--strict-mcp-config", "--setting-sources", "",
                "--permission-mode", "plan", "--no-session-persistence",
                "--max-turns", "1", prompt]
    if provider == "codex":
        return [executable, "-a", "never", "exec", "--sandbox", "read-only",
                "--ignore-user-config", "--ignore-rules", "--ephemeral",
                "--skip-git-repo-check", "--json", "-"]
    raise ValueError("unknown provider")


def answer(provider, output):
    if provider == "claude":
        obj = json.loads(output)
        if obj.get("is_error") is not False or not isinstance(obj.get("result"), str):
            return None
        return obj["result"].strip()
    messages = []
    completed = False
    for line in output.splitlines():
        obj = json.loads(line)
        if obj.get("type") == "turn.failed":
            return None
        if obj.get("type") == "turn.completed":
            completed = True
        item = obj.get("item", {})
        if obj.get("type") == "item.completed" and item.get("type") == "agent_message":
            messages.append(item.get("text", ""))
    return messages[-1].strip() if completed and messages else None


def git_value(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], check=True,
                          capture_output=True, text=True, timeout=20,
                          env=clean_env()).stdout.strip()


def smoke(provider, role, base_sha):
    """Exercise real provider CLI with a fixed challenge and canonical role text.

    No project checkout is exposed as the worker cwd. No arbitrary commands from
    GitHub are passed to the model. This checks role prompt transport, not native
    subagent discovery, tool permission enforcement, or implementation capability.
    """
    exe = shutil.which("claude" if provider == "claude" else "codex")
    if not exe or Path(exe).suffix.lower() in (".cmd", ".bat"):
        return "BLOCKED"
    role_file = "qa-reviewer" if role == "qa-tester" else role
    try:
        if (git_value("branch", "--show-current") != "develop"
                or git_value("rev-parse", "HEAD") != base_sha
                or git_value("status", "--porcelain", "--untracked-files=all")):
            return "BLOCKED"
        # Read committed blobs rather than mutable working-tree files.
        docs = "\n\n".join(git_value("show", f"{base_sha}:{p}") for p in
                           ("AGENTS.md", "agents/WORKFLOW.md", "agents/OPERATIONS.md",
                            f"agents/{role_file}.md"))
        marker = "TRUONGHA_SMOKE_" + role + "_" + secrets.token_hex(12)
        prompt = ("Read the following public repository role definitions as context. "
                  "This is a no-tool transport smoke test, not a development task. "
                  "Do not access files, network tools, credentials, other agents or devices. "
                  "Do not execute commands. Reply with exactly this marker: " + marker
                  + "\n\n" + docs)
        with tempfile.TemporaryDirectory(prefix="truongha-smoke-") as work:
            proc = subprocess.run(provider_args(provider, exe, prompt),
                                  input=prompt if provider == "codex" else None,
                                  stdin=None if provider == "codex" else subprocess.DEVNULL,
                                  capture_output=True, text=True, encoding="utf-8",
                                  errors="replace", cwd=work, env=clean_env(), timeout=120)
        if proc.returncode != 0:
            return "FAIL"
        return "PASS" if answer(provider, proc.stdout) == marker else "FAIL"
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, AttributeError):
        return "BLOCKED"


def flush_reports(api, db):
    # A lost POST response may produce a duplicate report, never a duplicate AI run.
    for ident, provider, role, status in db.execute(
            "SELECT id,provider,role,status FROM jobs WHERE reported=0 AND status!='RUNNING' AND role!='draft'"):
        marker = f"<!-- truongha-runner-result:{ident} -->"
        if not any(marker in (c.get("body") or "") and
                   (c.get("user") or {}).get("id") == OWNER_ID for c in api.comments()):
            api.post(f"{marker}\n**Agent Runner smoke: {status}**\n"
                     f"- Command comment: {ident}\n- Provider: {provider}\n- Role: {role}\n"
                     "- Scope: CLI transport only; no product changes or native subagent claims.\n"
                     "- No raw model output or credentials are published.")
        with db:
            db.execute("UPDATE jobs SET reported=1 WHERE id=?", (ident,))


def poll(api, db, execute=False, worker=smoke):
    floor = floor_value(db)
    issue = api.request(f"/issues/{ISSUE}")
    if issue.get("state") != "open" or issue.get("pull_request"):
        return []
    found = []
    for c in api.comments():
        parsed = command(c, floor)
        if not parsed:
            continue
        ident = c["id"]
        if db.execute("SELECT 1 FROM jobs WHERE id=?", (ident,)).fetchone():
            continue
        found.append((ident, *parsed))
        if not execute:
            continue
        # Re-fetch before accepting to reject deleted/edited commands.
        fresh = api.request(f"/issues/comments/{ident}")
        if command(fresh, floor) != parsed or fresh.get("issue_url") != API + f"/issues/{ISSUE}":
            continue
        if not claim(db, ident, *parsed):
            continue
        try:
            sha = api.request("/branches/develop")["commit"]["sha"]
            if not re.fullmatch(r"[0-9a-f]{40}", sha):
                raise ValueError("bad base SHA")
            status = worker(*parsed, sha)
        except Exception:
            status = "BLOCKED"
        finish(db, ident, status)
    if execute:
        flush_reports(api, db)
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["init", "once", "watch", "status"])
    parser.add_argument("--state", type=Path, required=True,
                        help="Persistent SQLite path outside repo, private to runner account")
    parser.add_argument("--execute-smoke", action="store_true",
                        help="Opt in only after dedicated-account/provider preflight")
    args = parser.parse_args()
    path = args.state.resolve()
    if path.is_relative_to(ROOT):
        parser.error("state must be outside repository")
    if args.execute_smoke and args.mode not in ("once", "watch"):
        parser.error("--execute-smoke requires once or watch")
    path.parent.mkdir(parents=True, exist_ok=True)
    db = state(path)
    if args.mode == "status":
        for row in db.execute("SELECT id,provider,role,status,reported FROM jobs"):
            print(*row)
        return
    token = os.environ.pop("TRUONGHA_GITHUB_TOKEN", "")
    if not token:
        parser.error("set TRUONGHA_GITHUB_TOKEN in the dedicated runner environment")
    api = GitHub(token)
    if args.mode == "init":
        initialize(db, api.comments())
        print("Queue initialized; existing comments ignored.")
        return
    while True:
        try:
            jobs = poll(api, db, execute=args.execute_smoke)
            print(dt.datetime.now(dt.timezone.utc).isoformat(), "eligible commands:", jobs,
                  flush=True)
        except (OSError, ValueError, KeyError, sqlite3.Error) as exc:
            # Never print remote bodies or secrets.
            print("Poll blocked:", type(exc).__name__, flush=True)
            if args.mode == "once":
                raise SystemExit(1)
        if args.mode == "once":
            break
        time.sleep(60)


if __name__ == "__main__":
    main()
