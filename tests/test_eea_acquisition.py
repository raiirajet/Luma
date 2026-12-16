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


    def test_http_retry_after_and_failure(self):
        from urllib.error import HTTPError
        from email.message import Message
        headers = Message()
        headers["Retry-After"] = "45"
        error = HTTPError(eea.ENDPOINT, 503, "Unavailable", headers, None)
        with patch.object(eea, "urlopen", side_effect=error) as request, patch.object(eea.time, "sleep") as sleep:
            with self.assertRaises(HTTPError):
                eea.request_page(eea.COUNT, 1, 1)
            self.assertEqual(request.call_count, 5)
            self.assertEqual([call.args[0] for call in sleep.call_args_list], [45,45,60,120])
        self.assertEqual(eea.retry_delay("invalid", 10), 10)
        with self.assertRaises(RuntimeError):
            eea.retry_delay("121", 10)

    def test_permanent_http_error_not_retried(self):
        from urllib.error import HTTPError
        error = HTTPError(eea.ENDPOINT, 400, "Invalid query", None, None)
        with patch.object(eea, "urlopen", side_effect=error) as request, patch.object(eea.time, "sleep") as sleep:
            with self.assertRaises(HTTPError):
                eea.request_page(eea.COUNT, 1, 1)
            self.assertEqual(request.call_count, 1)
            sleep.assert_not_called()

class ViewerExportTest(unittest.TestCase):
    def setUp(self):
        from prepare_eea_viewer_export import prepare
        self.prepare = prepare
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.source = Path(self.temp.name)/"raw.csv"
        self.output = Path(self.temp.name)/"candidate"
        self.source.write_text("Mk,Cn,Ft,ec (cm3),ep (KW),year,scStatus,vin\n"
            "Example,A,electric,,150,2024,Final,PRIVATE-VIN\n"
            "Example,A,electric,,150,2024,Final,ANOTHER-VIN\n"
            "Example,B,petrol,1498,110,2024,Final,OTHER-VIN\n",encoding="utf-8")
        self.when = "2026-12-16T09:00:00+00:00"

    def test_viewer_projection_and_provenance(self):
        manifest=self.prepare(self.source,self.output,eea.digest(self.source),3,self.when)
        self.assertEqual(manifest["distinctRows"],2)
        self.assertEqual(manifest["sourceRows"],3)
        self.assertEqual(manifest["sourceCsvSha256"],eea.digest(self.source))
        self.assertIn("viewerExpectedRows",manifest)
        for f in self.output.iterdir():
            self.assertNotIn("PRIVATE-VIN",f.read_text())
        self.assertEqual(manifest["csvSha256"],eea.digest(self.output/"eea-final-2024-distinct.csv"))

    def test_viewer_rejects_partial_and_provisional(self):
        with self.assertRaises(ValueError):
            self.prepare(self.source,self.output,eea.digest(self.source),4,self.when)
        self.assertFalse(self.output.exists())
        self.source.write_text(self.source.read_text().replace("Final","Provisional",1))
        with self.assertRaises(ValueError):
            self.prepare(self.source,self.output,eea.digest(self.source),3,self.when)
        self.assertFalse(self.output.exists())

    def test_viewer_requires_recorded_sha(self):
        with self.assertRaises(ValueError):
            self.prepare(self.source,self.output,"0"*64,3,self.when)
        self.assertFalse(self.output.exists())


class InstallProvenanceTest(unittest.TestCase):
    def setUp(self):
        import subprocess
        self.subprocess = subprocess
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.web = self.root/"eea-engine-reference.js"
        self.web.write_text("export const EEA_ENGINE_SNAPSHOT=null;\n")
        self.native = self.root/"android/app/src/main/assets/eea-engine-reference.json"
        self.native.parent.mkdir(parents=True)
        raw = self.root/"raw.csv"
        raw.write_text("Mk,Cn,Ft,ec (cm3),ep (KW),year,Status\nExample,A,electric,,150,2024,F\n")
        from prepare_eea_viewer_export import prepare
        self.candidate = self.root/"candidate"
        prepare(raw,self.candidate,eea.digest(raw),1,"2026-12-16T09:00:00+00:00")
        self.csv = self.candidate/"eea-final-2024-distinct.csv"
        self.manifest = self.candidate/"provenance.json"

    def install(self, provenance=True):
        cmd = [sys.executable,str(Path(eea.__file__).with_name("install_eea_engine_reference.py")),
               str(self.csv),"--sha256",eea.digest(self.csv),"--registration-year","2024","--root",str(self.root)]
        if provenance:
            cmd += ["--provenance",str(self.manifest)]
        return self.subprocess.run(cmd,capture_output=True,text=True)

    def assert_unmodified(self):
        self.assertFalse(self.native.exists())
        self.assertEqual(self.web.read_text(),"export const EEA_ENGINE_SNAPSHOT=null;\n")

    def test_missing_provenance_rejected(self):
        self.assertNotEqual(self.install(False).returncode,0)
        self.assert_unmodified()

    def test_invalid_timestamp_or_license_rejected(self):
        original = json.loads(self.manifest.read_text())
        for field,value in (("retrievedAt","2026-12-16T09:00:00"),("license","unknown"),("distinctRows",True)):
            with self.subTest(field=field):
                self.manifest.write_text(json.dumps({**original,field:value}))
                self.assertNotEqual(self.install().returncode,0)
                self.assert_unmodified()

    def test_reviewed_viewer_install(self):
        result=self.install()
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertEqual(json.loads(self.native.read_text())["source"]["provenanceSha256"],eea.digest(self.manifest))
        self.assertIn("JSON.parse",self.web.read_text())

    def test_incomplete_api_provenance_rejected(self):
        original=json.loads(self.manifest.read_text())
        self.manifest.write_text(json.dumps({**original,"method":"api","endpoint":eea.ENDPOINT,"query":eea.QUERY}))
        self.assertNotEqual(self.install().returncode,0)
        self.assert_unmodified()

if __name__ == "__main__":
    unittest.main()
