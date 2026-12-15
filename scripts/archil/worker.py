#!/usr/bin/env python3
"""Archil shard worker for Civicord evidence refreshes.

Runs inside a serverless Archil exec microVM with the shared disk mounted at
/mnt/archil. Input is a JSONL shard of unique URLs; output is one JSONL evidence
record per URL plus normalized page text under the shard's pages/ directory.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
import traceback
from pathlib import Path

# The orchestrator uploads src/civicord/*.py under a run-specific object prefix.
# Inserting it here makes the worker robust even when PYTHONPATH is lost through
# a shell wrapper.
for source_path in (os.environ.get("CIVICORD_SRC"), "/mnt/archil/civicord-src"):
    if source_path:
        sys.path.insert(0, source_path)


def utc_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def read_jsonl(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def write_rows(
    output_path: Path,
    pages_dir: Path,
    shard_path: Path,
    targets_input: list[dict],
    results: list,
    started_at: str,
    result_to_row,
) -> int:
    rows_written = 0
    with open(output_path, "w", encoding="utf-8") as f:
        for target, result in zip(targets_input, results):
            row = result_to_row(result)
            page_text = ""
            if result.file:
                try:
                    # Manifest file paths are relative to the shard output directory
                    # (pages/<n>.txt), not to pages_dir itself.
                    page_text = (pages_dir.parent / result.file).read_text(encoding="utf-8").lower()
                except OSError:
                    page_text = ""
            subject_name_checks = []
            for subject in target.get("subjects", []):
                surname = (subject.get("person_name", "").split() or [""])[-1].lower()
                subject_name_checks.append(
                    {
                        "person_id": subject.get("person_id", ""),
                        "name_found": (surname in page_text) if surname and page_text else None,
                    }
                )
            row.update(
                {
                    "subjects": target.get("subjects", []),
                    "subject_name_checks": subject_name_checks,
                    "subject_count": len(target.get("subjects", [])),
                    "url_sha256": target.get("url_sha256", ""),
                    "host": target.get("host", ""),
                    "shard": shard_path.name.replace(".jsonl", ""),
                    "worker_started_at": started_at,
                    "worker_finished_at": utc_now(),
                }
            )
            f.write(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n")
            rows_written += 1
    return rows_written


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--shard", required=True, help="Shard input JSONL path on the mounted disk")
    parser.add_argument("--output", required=True, help="Result JSONL path on the mounted disk")
    parser.add_argument("--pages-dir", required=True, help="Directory for normalized page text")
    parser.add_argument("--checked-at", required=True, help="Run date, YYYY-MM-DD")
    parser.add_argument("--concurrency", type=int, default=5)
    parser.add_argument("--timeout", type=float, default=12.0)
    return parser.parse_args()


async def run(args: argparse.Namespace) -> dict:
    from civicord.recrawl import PROTOCOL_VERSION, result_to_row, run_recrawl

    shard_path = Path(args.shard)
    output_path = Path(args.output)
    pages_dir = Path(args.pages_dir)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    pages_dir.mkdir(parents=True, exist_ok=True)

    targets_input = read_jsonl(shard_path)
    started_at = utc_now()
    crawl_targets = []
    for target in targets_input:
        subjects = target.get("subjects") or [{}]
        first = subjects[0]
        crawl_targets.append(
            (target["url"], str(first.get("person_id", "")), first.get("person_name", ""))
        )

    results = await run_recrawl(
        crawl_targets,
        args.checked_at,
        pages_dir,
        concurrency=args.concurrency,
        timeout=args.timeout,
    )
    rows_written = await asyncio.to_thread(
        write_rows,
        output_path,
        pages_dir,
        shard_path,
        targets_input,
        results,
        started_at,
        result_to_row,
    )

    return {
        "ok": True,
        "protocol": PROTOCOL_VERSION,
        "shard": shard_path.name,
        "targets": len(targets_input),
        "rows_written": rows_written,
        "started_at": started_at,
        "finished_at": utc_now(),
    }


def main() -> int:
    args = parse_args()
    output_path = Path(args.output)
    try:
        summary = asyncio.run(run(args))
        print(json.dumps(summary, sort_keys=True))
        return 0
    except Exception as exc:  # noqa: BLE001 — worker boundary: record failure as an artifact
        output_path.parent.mkdir(parents=True, exist_ok=True)
        error = {
            "ok": False,
            "error": f"{type(exc).__name__}: {exc}",
            "traceback": traceback.format_exc()[-4000:],
            "shard": Path(args.shard).name,
            "finished_at": utc_now(),
        }
        error_path = output_path.with_suffix(".worker-error.json")
        error_path.write_text(json.dumps(error, indent=2, sort_keys=True), encoding="utf-8")
        print(json.dumps(error, sort_keys=True), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
