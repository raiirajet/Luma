#!/usr/bin/env python3
"""Prepare a review-only EEA 2024 final CSV candidate from the official viewer.

Obtain the full export in a normal browser, with only year=2024 and status=Final
selected. Record its result-row count and SHA-256. This validates bytes and
consistency, not remote authenticity: the human source review remains required.
No raw rows or identifiers (e.g. VIN) are written to the output or repository.
"""
import argparse
import csv
from datetime import datetime
import json
from pathlib import Path
import re
import tempfile

from acquire_eea_engine_reference import METADATA, YEAR, CSV_HEADERS, MAX_ROWS
from generate_eea_engine_reference import FIELDS, build, clean, digest, key

VIEWER = "https://co2cars.apps.eea.europa.eu/"
MAX_SOURCE_ROWS = 20_000_000
MAX_SOURCE_BYTES = 8 * 1024**3

def prepare(source, output, source_sha256, expected_rows, retrieved_at):
    if output.exists() or not re.fullmatch(r"[a-f0-9]{64}", source_sha256):
        raise ValueError("New output directory and recorded SHA-256 required")
    if type(expected_rows) is not int or not 1 <= expected_rows <= MAX_SOURCE_ROWS:
        raise ValueError("Record the complete viewer result-row count")
    timestamp = datetime.fromisoformat(retrieved_at)
    if timestamp.tzinfo is None:
        raise ValueError("Retrieval timestamp must include timezone")
    if not source.is_file() or source.stat().st_size > MAX_SOURCE_BYTES or digest(source) != source_sha256:
        raise ValueError("Source file missing, oversized or hash mismatch")
    projected = set()
    count = 0
    aliases = {**FIELDS, "status": ("status", "scstatus", "dataset status")}
    with source.open(encoding="utf-8-sig", newline="") as stream:
        sample = stream.read(16384)
        stream.seek(0)
        reader = csv.DictReader(stream, dialect=csv.Sniffer().sniff(sample, delimiters=",;\t"))
        headers = {}
        for name in reader.fieldnames or []:
            name_key = key(name)
            if name_key in headers:
                raise ValueError("Ambiguous CSV headers")
            headers[name_key] = name
        columns = {}
        for field, names in aliases.items():
            matches = [headers[name] for name in names if name in headers]
            if len(matches) != 1:
                raise ValueError("Missing or ambiguous column: " + field)
            columns[field] = matches[0]
        for raw in reader:
            count += 1
            if count > expected_rows or None in raw or any(value is None for value in raw.values()):
                raise ValueError("Malformed or oversized export")
            row = {field: clean(raw[column]) for field, column in columns.items()}
            if row["year"] != str(YEAR) or row["status"].lower() not in ("f", "final"):
                raise ValueError("Unexpected registration year or provisional row")
            projected.add(tuple(row[field] for field in ("make", "model", "fuel", "capacity", "power")) + (str(YEAR), "F"))
            if len(projected) > MAX_ROWS:
                raise ValueError("Too many projected configurations")
    if count != expected_rows or digest(source) != source_sha256:
        raise ValueError("Export incomplete or source changed")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="eea-viewer-", dir=output.parent) as tmp:
        work = Path(tmp) / "candidate"
        work.mkdir()
        csv_path = work / "eea-final-2024-distinct.csv"
        with csv_path.open("w", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(CSV_HEADERS)
            writer.writerows(sorted(projected))
        sha = digest(csv_path)
        snapshot = build(csv_path, sha, YEAR)
        manifest = {
            "authority": "EEA", "metadata": METADATA, "endpoint": VIEWER,
            "method": "reviewed-viewer-csv", "selection": {"year": YEAR, "status": "Final"},
            "registrationYear": YEAR, "retrievedAt": timestamp.isoformat(),
            "sourceCsvSha256": source_sha256, "sourceRows": count,
            "viewerExpectedRows": expected_rows, "distinctRows": len(projected),
            "csvSha256": sha, "rowMeaning": "distinct projected configurations, not registrations",
            "license": "CC-BY-4.0", "copyrightHolder": "Directorate-General for Climate Action (DG-CLIMA)",
            "sourceReviewRequired": True,
        }
        manifest_path = work / "provenance.json"
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        snapshot["source"].update({"url": METADATA, "viewer": VIEWER, "sourceCsvSha256": source_sha256,
            "retrievedAt": manifest["retrievedAt"], "provenanceSha256": digest(manifest_path),
            "license": manifest["license"], "copyrightHolder": manifest["copyrightHolder"],
            "inputMeaning": manifest["rowMeaning"]})
        (work / "eea-engine-reference.json").write_text(json.dumps(snapshot, ensure_ascii=True,
            separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
        if output.exists():
            raise ValueError("Output already exists")
        work.rename(output)
    return manifest

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--expected-rows", type=int, required=True)
    parser.add_argument("--retrieved-at", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(prepare(args.csv, args.output, args.sha256, args.expected_rows, args.retrieved_at)))

if __name__ == "__main__":
    main()
