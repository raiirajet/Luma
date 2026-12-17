"""Offline QA-only rasterizer. Do not expose to Firebase, HTTP or real documents."""
import base64
import hashlib
import json
from io import BytesIO
from pathlib import Path
import re
import resource
import subprocess
import sys
import tempfile

from PIL import Image

MAX_INPUT = 2 * 1024 * 1024
MAX_PAGES = 3
MAX_PAGE_BYTES = 400 * 1024
MAX_EDGE = 1400

MAX_PARSER_OUTPUT = 64 * 1024
MAX_CHILD_FILE = 2 * 1024 * 1024

def child_limits():
    # Linux, single-threaded QA worker. Limit each file written by a parser.
    resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_CHILD_FILE, MAX_CHILD_FILE))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

def run(args, timeout):
    # No shell, caller-controlled options or returned diagnostics.
    # Keep parser stdout off the heap until its size is checked; discard stderr.
    with tempfile.TemporaryFile(dir="/tmp") as output:
        subprocess.run(args, stdin=subprocess.DEVNULL, stdout=output,
                       stderr=subprocess.DEVNULL, timeout=timeout, check=True,
                       preexec_fn=child_limits,
                       env={"PATH": "/usr/bin:/bin", "HOME": "/tmp", "LC_ALL": "C"})
        if output.tell() > MAX_PARSER_OUTPUT:
            raise ValueError("parser output")
        output.seek(0)
        return output.read(MAX_PARSER_OUTPUT + 1)

def validate_jpeg(jpg):
    # Decode independently from Poppler's renderer, inside the same QA sandbox.
    # Check dimensions before pixel allocation; verify and fully decode.
    if not 5 <= len(jpg) <= MAX_PAGE_BYTES or not jpg.startswith(b"\xff\xd8\xff") or not jpg.endswith(b"\xff\xd9"):
        raise ValueError("jpeg")
    with Image.open(BytesIO(jpg), formats=["JPEG"]) as image:
        width, height = image.size
        if not (1 <= width <= MAX_EDGE and 1 <= height <= MAX_EDGE) or image.mode not in ("RGB", "L"):
            raise ValueError("jpeg geometry")
        image.verify()
    with Image.open(BytesIO(jpg), formats=["JPEG"]) as image:
        image.load()

# qpdf parses PDF object dictionaries (including compressed object streams).
# Reject reported active structures, not merely the literal bytes in the source.
FORBIDDEN_NAMES = frozenset({
    "/JS", "/JavaScript", "/OpenAction", "/AA", "/AcroForm", "/XFA",
    "/Launch", "/RichMedia", "/EmbeddedFiles", "/EmbeddedFile", "/Filespec",
    "/GoToR", "/GoToE", "/SubmitForm", "/ImportData", "/Rendition", "/Movie", "/Sound",
    "/Annots", "/URI", "/Action", "/Named", "/GoTo", "/Collection", "/3D", "/Encrypt"
})

def require_passive_structure(source):
    parsed = json.loads(run(["/usr/bin/qpdf", "--json", "--json-stream-data=none",
                             str(source)], 4))
    if not isinstance(parsed, dict) or not isinstance(parsed.get("qpdf"), list) or len(parsed["qpdf"]) < 2:
        raise ValueError("structure")
    pages = parsed.get("pages")
    if not isinstance(pages, list) or not 1 <= len(pages) <= MAX_PAGES:
        raise ValueError("structure page count")
    todo = [parsed]
    while todo:
        value = todo.pop()
        if isinstance(value, dict):
            if any(key in FORBIDDEN_NAMES for key in value):
                raise ValueError("active structure")
            todo.extend(value.values())
        elif isinstance(value, list):
            todo.extend(value)
        elif isinstance(value, str) and value in FORBIDDEN_NAMES:
            raise ValueError("active structure")
    return len(pages)

def raster(raw):
    if not raw.startswith(b"%PDF-") or len(raw) > MAX_INPUT or not raw.rstrip().endswith(b"%%EOF"):
        raise ValueError("input")
    with tempfile.TemporaryDirectory(dir="/tmp", prefix="limba-pdf-") as tmp:
        root = Path(tmp)
        source = root / "input.pdf"
        source.write_bytes(raw)
        structural_count = require_passive_structure(source)
        info = run(["/usr/bin/pdfinfo", str(source)], 4).decode("utf-8", "replace")
        pages = re.findall(r"^Pages:\s*(\d+)\s*$", info, re.M)
        encrypted = re.findall(r"^Encrypted:\s*(\S+)", info, re.M)
        if len(pages) != 1 or len(encrypted) != 1 or encrypted[0] != "no" or not 1 <= int(pages[0]) <= MAX_PAGES:
            raise ValueError("metadata")
        # Restrictive QA policy, not a complete active-content detector.
        forms = re.findall(r"^Form:\s*(\S+)\s*$", info, re.M)
        javascript = re.findall(r"^JavaScript:\s*(\S+)\s*$", info, re.M)
        if forms != ["none"] or javascript != ["no"]:
            raise ValueError("active content")
        count = int(pages[0])
        if count != structural_count:
            raise ValueError("parser disagreement")
        # Render one extra page (if present) to verify count; fixed output dimensions.
        run(["/usr/bin/pdftoppm", "-f", "1", "-l", str(MAX_PAGES + 1),
             "-scale-to", str(MAX_EDGE), "-jpeg", "-jpegopt", "quality=75",
             str(source), str(root / "page")], 10)
        outputs = sorted(root.glob("page-*.jpg"))
        if len(outputs) != count:
            raise ValueError("page count")
        result = []
        for n, path in enumerate(outputs, 1):
            if path.name != f"page-{n}.jpg" or path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_PAGE_BYTES:
                raise ValueError("output")
            jpg = path.read_bytes()
            validate_jpeg(jpg)
            result.append(base64.b64encode(jpg).decode("ascii"))
        return {"version": 1, "inputSha256": hashlib.sha256(raw).hexdigest(), "mime": "image/jpeg", "pages": result}

def main():
    try:
        raw = sys.stdin.buffer.read(MAX_INPUT + 1)
        print(json.dumps(raster(raw), separators=(",", ":")))
    except Exception:
        # No parser details, PDF bytes, paths or metadata in logs.
        print('{"error":"pdf-rejected"}')
        return 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
