"""Build ``frontend/src/data/kenya-counties.json`` from public sources.

Every election and register figure is checked against the official IEBC PDF it
comes from; the build stops if anything does not reconcile. Census internet use
is checked between two independent transcriptions of the 2019 KNBS table.

Sources
  * IEBC Form 34C, 15 August 2022 (presidential declaration)
  * IEBC PR050/151226, register status at 8 December 2026
  * IEBC PR028/300426, registration drive 30 March to 28 April 2026
  * Munyingi, S. (2026), kenya-elections-data, CC BY 4.0 (transcription)
  * KNBS 2019 census, Volume IV table 2.35 (rKenyaCensus; openAFRICA mirror)
  * geoBoundaries gbOpen KEN ADM1 (public domain)

Run (the extra readers are only needed here):
    uv run --with pdfplumber --with pyreadr --with pandas \
        python -m civicord.kenya_counties
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import re
from pathlib import Path

import httpx

REPO_ROOT = Path(__file__).resolve().parents[2]
CACHE = REPO_ROOT / "data" / "kenya" / "sources"
OUT = REPO_ROOT / "frontend" / "src" / "data" / "kenya-counties.json"

MUN = "https://raw.githubusercontent.com/munyingi/kenya-elections-data/e9295bd4079019b127bbbcc9f70c8c53c5639da9/data/gold/"
FILES = {
    "result_units.csv": MUN + "result_units.csv",
    "register_2026.csv": MUN + "register_2026.csv",
    "drive_2026.csv": MUN + "registration_drive_2026.csv",
    "form34c.pdf": "https://www.iebc.or.ke/uploads/resources/QLTlLJx0Vr.pdf",
    "register_dec2026.pdf": "https://www.iebc.or.ke/uploads/resources/5b068272ae82138e.pdf",
    "drive_2026.pdf": "https://www.iebc.or.ke/uploads/resources/axHuo7uUCM.pdf",
    "census_ict.rda": "https://raw.githubusercontent.com/Shelmith-Kariuki/rKenyaCensus/master/data/V4_T2.35.rda",
    "census_internet_mirror.csv": "https://raw.githubusercontent.com/denizo254/kenya-digital-divide/55b917813c9eaeb06fd870a9151001dc0dc40db1/data/raw/internet_use.csv",
    "adm1.geojson": "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/KEN/ADM1/geoBoundaries-KEN-ADM1_simplified.geojson",
}

# Printed national figures (Form 34C; PR050/151226; gazette notice 19474).
NATIONAL = {
    "registered2022": 22_120_458,
    "valid2022": 14_213_137,
    "rejected2022": 113_614,
    "ruto2022": 7_176_141,
    "odinga2022": 6_942_930,
    "registered2026": 25_442_749,
    "projected2027": 28_420_458,
}
REGISTRATION = {
    "from": "2027-01-11",
    "to": "2027-02-09",
    "needs": "a Kenyan national ID or passport, and to be 18 or older",
    "source": "https://www.iebc.or.ke/uploads/resources/d0a22c5306152167.pdf",
    "sourceLabel": "IEBC, Kenya Gazette Notice 19474",
}
DOT = 5_000
WIDTH = 1000.0


def fetch(name: str) -> bytes:
    path = CACHE / name
    if not path.exists():
        resp = httpx.get(FILES[name], follow_redirects=True, timeout=120)
        resp.raise_for_status()
        CACHE.mkdir(parents=True, exist_ok=True)
        path.write_bytes(resp.content)
    return path.read_bytes()


def table(name: str) -> list[dict]:
    return list(csv.DictReader(io.StringIO(fetch(name).decode("utf-8-sig"))))


def key(name: str) -> str:
    k = re.sub(r"[^A-Z]", "", name.upper())
    return {"NAIROBICITY": "NAIROBI", "THARAKA": "THARAKANITHI"}.get(k, k)


def check(ok: bool, message: str) -> None:
    if not ok:
        raise SystemExit(f"reconciliation failed: {message}")


def pdf_lines(name: str) -> list[str]:
    import pdfplumber

    with pdfplumber.open(io.BytesIO(fetch(name))) as pdf:
        return "\n".join(page.extract_text() or "" for page in pdf.pages).splitlines()


def digits(value: str) -> str:
    return re.sub(r"\D", "", value)


def verify_line(lines: list[str], pattern: str, expected: list[int], label: str) -> None:
    """The PDF splits digits ("1 ,067"), so compare the digit stream of the line."""
    want = "".join(str(v) for v in expected)
    found = [digits(m.group(1)) for line in lines if (m := re.match(pattern, line.strip()))]
    check(want in found, f"{label}: PDF has {found}, data has {want}")


# ── geometry ────────────────────────────────────────────────────────────────


def simplify(points: list, tolerance: float) -> list:
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    span = math.hypot(x2 - x1, y2 - y1)
    best, index = 0.0, 0
    for i in range(1, len(points) - 1):
        x, y = points[i]
        dist = (
            abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / span
            if span
            else math.hypot(x - x1, y - y1)
        )
        if dist > best:
            best, index = dist, i
    if best <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[: index + 1], tolerance)[:-1] + simplify(points[index:], tolerance)


def area_centroid(ring: list) -> tuple[float, float, float]:
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        cross = x1 * y2 - x2 * y1
        a += cross
        cx += (x1 + x2) * cross
        cy += (y1 + y2) * cross
    return abs(a / 2), cx / (3 * a), cy / (3 * a)


def shapes() -> tuple[dict, float]:
    features = json.loads(fetch("adm1.geojson"))["features"]

    def rings(geometry: dict) -> list:
        polys = geometry["coordinates"]
        if geometry["type"] == "Polygon":
            polys = [polys]
        return [poly[0] for poly in polys]

    every = [p for f in features for r in rings(f["geometry"]) for p in r]
    west, east = min(p[0] for p in every), max(p[0] for p in every)
    south, north = min(p[1] for p in every), max(p[1] for p in every)
    scale = WIDTH / (east - west)
    out = {}
    for f in features:
        paths, main = [], (0.0, 0.0, 0.0)
        for ring in rings(f["geometry"]):
            pts = [((lon - west) * scale, (north - lat) * scale) for lon, lat in ring]
            main = max(main, area_centroid(pts))
            half = len(pts) // 2
            pts = simplify(pts[: half + 1], 1.4)[:-1] + simplify(pts[half:], 1.4)
            if len(pts) >= 4:
                paths.append("M" + "L".join(f"{x:.0f},{y:.0f}" for x, y in pts) + "Z")
        out[key(f["properties"]["shapeName"])] = {
            "path": "".join(paths),
            "cx": round(main[1], 1),
            "cy": round(main[2], 1),
        }
    return out, round((north - south) * scale, 1)


def dorling(nodes: list[dict], height: float) -> None:
    """Move county circles apart while keeping each near its real position."""
    for n in nodes:
        n["px"], n["py"] = n["cx"], n["cy"]
    for step in range(600):
        pull = 0.02 * (1 - step / 600)
        for n in nodes:
            n["px"] += (n["cx"] - n["px"]) * pull
            n["py"] += (n["cy"] - n["py"]) * pull
        for i, a in enumerate(nodes):
            for b in nodes[i + 1 :]:
                dx, dy = b["px"] - a["px"], b["py"] - a["py"]
                dist = math.hypot(dx, dy) or 0.01
                overlap = a["r"] + b["r"] + 3 - dist
                if overlap > 0:
                    share = b["r"] / (a["r"] + b["r"])
                    a["px"] -= dx / dist * overlap * share
                    a["py"] -= dy / dist * overlap * share
                    b["px"] += dx / dist * overlap * (1 - share)
                    b["py"] += dy / dist * overlap * (1 - share)
        for n in nodes:
            n["px"] = min(max(n["px"], n["r"]), WIDTH - n["r"])
            n["py"] = min(max(n["py"], n["r"]), height - n["r"])
    for n in nodes:
        n["px"], n["py"] = round(n["px"], 1), round(n["py"], 1)


# ── data ────────────────────────────────────────────────────────────────────


def census_internet() -> tuple[dict[str, float], float]:
    import pyreadr

    fetch("census_ict.rda")
    frame = next(iter(pyreadr.read_r(str(CACHE / "census_ict.rda")).values()))
    mirror = fetch("census_internet_mirror.csv").decode("utf-8-sig")
    rows = [
        (key(r[0]), int(digits(r[1])))
        for r in csv.reader(io.StringIO(mirror))
        if r and digits(r[1])
    ]
    out = {}
    for county, block in frame.groupby("County", sort=False):
        k = key(str(county))
        total = block.loc[block["PopulationAge>3"].idxmax()]
        users, population = int(total["UseofInternet"]), int(total["PopulationAge>3"])
        # The published tables differ by rounding (Meru: by one person).
        check(
            any(name == k and abs(count - users) <= 2 for name, count in rows),
            f"census internet users for {county}: {users} not in mirror",
        )
        out[k] = round(100 * users / population, 1)
    national = out.pop("KENYA")
    return out, national


def build() -> dict:
    units = {
        r["county_code"]: r
        for r in table("result_units.csv")
        if r["election_id"] == "2022-08-09-general"
        and r["office"] == "president"
        and r["unit_level"] == "county"
    }
    reg26 = {r["county_code"]: r for r in table("register_2026.csv") if r["unit_level"] == "county"}
    drive = {r["county_code"]: r for r in table("drive_2026.csv")}
    check(len(units) == len(reg26) == len(drive) == 47, "expected 47 counties")

    form34c = pdf_lines("form34c.pdf")
    register_pdf = pdf_lines("register_dec2026.pdf")
    drive_pdf = pdf_lines("drive_2026.pdf")
    internet, internet_national = census_internet()
    geometry, height = shapes()
    check(len(internet) == 47 and len(geometry) == 47, "census or map not 47 counties")

    counties = []
    for code, unit in sorted(units.items(), key=lambda kv: int(kv[0])):
        name = reg26[code]["unit_name"].replace("Nairobi City", "Nairobi")
        k, c3 = key(name), f"{int(code):03d}"
        registered = int(unit["registered"])
        cast, rejected = int(unit["votes_cast"]), int(unit["rejected"])
        valid = int(unit["valid_printed"])
        check(cast == valid + rejected, f"{name}: cast != valid + rejected")

        # Form 34C row: registered, four candidates, valid, rejected. Candidates
        # are not published here, so check the fixed ends of the digit stream.
        row = next(
            (line for line in form34c if line.strip().startswith(c3) and "TOTAL" in line),
            "",
        )
        stream = digits(row.split("TOTAL", 1)[-1])
        check(
            stream.startswith(str(registered)) and stream.endswith(f"{valid}{rejected}"),
            f"{name}: Form 34C row does not match",
        )

        r = reg26[code]
        cols = [
            "age18_35_male",
            "age18_35_female",
            "age18_35_others",
            "age18_35_total",
            "age36plus_male",
            "age36plus_female",
            "age36plus_others",
            "age36plus_total",
            "total",
        ]
        verify_line(
            register_pdf,
            rf"{c3}\s+[A-Z][^0-9]*?\s+(\d.*)$",
            [int(r[c]) for c in cols],
            f"{name} register 2026",
        )
        d = drive[code]
        verify_line(
            drive_pdf,
            rf"{c3}\s+[A-Z][^0-9]*?\s+(\d.*)$",
            [int(d["enrolments"]), int(d["transfers"]), int(d["changes_of_particulars"])],
            f"{name} registration drive",
        )

        now, young = int(r["total"]), int(r["age18_35_total"])
        check(now >= registered, f"{name}: register shrank")
        counties.append(
            {
                "code": int(code),
                "name": name,
                "slug": re.sub(r"[^a-z]+", "-", name.lower()).strip("-"),
                "registered2022": registered,
                "voted2022": cast,
                "didNotVote2022": registered - cast,
                "registered2026": now,
                "young2026": young,
                "new2026": int(d["enrolments"]),
                "internet2019": internet[k],
                **geometry[k],
            }
        )

    national_line = next(line for line in form34c if "NATIONAL TOTAL" in line)
    n = NATIONAL
    stream = digits(national_line)
    check(
        stream.startswith(f"{n['registered2022']}{n['odinga2022']}{n['ruto2022']}")
        and stream.endswith(f"{n['valid2022']}{n['rejected2022']}"),
        "national Form 34C line",
    )
    for field in ("registered2026", "projected2027"):
        check(
            any(str(n[field]) in digits(line) for line in register_pdf),
            f"{field} not printed in PR050",
        )
    # Counties plus the diaspora row (10,443 registered) make the national figure.
    check(
        sum(c["registered2022"] for c in counties) + 10_443 == n["registered2022"],
        "county registers plus diaspora != national",
    )

    # One scale for all circles so area is proportional to voters.
    total_dots = sum(c["registered2026"] for c in counties) / DOT
    spacing = math.sqrt(0.36 * WIDTH * height / (total_dots * math.pi / 4)) / 1.13
    for c in counties:
        c["r"] = round(spacing * math.sqrt(c["registered2026"] / DOT / math.pi), 2)
    dorling(counties, height)

    voted = n["valid2022"] + n["rejected2022"]
    return {
        "dot": DOT,
        "viewBox": [WIDTH, height],
        "dotSpacing": round(spacing, 2),
        "national": {
            **n,
            "voted2022": voted,
            "didNotVote2022": n["registered2022"] - voted,
            "margin2022": n["ruto2022"] - n["odinga2022"],
            "countyRegistered2026": sum(c["registered2026"] for c in counties),
            "young2026": sum(c["young2026"] for c in counties),
            "new2026": sum(c["new2026"] for c in counties),
            "internet2019": internet_national,
        },
        "registration": REGISTRATION,
        "sources": [
            {"label": "IEBC Form 34C, 2022", "url": FILES["form34c.pdf"]},
            {
                "label": "IEBC register, 8 December 2026",
                "url": FILES["register_dec2026.pdf"],
            },
            {"label": "IEBC registration drive, April 2026", "url": FILES["drive_2026.pdf"]},
            {
                "label": "Transcription: Munyingi, Kenya elections data (CC BY 4.0)",
                "url": "https://github.com/munyingi/kenya-elections-data",
            },
            {
                "label": "KNBS 2019 census, Volume IV",
                "url": "https://github.com/Shelmith-Kariuki/rKenyaCensus",
            },
            {
                "label": "Boundaries: geoBoundaries (public domain)",
                "url": "https://www.geoboundaries.org",
            },
        ],
        "inputs": {name: hashlib.sha256(fetch(name)).hexdigest() for name in sorted(FILES)},
        "counties": counties,
    }


def main() -> None:
    data = build()
    OUT.write_text(
        json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    n = data["national"]
    print(
        f"{len(data['counties'])} counties · did not vote 2022: {n['didNotVote2022']:,}"
        f" · margin: {n['margin2022']:,} · register 2026: {n['registered2026']:,}"
        f" (counties {n['countyRegistered2026']:,}) · {OUT.stat().st_size:,} bytes"
    )


if __name__ == "__main__":
    main()
