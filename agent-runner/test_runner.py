"""Offline tests; no provider authentication or GitHub access needed."""
import json
import os
import sqlite3
import unittest
from unittest.mock import patch

import runner as r


def comment(ident=101, body="/truongha smoke claude qa-reviewer", owner=r.OWNER_ID):
    return {"id": ident, "body": body, "user": {"id": owner, "type": "User"},
            "author_association": "OWNER", "created_at": "2026-12-13T00:00:00Z",
            "updated_at": "2026-12-13T00:00:00Z",
            "issue_url": r.API + f"/issues/{r.ISSUE}"}


class FakeAPI:
    def __init__(self, comments):
        self.items = list(comments)
        self.posts = []

    def comments(self):
        return self.items

    def request(self, path):
        if path == "/branches/develop":
            return {"commit": {"sha": "a" * 40}}
        if path == f"/issues/{r.ISSUE}":
            return {"state": "open"}
        return next(c for c in self.items if c["id"] == int(path.rsplit("/", 1)[-1]))

    def post(self, body):
        self.posts.append(body)


class RunnerTests(unittest.TestCase):
    def setUp(self):
        self.db = r.state(":memory:")
        r.initialize(self.db, [comment(100)])

    def tearDown(self):
        self.db.close()

    def test_auth_and_exact_grammar(self):
        self.assertEqual(r.command(comment(), 100), ("claude", "qa-reviewer"))
        self.assertIsNone(r.command(comment(owner=55), 100))
        self.assertIsNone(r.command(comment(100), 100))
        self.assertIsNone(r.command(comment(body="/truongha smoke claude qa-reviewer; echo x"), 100))
        self.assertIsNone(r.command(comment(body="/truongha smoke unknown qa-reviewer"), 100))
        edited = comment()
        edited["updated_at"] = "2026-12-13T00:01:00Z"
        self.assertIsNone(r.command(edited, 100))
        not_owner = comment()
        not_owner["author_association"] = "COLLABORATOR"
        self.assertIsNone(r.command(not_owner, 100))

    def test_init_is_not_resettable(self):
        with self.assertRaises(sqlite3.IntegrityError):
            r.initialize(self.db, [])
        self.assertEqual(r.floor_value(self.db), 100)

    def test_dry_run_does_not_claim_or_post(self):
        api = FakeAPI([comment()])
        self.assertEqual(r.poll(api, self.db), [(101, "claude", "qa-reviewer")])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM jobs").fetchone()[0], 0)
        self.assertEqual(api.posts, [])

    def test_end_to_end_fake_provider_dedup(self):
        api = FakeAPI([comment(), comment(102, owner=77)])
        calls = []
        def worker(*args):
            calls.append(args)
            return "PASS"
        r.poll(api, self.db, execute=True, worker=worker)
        r.poll(api, self.db, execute=True, worker=worker)
        self.assertEqual(calls, [("claude", "qa-reviewer", "a" * 40)])
        self.assertEqual(len(api.posts), 1)
        self.assertIn("PASS", api.posts[0])
        self.assertNotIn("a" * 40, api.posts[0])

    def test_crash_claim_is_not_replayed(self):
        self.assertTrue(r.claim(self.db, 101, "claude", "qa-reviewer"))
        api = FakeAPI([comment()])
        def forbidden(*args):
            self.fail("already claimed job was rerun")
        r.poll(api, self.db, execute=True, worker=forbidden)
        self.assertEqual(api.posts, [])

    def test_hourly_limit(self):
        for ident in range(7):
            self.assertTrue(r.claim(self.db, ident, "codex", "core-platform", now=4000))
        self.assertFalse(r.claim(self.db, 8, "codex", "core-platform", now=4000))
        self.assertTrue(r.claim(self.db, 8, "codex", "core-platform", now=8000))

    def test_provider_flags_and_env(self):
        claude = r.provider_args("claude", "claude", "challenge")
        codex = r.provider_args("codex", "codex", "challenge")
        self.assertEqual(claude[claude.index("--tools") + 1], "")
        self.assertIn("--strict-mcp-config", claude)
        self.assertIn("read-only", codex)
        self.assertIn("never", codex)
        self.assertNotIn("challenge", codex)
        with patch.dict(os.environ, {"TRUONGHA_GITHUB_TOKEN": "fake",
                                     "GH_TOKEN": "fake", "SECRET_PASSWORD": "fake"}):
            self.assertNotIn("TRUONGHA_GITHUB_TOKEN", r.clean_env())
            self.assertNotIn("GH_TOKEN", r.clean_env())
            self.assertNotIn("SECRET_PASSWORD", r.clean_env())

    def test_output_verification(self):
        self.assertEqual(r.answer("claude", json.dumps({"is_error": False, "result": "OK"})), "OK")
        self.assertIsNone(r.answer("claude", json.dumps({"is_error": True, "result": "OK"})))
        data = "\n".join(map(json.dumps, [
            {"type": "item.completed", "item": {"type": "agent_message", "text": "OK"}},
            {"type": "turn.completed"}]))
        self.assertEqual(r.answer("codex", data), "OK")
        self.assertIsNone(r.answer("codex", '{"type":"turn.failed"}'))


if __name__ == "__main__":
    unittest.main()
