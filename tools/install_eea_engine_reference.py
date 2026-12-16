#!/usr/bin/env python3
"""Install the same reviewed official EEA snapshot on web and Android, without deployment."""
import argparse
import json
from pathlib import Path
from generate_eea_engine_reference import build, digest

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    parser.add_argument("--sha256",required=True)
    parser.add_argument("--registration-year",required=True,type=int)
    parser.add_argument("--provenance",type=Path,help="Reviewed acquisition provenance.json")
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    args=parser.parse_args()
    snapshot=build(args.csv,args.sha256,args.registration_year)
    if args.provenance:
        manifest=json.loads(args.provenance.read_text(encoding="utf-8"))
        from acquire_eea_engine_reference import ENDPOINT, METADATA, QUERY, YEAR
        if (manifest.get("authority")!="EEA" or manifest.get("endpoint")!=ENDPOINT
                or manifest.get("metadata")!=METADATA or manifest.get("query")!=QUERY
                or manifest.get("registrationYear")!=YEAR or args.registration_year!=YEAR
                or manifest.get("csvSha256")!=args.sha256
                or manifest.get("distinctRows")!=snapshot["source"]["inputRows"]
                or not isinstance(manifest.get("retrievedAt"),str)):
            parser.error("Provenance does not match the reviewed source CSV")
        snapshot["source"].update({
            "url":METADATA,"apiEndpoint":ENDPOINT,"query":QUERY,
            "license":"CC-BY-4.0","copyrightHolder":"Directorate-General for Climate Action (DG-CLIMA)",
            "retrievedAt":manifest["retrievedAt"],"provenanceSha256":digest(args.provenance),
            "inputMeaning":"distinct projected configurations, not registrations",
        })
    web=args.root/"eea-engine-reference.js"
    native=args.root/"android/app/src/main/assets/eea-engine-reference.json"
    old=web.read_text(encoding="utf-8")
    marker="export const EEA_ENGINE_SNAPSHOT=null;"
    if old.count(marker)!=1 or native.exists():
        parser.error("Existing snapshot detected; explicit reviewed replacement required")
    data=json.dumps(snapshot,ensure_ascii=True,separators=(",",":"),allow_nan=False)
    # JSON string literal plus JSON.parse avoids JavaScript object-literal special keys.
    replacement="export const EEA_ENGINE_SNAPSHOT=JSON.parse("+json.dumps(data,ensure_ascii=True)+");"
    native.write_text(data+"\n",encoding="utf-8")
    try:
        web.write_text(old.replace(marker,replacement),encoding="utf-8")
    except Exception:
        native.unlink(missing_ok=True)
        raise
    print(json.dumps(snapshot["source"],ensure_ascii=False))
    print("Review both files, verify source provenance and run QA before committing.")
if __name__=="__main__":
    main()
