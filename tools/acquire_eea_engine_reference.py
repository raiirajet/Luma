#!/usr/bin/env python3
"""Acquire a review-only EEA passenger-car reference via the official Discodata API.

Never modifies tracked client assets, Firebase, or production. The current
final 2024 source is not an immutable database revision: preserve the CSV,
per-response hashes, exact SQL and retrieval time for independent review.
"""
import argparse
import csv
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from generate_eea_engine_reference import build, digest

ENDPOINT = "https://discodata.eea.europa.eu/sql"
METADATA = "https://sdi.eea.europa.eu/catalogue/srv/api/records/5018ec17-2348-4c92-8761-6f2377bbd1c0?language=eng"
YEAR = 2024
PAGE_SIZE = 500
MAX_ROWS = 100000
MAX_RESPONSE = 4 * 1024 * 1024
RETRY_DELAYS = (10, 30, 60, 120)
COLUMNS = ("make", "model", "fuel", "capacity", "power", "year", "status")
CSV_HEADERS = ("Mk", "Cn", "Ft", "ec (cm3)", "ep (KW)", "year", "Status")
SELECT = ("SELECT DISTINCT [Mk] AS make, [Cn] AS model, [Ft] AS fuel, "
          "[ec (cm3)] AS capacity, [ep (KW)] AS power, [year] AS year, [status] AS status "
          "FROM [CO2Emission].[latest].[co2cars_2024Fv30] "
          "WHERE [year] = 2024 AND [status] = 'F' "
          "AND [Mk] IS NOT NULL AND [Cn] IS NOT NULL AND [Ft] IS NOT NULL")
QUERY = SELECT + " ORDER BY make, model, fuel, capacity, power, year, status"
COUNT = "SELECT COUNT(*) AS total FROM (" + SELECT + ") AS variants"

def retry_delay(header, fallback, now=None):
    """Respect the server's Retry-After; stop rather than retry too early."""
    if header is None:
        return fallback
    try:
        seconds = int(header)
    except (ValueError, TypeError):
        try:
            date = parsedate_to_datetime(header)
            if date.tzinfo is None:
                return fallback
            seconds = (date - (now or datetime.now(timezone.utc))).total_seconds()
        except (ValueError, TypeError, OverflowError):
            return fallback
    if seconds > 120:
        raise RuntimeError("EEA requested a longer pause; retry this QA later")
    return max(fallback, seconds)

def request_page(query, page, size):
    url = ENDPOINT + "?" + urlencode({"query": query, "p": page, "nrOfHits": size})
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "Limba-EEA-reference-QA/1"})
    for attempt in range(len(RETRY_DELAYS) + 1):
        try:
            with urlopen(request, timeout=45) as response:
                final = urlsplit(response.geturl())
                if final.scheme != "https" or final.hostname != "discodata.eea.europa.eu":
                    raise ValueError("Unexpected API response origin")
                raw = response.read(MAX_RESPONSE + 1)
            break
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == len(RETRY_DELAYS):
                raise
            delay = retry_delay(error.headers.get("Retry-After") if error.headers else None, RETRY_DELAYS[attempt])
            print(f"EEA HTTP {error.code}, page {page}, retry in {delay:g}s", flush=True)
        except (URLError, TimeoutError):
            if attempt == len(RETRY_DELAYS):
                raise
            delay = RETRY_DELAYS[attempt]
            print(f"EEA transport unavailable, page {page}, retry in {delay:g}s", flush=True)
        time.sleep(delay)
    if len(raw) > MAX_RESPONSE:
        raise ValueError("Oversized API response")
    payload = json.loads(raw)
    if not isinstance(payload, dict) or payload.get("errors") or not isinstance(payload.get("results"), list):
        raise ValueError("Invalid Discodata response")
    return payload["results"], hashlib.sha256(raw).hexdigest()

def read_count(fetch):
    rows, sha = fetch(COUNT, 1, 1)
    if len(rows) != 1 or not isinstance(rows[0], dict):
        raise ValueError("Invalid count response")
    count = rows[0].get("total")
    if type(count) is not int or not 1 <= count <= MAX_ROWS:
        raise ValueError("Unexpected count; refuse truncated or empty acquisition")
    return count, sha

def acquire(output, fetch=request_page):
    if output.exists():
        raise ValueError("Output must be a new directory")
    output.parent.mkdir(parents=True, exist_ok=True)
    count, count_hash = read_count(fetch)
    seen = set()
    pages = []
    # Keep incomplete downloads out of the final output directory.
    with tempfile.TemporaryDirectory(prefix="eea-", dir=output.parent) as temp:
        work = Path(temp) / "candidate"
        work.mkdir()
        csv_path = work / "eea-final-2024-distinct.csv"
        with csv_path.open("w", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(CSV_HEADERS)
            for page in range(1, (count + PAGE_SIZE - 1) // PAGE_SIZE + 1):
                rows, sha = fetch(QUERY, page, PAGE_SIZE)
                expected = min(PAGE_SIZE, count - len(seen))
                if len(rows) != expected:
                    raise ValueError("Incomplete or unexpectedly sized page")
                for row in rows:
                    if not isinstance(row, dict) or set(row) != set(COLUMNS):
                        raise ValueError("Unexpected response columns")
                    values = tuple(row[key] for key in COLUMNS)
                    if any(value is not None and type(value) not in (str, int, float) for value in values):
                        raise ValueError("Invalid scalar")
                    if str(row["year"]) != str(YEAR) or row["status"] != "F":
                        raise ValueError("Non-final or wrong-year data")
                    if values in seen:
                        raise ValueError("Duplicate row across API pages")
                    seen.add(values)
                    writer.writerow(values)
                pages.append({"page": page, "rows": len(rows), "responseSha256": sha})
        extra, extra_hash = fetch(QUERY, len(pages) + 1, PAGE_SIZE)
        after, after_hash = read_count(fetch)
        if extra or count != after or len(seen) != count:
            raise ValueError("Pagination/count changed; no candidate produced")
        csv_hash = digest(csv_path)
        snapshot = build(csv_path, csv_hash, YEAR)
        manifest = {
            "authority": "EEA", "metadata": METADATA, "endpoint": ENDPOINT,
            "license": "CC-BY-4.0", "copyrightHolder": "Directorate-General for Climate Action (DG-CLIMA)",
            "query": QUERY, "countQuery": COUNT, "registrationYear": YEAR,
            "retrievedAt": datetime.now(timezone.utc).isoformat(),
            "rowMeaning": "distinct projected configurations, not registrations",
            "distinctRows": count, "countResponseSha256": count_hash,
            "countAfterResponseSha256": after_hash, "emptyPageResponseSha256": extra_hash,
            "pages": pages, "csvSha256": csv_hash,
        }
        manifest_path = work / "provenance.json"
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        snapshot["source"].update({
            "url": METADATA, "apiEndpoint": ENDPOINT, "query": QUERY,
            "license": manifest["license"], "copyrightHolder": manifest["copyrightHolder"],
            "retrievedAt": manifest["retrievedAt"], "provenanceSha256": digest(manifest_path),
            "inputMeaning": manifest["rowMeaning"],
        })
        (work / "eea-engine-reference.json").write_text(
            json.dumps(snapshot, ensure_ascii=True, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")
        if output.exists():
            raise ValueError("Output already exists")
        work.rename(output)
    return snapshot["source"]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    print(json.dumps(acquire(args.output), ensure_ascii=False))

if __name__ == "__main__":
    main()
