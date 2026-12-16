#!/usr/bin/env python3
"""Build a separately labelled European engine-reference snapshot from an EEA final CSV.

The input must be a locally obtained official passenger-car CSV. No network call,
production write or modification of the US snapshot. Never equate registration
year with model year, or infer cylinders, engine codes or vehicle identity.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import tempfile
from decimal import Decimal, InvalidOperation

SOURCE = "https://www.eea.europa.eu/en/datahub/datahubitem-view/fa8b1229-3db6-495d-b18e-9c9b3267c02b/download"
FIELDS = {"make": ("mk", "make"), "model": ("cn", "commercial name"),
          "fuel": ("ft", "fuel type"), "capacity": ("ec (cm3)", "ec", "engine capacity"),
          "power": ("ep (kw)", "ep", "engine power"), "year": ("year", "registration year"),
          "status": ("status",)}
def clean(value):
    return " ".join((value or "").strip().split())
def key(value):
    return clean(value).lower()
def number(value, low, high):
    try:
        n = Decimal(clean(value))
        if n.is_finite() and n == n.to_integral_value() and low <= n <= high:
            return int(n)
    except (InvalidOperation, ValueError):
        pass
    return None
def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b""):
            h.update(chunk)
    return h.hexdigest()
def build(path, expected_sha256, year):
    if not re.fullmatch(r"[a-f0-9]{64}", expected_sha256) or digest(path) != expected_sha256:
        raise ValueError("CSV SHA-256 does not match the recorded source")
    if not 2010 <= year <= 2100:
        raise ValueError("Invalid registration year")
    groups = {}
    count = accepted = 0
    with path.open(encoding="utf-8-sig", newline="") as stream:
        sample = stream.read(16384); stream.seek(0)
        reader = csv.DictReader(stream, dialect=csv.Sniffer().sniff(sample, delimiters=",;\t"))
        headers = {}
        for name in reader.fieldnames or []:
            normalized = key(name)
            if normalized in headers: raise ValueError("Ambiguous CSV headers")
            headers[normalized] = name
        columns = {}
        for field, aliases in FIELDS.items():
            matches = [headers[alias] for alias in aliases if alias in headers]
            if len(matches) != 1: raise ValueError("Missing/ambiguous required field: "+field)
            columns[field] = matches[0]
        for raw in reader:
            count += 1
            if None in raw or any(value is None for value in raw.values()):
                raise ValueError("Malformed CSV row")
            row = {field: clean(raw[column]) for field, column in columns.items()}
            if row["status"].upper() != "F" or number(row["year"], 2010, 2100) != year:
                continue
            make, model, fuel = key(row["make"]), key(row["model"]), key(row["fuel"])
            if any(not value or value in {"null", "unknown", "n/a", "-"} for value in (make, model, fuel)):
                continue
            if len(make)>120 or len(model)>120 or len(fuel)>120:
                continue
            capacity = number(row["capacity"], 1, 12000)
            power = number(row["power"], 1, 2000)
            if capacity is None and power is None:
                continue
            # Missing capacity (e.g. electric) stays null, not an inferred value.
            groups.setdefault((make, model), set()).add((capacity, power, fuel))
            accepted += 1
    if not groups: raise ValueError("No qualifying final records; refuse empty snapshot")
    rows = [{"make": make, "model": model, "variants": [
        {"capacityCm3": cap, "powerKw": power, "fuelSource": fuel}
        for cap, power, fuel in sorted(variants, key=lambda v: (v[0] or 0,v[1] or 0,v[2]))]}
        for (make, model), variants in sorted(groups.items())]
    return {"schemaVersion":1,"source":{"authority":"EEA","url":SOURCE,"sha256":expected_sha256,
            "status":"final","registrationYear":year,"inputRows":count,"acceptedRows":accepted,
            "modelKeys":len(rows),"variants":sum(len(r["variants"]) for r in rows)},"models":rows}
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--registration-year", required=True, type=int)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if args.output.resolve() == args.csv.resolve() or args.output.exists():
        parser.error("Output must be a new file separate from the source and existing snapshots")
    result = build(args.csv, args.sha256, args.registration_year)
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(result,out,ensure_ascii=False,separators=(",",":"));out.write("\n")
    print(json.dumps(result["source"],ensure_ascii=False))
if __name__ == "__main__":
    main()
