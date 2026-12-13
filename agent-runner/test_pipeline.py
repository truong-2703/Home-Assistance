"""Offline tests for worker and independent publisher; no external writes."""
import base64
import json
from pathlib import Path
import tempfile
import unittest

import pipeline as p
import runner as r

BASE = "a" * 40
TREE = "b" * 40
NEW_TREE = "c" * 40
COMMIT = "d" * 40
PATH = "docs/product/roadmap.md"
SPEC = {"role": "orchestrator", "write": [PATH], "context": [], "depends_on": []}


def owner():
    return {"user": {"id": r.OWNER_ID, "type": "User"}, "author_association": "OWNER"}


class FakeAPI:
    def __init__(self):
        self.issue = {**owner(), "number": 4, "state": "open", "title": "Roadmap",
                      "body": "Plan v1."}
        self.command = {**owner(), "id": 101, "created_at": "t", "updated_at": "t",
                        "issue_url": r.API + "/issues/3",
                        "body": "/truongha draft claude codex 4 " + p.task_digest(self.issue)}
        self.sha = BASE
        self.calls = []
        self.posts = []

    def comments(self):
        return [self.command]

    def post(self, body):
        self.posts.append(body)

    def request(self, path, body=None):
        self.calls.append((path, body))
        if path == "/issues/3":
            return {"state": "open"}
        if path == "/issues/4":
            return self.issue
        if path == "/issues/comments/101":
            return self.command
        if path == "/branches/develop":
            return {"commit": {"sha": self.sha}}
        if path.startswith("/contents/"):
            name = path.removeprefix("/contents/").split("?")[0]
            if name == PATH:
                from urllib.error import HTTPError
                raise HTTPError(path, 404, "Not found", {}, None)
            text = b"Public rules"
            return {"path": name, "type": "file", "encoding": "base64",
                    "size": len(text), "content": base64.b64encode(text).decode()}
        if path == "/git/commits/" + BASE:
            return {"tree": {"sha": TREE}}
        if path == "/git/trees/" + TREE + "?recursive=1":
            return {"tree": [{"path": "docs", "mode": "040000"}], "truncated": False}
        if path == "/git/trees":
            return {"sha": NEW_TREE}
        if path == "/git/commits":
            return {"sha": COMMIT}
        if path == "/git/refs":
            return {}
        if path == "/pulls":
            return {"number": 42, "draft": True, "head": {"sha": COMMIT},
                    "base": {"ref": "develop"}}
        raise AssertionError(path)


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.api = FakeAPI()
        self.db = r.state(":memory:")
        r.initialize(self.db, [])
        self.tasks = {4: SPEC}
        self.cmd = p.draft_command(self.api.command, 0)
        self.bundle = {"id": 101, "command": list(self.cmd), "base": BASE,
                       "policy": p.digest(SPEC), "changes": {PATH: "# Roadmap\n"},
                       "review": "APPROVE"}

    def tearDown(self):
        self.db.close()

    def test_scope(self):
        for path in ("../docs/product/x.md", ".github/workflows/validate.yml",
                     "docs/product/secrets.md", "docs/product/../x.md",
                     "homeassistant/www/digital-twin/vendor/x.js", "esphome/node.yaml"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                p.valid_path(path, True)
        self.assertEqual(p.valid_path(PATH, True), PATH)
        with self.assertRaises(ValueError):
            p.validate_changes({"docs/product/other.md": "x"}, SPEC, {})
        with self.assertRaises(ValueError):
            p.validate_changes({PATH: "token = 'abcdefghijk'"}, SPEC, {})

    def test_owner_and_task_digest(self):
        self.assertEqual(p.authorize(self.api, 101, 0, self.tasks)[0], self.cmd)
        self.api.issue["body"] = "Changed"
        with self.assertRaises(ValueError):
            p.authorize(self.api, 101, 0, self.tasks)
        self.api.command["user"] = {"id": 123, "type": "User"}
        self.assertIsNone(p.draft_command(self.api.command, 0))

    def test_dependency_gate(self):
        spec = dict(SPEC, depends_on=[3])
        with self.assertRaises(ValueError):
            p.authorize(self.api, 101, 0, {4: spec})

    def test_two_separate_model_invocations(self):
        calls = []
        def model(provider, prompt):
            calls.append((provider, prompt))
            return {"changes": {PATH: "# Roadmap\n"}} if len(calls) == 1 else {"verdict": "APPROVE"}
        self.assertEqual(p.propose(self.api, self.cmd, self.api.issue, SPEC, BASE, model),
                         {PATH: "# Roadmap\n"})
        self.assertEqual([x[0] for x in calls], ["claude", "codex"])
        self.assertIn("separate QA reviewer", calls[1][1])

    def test_reject_has_no_bundle(self):
        answers = iter([{"changes": {PATH: "# Roadmap\n"}}, {"verdict": "REJECT"}])
        with tempfile.TemporaryDirectory() as folder:
            p.worker_poll(self.api, self.db, self.tasks, Path(folder), True,
                          model=lambda *_: next(answers))
            self.assertEqual(list(Path(folder).glob("*.json")), [])
        self.assertEqual(self.db.execute("SELECT status FROM jobs").fetchone()[0], "BLOCKED")

    def test_worker_then_publisher_end_to_end(self):
        answers = iter([{"changes": {PATH: "# Roadmap\n"}}, {"verdict": "APPROVE"}])
        other = r.state(":memory:")
        r.initialize(other, [])
        try:
            with tempfile.TemporaryDirectory() as folder:
                spool = Path(folder)
                p.worker_poll(self.api, self.db, self.tasks, spool, True,
                              model=lambda *_: next(answers))
                self.assertTrue((spool / "101.json").exists())
                self.assertFalse(any(body for _, body in self.api.calls))
                p.publisher_poll(self.api, other, self.tasks, spool, True)
                p.publisher_poll(self.api, other, self.tasks, spool, True)
                writes = [(path, body) for path, body in self.api.calls if body is not None]
                self.assertEqual([x[0] for x in writes],
                                 ["/git/trees", "/git/commits", "/git/refs", "/pulls"])
                self.assertEqual(writes[1][1]["parents"], [BASE])
                self.assertEqual(writes[2][1]["ref"], "refs/heads/feature/agent-task-4-101")
                self.assertEqual(writes[3][1]["base"], "develop")
                self.assertTrue(writes[3][1]["draft"])
        finally:
            other.close()

    def test_stale_base_and_bad_scope_never_write(self):
        self.api.sha = "e" * 40
        with self.assertRaises(ValueError):
            p.publish(self.api, 101, self.bundle, 0, self.tasks)
        self.api.sha = BASE
        self.bundle["changes"] = {"docs/product/unapproved.md": "x"}
        with self.assertRaises(ValueError):
            p.publish(self.api, 101, self.bundle, 0, self.tasks)
        self.assertFalse(any(body for _, body in self.api.calls))

    def test_dry_run(self):
        with tempfile.TemporaryDirectory() as folder:
            self.assertEqual(p.worker_poll(self.api, self.db, self.tasks, Path(folder)), [101])
            self.assertEqual(list(Path(folder).iterdir()), [])
        self.assertFalse(self.api.posts)


if __name__ == "__main__":
    unittest.main()
