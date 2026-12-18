import os
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ["APP_DB_PATH"] = str(Path(tmp.name) / "test.sqlite3")
from backend.main import app


class APITest(unittest.TestCase):
    def setUp(self):
        Path(os.environ["APP_DB_PATH"]).unlink(missing_ok=True)
        self.ctx = TestClient(app)
        self.client = self.ctx.__enter__()

    def tearDown(self):
        self.ctx.__exit__(None, None, None)

    def test_health(self):
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})

    def test_review_and_audit(self):
        d = self.client.get("/api/workspace").json()
        self.assertAlmostEqual(d["metrics"]["agreement"], 66.7)
        t = next(t for t in d["tasks"] if t["status"] == "Pending")
        payload = {
            "final_label": t["label_a"],
            "decision": "Accepted",
            "note": "checked",
        }
        self.assertEqual(
            self.client.post(f"/api/tasks/{t['id']}/review", json=payload).status_code,
            200,
        )
        new = self.client.get("/api/workspace").json()
        self.assertEqual(new["metrics"]["pending"], d["metrics"]["pending"] - 1)
        self.assertEqual(new["audit"][0]["note"], "checked")
        self.assertEqual(
            self.client.post(f"/api/tasks/{t['id']}/review", json=payload).status_code,
            409,
        )

    def test_validation(self):
        self.assertEqual(
            self.client.post(
                "/api/tasks",
                json={
                    "text": "hello",
                    "label_a": "Other",
                    "label_b": "Neutral",
                    "confidence": 101,
                },
            ).status_code,
            422,
        )
