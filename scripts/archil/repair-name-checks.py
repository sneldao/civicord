#!/usr/bin/env python3
"""Repair subject-level surname checks in an existing Archil refresh run.

This reads only artifacts already on the shared disk. It does not refetch any
campaign website: the normalized page text written by the original worker is
the evidence input.
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path


def utc_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def checks_for(row: dict, shard_dir: Path) -> list[dict]:
    page_text = ""
    if row.get("file"):
        try:
            page_text = (shard_dir / row["file"]).read_text(encoding="utf-8").lower()
        except OSError:
            page_text = ""
    checks = []
    for subject in row.get("subjects", []):
        surname = (subject.get("person_name", "").split() or [""])[-1].lower()
        checks.append(
            {
                "person_id": subject.get("person_id", ""),
                "name_found": (surname in page_text) if surname and page_text else None,
            }
        )
    return checks


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-root", required=True)
    args = parser.parse_args()
    root = Path(args.output_root)
    files = sorted(root.glob("shard-*/*.results.jsonl"))
    rows_seen = 0
    rows_changed = 0
    for path in files:
        rows = []
        changed_in_file = 0
        with open(path, encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                row = json.loads(line)
                rows_seen += 1
                repaired = checks_for(row, path.parent)
                if repaired != row.get("subject_name_checks"):
                    row["subject_name_checks"] = repaired
                    row["subject_name_checks_repaired_at"] = utc_now()
                    rows_changed += 1
                    changed_in_file += 1
                rows.append(row)
        if changed_in_file:
            with open(path, "w", encoding="utf-8") as f:
                for row in rows:
                    f.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")
    print(
        json.dumps(
            {"ok": True, "files": len(files), "rows_seen": rows_seen, "rows_changed": rows_changed},
            sort_keys=True,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
