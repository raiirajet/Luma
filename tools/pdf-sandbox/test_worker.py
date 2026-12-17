"""Only synthetic data; container isolation is mandatory for this QA."""
import base64
import json
import os
import subprocess
import unittest

IMAGE = "limba-pdf-qa:local"

def pdf(pages):
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>"]
    kids = b" ".join(f"{3 + i} 0 R".encode() for i in range(pages))
    objects.append(b"<< /Type /Pages /Count " + str(pages).encode() + b" /Kids [" + kids + b"] >>")
    for _ in range(pages):
        objects.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 600] /Resources << >> /Contents {3 + pages} 0 R >>".encode())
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

def invoke(raw):
    # No host mounts, network, secrets, Docker socket or cloud identities.
    # Unique name enables forced cleanup even if the client times out.
    import uuid
    name = "limba-pdf-qa-" + uuid.uuid4().hex
    args = ["docker", "run", "--rm", "--name", name, "-i", "--network", "none",
            "--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=32m,mode=1777",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
            "--pids-limit", "32", "--memory", "256m", "--memory-swap", "256m",
            "--cpus", "1", "--user", "65532:65532", "--log-driver", "none",
            IMAGE]
    try:
        return subprocess.run(args, input=raw, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, timeout=25, check=False)
    finally:
        subprocess.run(["docker", "rm", "-f", name], stdout=subprocess.DEVNULL,
                       stderr=subprocess.DEVNULL, timeout=10, check=False)

class TestSandbox(unittest.TestCase):
    def test_one_and_three_pages(self):
        for count in (1, 3):
            result = invoke(pdf(count))
            self.assertEqual(result.returncode, 0)
            self.assertLess(len(result.stdout), 1700000)
            data = json.loads(result.stdout)
            self.assertEqual(data["mime"], "image/jpeg")
            self.assertEqual(len(data["pages"]), count)
            for encoded in data["pages"]:
                jpg = base64.b64decode(encoded, validate=True)
                self.assertTrue(jpg.startswith(b"\xff\xd8\xff"))
                self.assertTrue(jpg.endswith(b"\xff\xd9"))
                self.assertLessEqual(len(jpg), 400 * 1024)

    def test_invalid_or_over_limit(self):
        for raw in (b"not a pdf", b"%PDF-1.4\n%%EOF", pdf(4), pdf(1) + b"trailing", b"%PDF-" + b"x" * (2 * 1024 * 1024) + b"%%EOF"):
            result = invoke(raw)
            self.assertEqual(result.returncode, 1)
            self.assertEqual(json.loads(result.stdout), {"error": "pdf-rejected"})

if __name__ == "__main__":
    unittest.main()
