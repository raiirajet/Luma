"""Only synthetic data; container isolation is mandatory for this QA."""
import base64
import hashlib
from pathlib import Path
import json
import os
import subprocess
import unittest

IMAGE = "limba-pdf-qa:local"

def pdf(pages, javascript=False, catalog_extra=b"", page_extra=b""):
    catalog = b"<< /Type /Catalog /Pages 2 0 R"
    if javascript:
        catalog += b" /OpenAction << /S /JavaScript /JS (void 0) >>"
    objects = [catalog + catalog_extra + b" >>"]
    kids = b" ".join(f"{3 + i} 0 R".encode() for i in range(pages))
    objects.append(b"<< /Type /Pages /Count " + str(pages).encode() + b" /Kids [" + kids + b"] >>")
    for _ in range(pages):
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 600] /Resources << >> /Contents {3 + pages} 0 R".encode() + page_extra + b" >>")
    content = b"0.2 0.4 0.6 rg 20 20 100 100 re f\n"
    objects.append(b"<< /Length " + str(len(content)).encode() + b" >>\nstream\n" + content + b"endstream")
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for n, obj in enumerate(objects, 1):
        offsets.append(len(out))
        out.extend(f"{n} 0 obj\n".encode() + obj + b"\nendobj\n")
    xref = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        out.extend(f"{offset:010d} 00000 n \n".encode())
    out.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return bytes(out)

def invoke(raw, validator_tests=False):
    # No host mounts, network, secrets, Docker socket or cloud identities.
    # Unique name enables forced cleanup even if the client times out.
    import uuid
    name = "limba-pdf-qa-" + uuid.uuid4().hex
    args = ["docker", "run", "--rm", "--name", name, "-i", "--network", "none",
            "--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=32m,mode=1777",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--pids-limit", "32", "--memory", "256m", "--memory-swap", "256m",
            "--cpus", "1", "--user", "65532:65532", "--log-driver", "none",
            ]
    if validator_tests:
        # Fixed synthetic-only test program; no caller-controlled command options.
        args += ["--entrypoint", "/usr/bin/python3", IMAGE, "-I", "-c", """
import sys
from io import BytesIO
from PIL import Image
sys.path.insert(0, '/opt/limba')
from worker import validate_jpeg

def jpeg(size):
    buf = BytesIO()
    Image.new('RGB', size).save(buf, format='JPEG')
    return buf.getvalue()

valid = jpeg((1400, 2))
validate_jpeg(valid)
for bad in (b'\\xff\\xd8\\xfffake\\xff\\xd9', jpeg((1401, 2)),
            jpeg((2, 1401)), valid[:50] + b'\\xff\\xd9',
            valid + b'x' * (400 * 1024) + b'\\xff\\xd9'):
    try:
        validate_jpeg(bad)
    except Exception:
        continue
    raise AssertionError('invalid JPEG accepted')
print('validated')
"""]
    else:
        args.append(IMAGE)
    try:
        return subprocess.run(args, input=raw, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, timeout=25, check=False)
    finally:
        subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=10, check=False)

class TestSandbox(unittest.TestCase):
    def test_one_and_three_pages(self):
        for count in (1, 3):
            raw = pdf(count)
            result = invoke(raw)
            self.assertEqual(result.returncode, 0)
            self.assertLess(len(result.stdout), 1700000)
            data = json.loads(result.stdout)
            self.assertEqual(data["version"], 1)
            self.assertEqual(data["inputSha256"], hashlib.sha256(raw).hexdigest())
            self.assertEqual(data["mime"], "image/jpeg")
            # Independently decode and re-encode real worker output in the Node runtime.
            verifier = Path(__file__).with_name("verify_response.cjs")
            checked = subprocess.run(["node", str(verifier), hashlib.sha256(raw).hexdigest()],
                                     input=result.stdout, capture_output=True, timeout=10, check=False)
            self.assertEqual(checked.returncode, 0, checked.stderr.decode("utf-8", "replace"))
            self.assertEqual(checked.stdout.strip(), str(count).encode())
            # A result for a different source must fail closed.
            wrong = subprocess.run(["node", str(verifier), "0" * 64],
                                   input=result.stdout, capture_output=True, timeout=10, check=False)
            self.assertNotEqual(wrong.returncode, 0)
            self.assertEqual(len(data["pages"]), count)
            for encoded in data["pages"]:
                jpg = base64.b64decode(encoded, validate=True)
                self.assertTrue(jpg.startswith(b"\xff\xd8\xff"))
                self.assertTrue(jpg.endswith(b"\xff\xd9"))
                self.assertLessEqual(len(jpg), 400 * 1024)

    def test_independent_jpeg_validation(self):
        result = invoke(b"", validator_tests=True)
        self.assertEqual(result.returncode, 0, result.stderr.decode("utf-8", "replace"))
        self.assertEqual(result.stdout.strip(), b"validated")

    def test_active_pdf_rejected(self):
        result = invoke(pdf(1, javascript=True))
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stdout), {"error": "pdf-rejected"})

    def test_other_active_structures_rejected(self):
        fixtures = (
            pdf(1, catalog_extra=b" /Open#41ction << /S /JavaScript /JS (void 0) >>"),
            pdf(1, page_extra=b" /Annots [<< /Type /Annot /Subtype /Link /Rect [0 0 20 20] /A << /S /URI /URI (https://example.invalid) >> >>]"),
            pdf(1, catalog_extra=b" /Names << /EmbeddedFiles << /Names [(fixture) << /Type /Filespec /F (fixture.txt) >>] >> >>"),
        )
        for raw in fixtures:
            with self.subTest(fixture=fixtures.index(raw)):
                result = invoke(raw)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(json.loads(result.stdout), {"error": "pdf-rejected"})

    def test_invalid_or_over_limit(self):
        for raw in (b"not a pdf", b"%PDF-1.4\n%%EOF", pdf(4), pdf(1) + b"trailing", b"%PDF-" + b"x" * (2 * 1024 * 1024) + b"%%EOF"):
            result = invoke(raw)
            self.assertEqual(result.returncode, 1)
            self.assertEqual(json.loads(result.stdout), {"error": "pdf-rejected"})

if __name__ == "__main__":
    unittest.main()
