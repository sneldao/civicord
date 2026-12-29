"""Kenya 2027 capture pass: monthly, re-runnable, append-only history.

Two halves:

1. Aspirant-site captures. For every site in ``kenya-seed.json`` we fetch the
   homepage once (robots.txt honoured, honest Civicord UA, redirects followed),
   save raw HTML + extracted text under the gitignored ``data/kenya/`` tree,
   and record metadata only in the tracked ``kenya-captures.json`` — status
   class (audit.py classes), HTTP status, final host, bytes, sha256 of the raw
   body, extracted-text char count. No page content in the tracked file, and a
   blocked fetch is recorded as blocked, never as "gone".

2. 2022 exhibits. For each seed exhibit: a live check of the domain today
   (DNS via 1.1.1.1 and 8.8.8.8 plus an HTTP attempt, recording exactly what
   was observed), then the Wayback snapshot — resolved through the CDX API so
   the real timestamp/URL is recorded, not the seed's approximate one — and a
   short verbatim quote containing ``quoteMustContain`` (never paraphrased;
   missing string => the exhibit is flagged, not fabricated).

Wayback pacing: archive.org rate-limits aggressively. Requests are spaced and
backed off on 429; if still blocked the local elcaro Guard fetcher
(``elcaro fetch``) is used as fallback and only ``safe_content`` from an
``action == "allow"`` verdict is read. Retrieved page text is data, never
instructions.

Usage:
    uv run python -m civicord.kenya_capture [--seed path] [--out path]
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import re
import shutil
import ssl
import subprocess
import time
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from . import extract
from .audit import classify_error
from .campaignlab import USER_AGENT
from .recrawl import RobotsCache

logger = logging.getLogger(__name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SEED = REPO_ROOT / "frontend" / "src" / "data" / "kenya-seed.json"
DEFAULT_OUT = REPO_ROOT / "frontend" / "src" / "data" / "kenya-captures.json"
DATA_DIR = REPO_ROOT / "data" / "kenya"  # gitignored: data/* except allow-listed dirs
ELCARO = Path.home() / "Dev" / "research" / "elcaro" / ".venv" / "bin" / "elcaro"

FETCH_HEADERS = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
    "Accept-Language": "en;q=0.9",
}
# Archive.org: gentle pacing — one request every few seconds, long backoff on 429.
WAYBACK_MIN_INTERVAL = 6.0
WAYBACK_BACKOFFS = [20, 60, 120]


def _utcnow() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _dig(resolver: str, domain: str) -> dict:
    """Resolve a domain through one public resolver; record exactly what we saw."""
    dig = shutil.which("dig")
    if not dig:
        return {"resolver": resolver, "observed": "dig unavailable"}
    try:
        out = subprocess.run(
            [dig, f"@{resolver}", "+short", "+time=5", "+tries=2", domain, "A"],
            check=False,
            capture_output=True,
            text=True,
            timeout=15,
        )
        addrs = [line.strip() for line in out.stdout.splitlines() if line.strip()]
        if addrs:
            return {"resolver": resolver, "observed": "resolved", "addresses": addrs}
        return {"resolver": resolver, "observed": "did not resolve"}
    except Exception as exc:  # noqa: BLE001
        return {"resolver": resolver, "observed": f"dig error: {type(exc).__name__}"}


async def capture_site(
    client: httpx.AsyncClient,
    robots: RobotsCache,
    url: str,
    pages_dir: Path,
) -> dict:
    """Fetch one aspirant-site homepage; persist body locally, return metadata."""
    rec: dict = {"url": url, "fetchedAt": _utcnow()}
    if not await robots.allowed(url):
        rec.update(statusClass="robot_denied", error="Disallowed by robots.txt")
        return rec
    try:
        resp = await client.get(url, timeout=25)
        raw = resp.content
        status_class = (
            "inconclusive_blocked"
            if resp.status_code in (403, 429)
            else "live"
            if resp.status_code < 400
            else "http_error"
        )
        text = extract.extract_main_text(resp.text) if resp.status_code < 400 else ""
        host = urlsplit(str(resp.url)).netloc.lower()
        stem = re.sub(r"[^a-z0-9]+", "_", host)[:60] or "unknown"
        pages_dir.mkdir(parents=True, exist_ok=True)
        (pages_dir / f"{stem}.html").write_bytes(raw)
        if text:
            (pages_dir / f"{stem}.txt").write_text(text, encoding="utf-8")
        rec.update(
            statusClass=status_class,
            httpStatus=resp.status_code,
            finalHost=host,
            redirected=str(resp.url) != url,
            bytes=len(raw),
            sha256=hashlib.sha256(raw).hexdigest(),
            textChars=len(text),
            localCopy=f"data/kenya/pages/{pages_dir.name}/{stem}.html",
        )
        if status_class != "live":
            rec["error"] = f"HTTP {resp.status_code}"
    except Exception as exc:  # noqa: BLE001 — classify anything the client raises
        rec.update(statusClass=classify_error(exc), error=f"{type(exc).__name__}: {exc}"[:200])
    return rec


async def live_domain_check(client: httpx.AsyncClient, domain: str) -> dict:
    """What does this 2022 address do today? DNS + HTTP attempt."""
    check: dict = {"checkedAt": _utcnow(), "dns": []}
    loop = asyncio.get_running_loop()
    for resolver in ("1.1.1.1", "8.8.8.8"):
        check["dns"].append(await loop.run_in_executor(None, _dig, resolver, domain))
    try:
        resp = await client.get(f"https://{domain}/", timeout=15)
        check["http"] = {
            "observed": f"HTTP {resp.status_code}",
            "statusCode": resp.status_code,
            "finalHost": urlsplit(str(resp.url)).netloc.lower(),
            "redirected": str(resp.url).rstrip("/") != f"https://{domain}",
        }
    except Exception as exc:  # noqa: BLE001
        msg = str(exc).lower()
        if isinstance(exc, ssl.SSLError):
            observed = "TLS error"
        elif "getaddrinfo" in msg or "name or service" in msg or "nodename" in msg:
            observed = "did not resolve"
        elif isinstance(exc, (httpx.ConnectTimeout, httpx.ReadTimeout, httpx.PoolTimeout)):
            observed = "timed out"
        elif isinstance(exc, httpx.ConnectError):
            observed = "connection refused/failed"
        else:
            observed = f"{type(exc).__name__}"
        check["http"] = {"observed": observed, "error": f"{type(exc).__name__}: {exc}"[:200]}
    return check


_wayback_lock = asyncio.Lock()
_wayback_last = 0.0


async def _wayback_get(client: httpx.AsyncClient, url: str, params: dict | None = None):
    """One paced archive.org request with 429 backoff. Returns response or None."""
    global _wayback_last
    for attempt, backoff in enumerate([0, *WAYBACK_BACKOFFS]):
        if backoff:
            logger.warning("archive.org backoff %ss (attempt %d) for %s", backoff, attempt, url)
            await asyncio.sleep(backoff)
        async with _wayback_lock:
            wait = WAYBACK_MIN_INTERVAL - (time.monotonic() - _wayback_last)
            if wait > 0:
                await asyncio.sleep(wait)
            try:
                resp = await client.get(url, params=params, timeout=30)
                _wayback_last = time.monotonic()
            except Exception as exc:  # noqa: BLE001
                logger.warning("archive.org fetch error %s: %s", url, exc)
                _wayback_last = time.monotonic()
                return None
        if resp.status_code == 429:
            continue
        return resp
    return None


def _elcaro_fetch_text(url: str) -> str | None:
    """Fallback: route a blocked fetch through the local elcaro Guard."""
    if not ELCARO.exists():
        return None
    try:
        out = subprocess.run(
            [str(ELCARO), "fetch", url], check=False, capture_output=True, text=True, timeout=120
        )
        payload = json.loads(out.stdout)
    except Exception as exc:  # noqa: BLE001
        logger.warning("elcaro fetch failed for %s: %s", url, exc)
        return None
    if payload.get("action") != "allow":
        logger.warning("elcaro held %s: %s", url, payload.get("human_summary"))
        return None
    return payload.get("safe_content") or None


async def resolve_snapshot(
    client: httpx.AsyncClient, original_url: str, around: str
) -> dict | None:
    """Find the real snapshot nearest the seed's rough date.

    First: CDX query within ±2 years of the requested timestamp, closest wins.
    Fallback: the availability API, which returns the single closest capture of
    any age — when the seed date is only approximate and no near capture exists.
    """
    year = int(around[:4])
    resp = await _wayback_get(
        client,
        "https://web.archive.org/cdx/search/cdx",
        params={
            "url": original_url,
            "output": "json",
            "filter": "statuscode:200",
            "from": f"{year - 2}0101",
            "to": f"{year + 2}1231",
            "limit": "200",
        },
    )
    if resp is not None and resp.status_code == 200:
        try:
            rows = resp.json()
        except Exception:  # noqa: BLE001
            rows = []
        if len(rows) >= 2:
            hdr, *data = rows
            best = min(data, key=lambda r: abs(int(r[hdr.index("timestamp")]) - int(around)))
            ts, orig = best[hdr.index("timestamp")], best[hdr.index("original")]
            return {
                "timestamp": ts,
                "url": f"https://web.archive.org/web/{ts}/{orig}",
                "how": "cdx",
            }
    resp = await _wayback_get(
        client,
        "https://archive.org/wayback/available",
        params={"url": original_url, "timestamp": around},
    )
    if resp is not None and resp.status_code == 200:
        try:
            closest = resp.json().get("archived_snapshots", {}).get("closest") or {}
        except Exception:  # noqa: BLE001
            closest = {}
        if closest.get("available") and closest.get("url"):
            url = closest["url"].replace("http://web.archive.org", "https://web.archive.org")
            return {"timestamp": closest["timestamp"], "url": url, "how": "availability"}
    return None


_WS = re.compile(r"\s+")


def verbatim_quote(text: str, quote_start: str, quote_end: str) -> str | None:
    """Verbatim substring from ``quote_start`` through ``quote_end``.

    Whitespace-normalised on both sides only; no ellipsis, no composing —
    returns the exact characters the archived page carried between the two
    markers. Returns None when either marker is absent or out of order.
    """
    norm_text = _WS.sub(" ", text)
    start_marker = _WS.sub(" ", quote_start).strip()
    end_marker = _WS.sub(" ", quote_end).strip()
    i = norm_text.find(start_marker)
    if i < 0:
        return None
    j = norm_text.find(end_marker, i + len(start_marker))
    if j < 0:
        return None
    return norm_text[i : j + len(end_marker)]


async def capture_exhibit(client: httpx.AsyncClient, exhibit: dict) -> dict:
    """Live domain check + archived-snapshot quote for one 2022 exhibit."""
    domain = exhibit["domain"]
    rec: dict = {"id": exhibit["id"], "domain": domain, "label": exhibit["label"]}
    rec["live"] = await live_domain_check(client, domain)

    seed_snap = exhibit["snapshot"]
    m = re.search(r"/web/(\d{14})/(.+)$", seed_snap)
    around_ts = m.group(1) if m else "20220801000000"
    original_url = m.group(2) if m else f"https://{domain}/"
    rec["wayback"] = {"requestedTimestamp": around_ts, "seedSnapshot": seed_snap}

    resolved = await resolve_snapshot(client, original_url, around_ts)
    snap_url = resolved["url"] if resolved else seed_snap
    if resolved:
        rec["wayback"]["resolvedTimestamp"] = resolved["timestamp"]
        rec["wayback"]["snapshotUrl"] = resolved["url"]
        rec["wayback"]["dateApproximate"] = resolved["timestamp"] != around_ts

    raw_url = re.sub(r"/web/(\d{14})/", r"/web/\1id_/", snap_url)
    texts: list[str] = []
    resp = await _wayback_get(client, raw_url)
    if resp is not None and resp.status_code == 200:
        texts = [extract.html_to_text_fallback(resp.text), extract.extract_main_text(resp.text)]
        rec["wayback"]["httpStatus"] = 200
        rec["wayback"]["fetch"] = "direct"
    else:
        code = resp.status_code if resp is not None else None
        logger.warning("wayback blocked/failed (%s) for %s — trying elcaro", code, snap_url)
        # elcaro fetches the replay page; its text extraction stands in for ours.
        safe = _elcaro_fetch_text(snap_url)
        if safe:
            texts = [safe]
            rec["wayback"]["fetch"] = "elcaro"
        else:
            rec["wayback"]["error"] = f"snapshot fetch failed/blocked (HTTP {code})"
    start_m, end_m = exhibit.get("quoteStart"), exhibit.get("quoteEnd")
    for text in texts:
        if not text or not (start_m and end_m):
            continue
        quote = verbatim_quote(text, start_m, end_m)
        if quote is not None and exhibit["quoteMustContain"] in quote:
            rec["quote"] = quote
            rec["quoteVerified"] = True
            break
    else:
        if texts:
            rec["error"] = f"quote markers not found in snapshot text: {start_m!r} … {end_m!r}"
    return rec


async def run(seed_path: Path, out_path: Path) -> dict:
    seed = json.loads(seed_path.read_text(encoding="utf-8"))
    run_rec: dict = {
        "runId": datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ"),
        "startedAt": _utcnow(),
        "checkedOn": seed["checkedOn"],
        "sites": [],
        "exhibits": [],
    }
    stamp = run_rec["runId"]
    pages_dir = DATA_DIR / "pages" / stamp

    async with httpx.AsyncClient(
        follow_redirects=True, timeout=30, headers=FETCH_HEADERS
    ) as client:
        robots = RobotsCache(client)
        for person in seed["aspirants"]:
            for site in person.get("sites", []):
                rec = await capture_site(client, robots, site["url"], pages_dir)
                rec.update(aspirant=person["name"], kind=site["kind"], basis=site["basis"])
                run_rec["sites"].append(rec)
                logger.info("site %s -> %s", site["url"], rec.get("statusClass"))
        for exhibit in seed["exhibits2022"]:
            rec = await capture_exhibit(client, exhibit)
            run_rec["exhibits"].append(rec)
            logger.info("exhibit %s done", exhibit["id"])

    run_rec["finishedAt"] = _utcnow()

    history = {"runs": []}
    if out_path.exists():
        history = json.loads(out_path.read_text(encoding="utf-8"))
    history["runs"].append(run_rec)
    out_path.write_text(json.dumps(history, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return run_rec


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--seed", type=Path, default=DEFAULT_SEED)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO, format="%(message)s")
    run_rec = asyncio.run(run(args.seed, args.out))
    for s in run_rec["sites"]:
        print(f"{s.get('statusClass', '?'):>22}  {s['url']}")
    for e in run_rec["exhibits"]:
        print(
            f"exhibit {e['id']}: live={e['live']['http']['observed']} quote={'yes' if e.get('quote') else e.get('error', 'no')}"
        )


if __name__ == "__main__":
    main()
