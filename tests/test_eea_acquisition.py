"""Offline regression for EEA pagination and candidate generation."""
import csv
import importlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import acquire_eea_engine_reference as eea

class AcquisitionTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.out = Path(self.temp.name) / "candidate"
        self.rows = [
            dict(make="Example", model="A", fuel="electric", capacity=None, power=150, year=2024, status="F"),
            dict(make="Example", model="A", fuel="petrol", capacity=1498, power=110, year=2024, status="F"),
            dict(make="Example", model="B", fuel="diesel", capacity=1998, power=125, year=2024, status="F"),
        ]
        self.counts = 0

    def fake(self, query, page, size):
        if query == eea.COUNT:
            self.counts += 1
            return [{"total": len(self.rows)}], "a" * 64
        self.assertEqual(query, eea.QUERY)
        return self.rows[(page-1)*size:page*size], "b" * 64

    def test_complete(self):
        with patch.object(eea, "PAGE_SIZE", 2):
            source = eea.acquire(self.out, self.fake)
        self.assertEqual(self.counts, 2)
        self.assertEqual(source["variants"], 3)
        manifest = json.loads((self.out/"provenance.json").read_text())
        self.assertEqual(manifest["distinctRows"], 3)
        self.assertEqual([p["rows"] for p in manifest["pages"]], [2, 1])
        self.assertEqual(manifest["csvSha256"], eea.digest(self.out/"eea-final-2024-distinct.csv"))
        self.assertEqual(source["provenanceSha256"], eea.digest(self.out/"provenance.json"))
        snapshot = json.loads((self.out/"eea-engine-reference.json").read_text())
        self.assertIsNone(snapshot["models"][0]["variants"][0]["capacityCm3"])
        with self.assertRaises(ValueError):
            eea.acquire(self.out, self.fake)

    def test_wrong_year(self):
        self.rows[1]["year"] = 2023
        with self.assertRaises(ValueError):
            eea.acquire(self.out, self.fake)
        self.assertFalse(self.out.exists())

    def test_duplicate(self):
        self.rows[2] = self.rows[0]
        with patch.object(eea, "PAGE_SIZE", 2), self.assertRaises(ValueError):
            eea.acquire(self.out, self.fake)
        self.assertFalse(self.out.exists())

    def test_truncation(self):
        def fake(query, page, size):
            rows, sha = self.fake(query, page, size)
            return (rows[:-1], sha) if query == eea.QUERY and page == 1 else (rows, sha)
        with self.assertRaises(ValueError):
            eea.acquire(self.out, fake)
        self.assertFalse(self.out.exists())

    def test_count_changed(self):
        def fake(query, page, size):
            rows, sha = self.fake(query, page, size)
            if query == eea.COUNT and self.counts == 2:
                return [{"total": len(self.rows) + 1}], sha
            return rows, sha
        with self.assertRaises(ValueError):
            eea.acquire(self.out, fake)
        self.assertFalse(self.out.exists())

if __name__ == "__main__":
    unittest.main()
