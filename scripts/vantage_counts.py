"""Compare the freshly rebuilt candidates.json against the committed baseline.

Prints key=value lines (for $GITHUB_OUTPUT) and writes vantage-table.md:
  blocked_new / blocked_old  rows classed inconclusive_blocked
  table_md                   markdown table of status classes, before vs after

A nonzero blocked count means rows the CI vantage could not verify. They are
only trustworthy if the stage-2 residential re-check ran (see refresh.yml).
"""

import json
import subprocess
import sys
from pathlib import Path


def count(blob: str) -> dict:
    counts: dict = {}
    for cand in json.loads(blob):
        for w in cand["websites"]:
            a = w.get("audit") or {}
            cls = a.get("statusClass") or "other"
            counts[cls] = counts.get(cls, 0) + 1
            counts["total"] = counts.get("total", 0) + 1
            if a.get("redirected"):
                counts["redirected"] = counts.get("redirected", 0) + 1
    return counts


def main() -> int:
    new = count(Path("frontend/src/data/candidates.json").read_text())
    try:
        old_blob = subprocess.run(
            ["git", "show", "HEAD:frontend/src/data/candidates.json"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        old = count(old_blob)
    except subprocess.CalledProcessError:
        old = None

    print(f"blocked_new={new.get('inconclusive_blocked', 0)}")
    print(f"blocked_old={(old or {}).get('inconclusive_blocked', 0)}")

    lines = ["| class | before | after |", "|---|---|---|"]
    keys = sorted((set(new) | (set(old) if old else set())) - {"total", "redirected"})
    for k in keys:
        before = old.get(k, 0) if old else "—"
        lines.append(f"| {k} | {before} | {new.get(k, 0)} |")
    lines.append(f"| total | {old.get('total', 0) if old else '—'} | {new.get('total', 0)} |")
    Path("vantage-table.md").write_text("\n".join(lines) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
