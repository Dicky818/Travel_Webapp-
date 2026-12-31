#!/usr/bin/env python3
"""
Builds compact, lazy-loaded global country polygons GeoJSON for Global Travel Pro
from Public Domain Natural Earth 110m Admin-0 Countries, fixing known ISO_A2=-99
entries (FR, NO, etc.) and adding clean polygons for key city-states/SARs (HK, MO, SG, MV, MT, BH, MC)
that 110m generalization omits.

Output: src/data/global/global-world-countries.json (~45-65 KB gzip)
"""

import json
import os
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / "src" / "data" / "global" / "global-world-countries.json"
NE_URLS = [
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson",
    "https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_countries.geojson",
]

# Natural Earth 110m omits very small territories/city-states; add crisp simplified polygons
# so travelers visiting HK, MO, SG, MV, MT, BH, MC see them highlighted on the 3D Globe & map.
MICRO_TERRITORIES = [
    {
        "iso": "HK",
        "name": "Hong Kong",
        "coords": [[113.83, 22.15], [114.44, 22.15], [114.44, 22.56], [113.83, 22.56], [113.83, 22.15]],
    },
    {
        "iso": "MO",
        "name": "Macau",
        "coords": [[113.52, 22.11], [113.60, 22.11], [113.60, 22.22], [113.52, 22.22], [113.52, 22.11]],
    },
    {
        "iso": "SG",
        "name": "Singapore",
        "coords": [[103.60, 1.22], [104.04, 1.22], [104.04, 1.47], [103.60, 1.47], [103.60, 1.22]],
    },
    {
        "iso": "MV",
        "name": "Maldives",
        "coords": [[72.68, -0.70], [73.76, -0.70], [73.76, 7.11], [72.68, 7.11], [72.68, -0.70]],
    },
    {
        "iso": "MT",
        "name": "Malta",
        "coords": [[14.18, 35.80], [14.58, 35.80], [14.58, 36.08], [14.18, 36.08], [14.18, 35.80]],
    },
    {
        "iso": "BH",
        "name": "Bahrain",
        "coords": [[50.45, 25.79], [50.66, 25.79], [50.66, 26.29], [50.45, 26.29], [50.45, 25.79]],
    },
    {
        "iso": "MC",
        "name": "Monaco",
        "coords": [[7.40, 43.72], [7.45, 43.72], [7.45, 43.76], [7.40, 43.76], [7.40, 43.72]],
    },
]

NAME_TO_ISO_FIX = {
    "France": "FR",
    "Norway": "NO",
    "Kosovo": "XK",
    "Somaliland": "SO",
    "N. Cyprus": "CY",
    "Northern Cyprus": "CY",
    "Taiwan": "TW",
    "Indian Ocean Ter.": "IO",
}


def fetch_ne_geojson():
    last_err = None
    for url in NE_URLS:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "GlobalTravelPro/3.1"})
            with urllib.request.urlopen(req, timeout=25) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f"Failed to download Natural Earth 110m GeoJSON: {last_err}")


def simplify_ring(ring):
    out = []
    for pt in ring:
        if not isinstance(pt, (list, tuple)) or len(pt) < 2:
            continue
        rounded = [round(float(pt[0]), 2), round(float(pt[1]), 2)]
        if not out or out[-1] != rounded:
            out.append(rounded)
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else []


def simplify_geometry(geom):
    gtype = geom.get("type")
    coords = geom.get("coordinates") or []
    if gtype == "Polygon":
        rings = [simplify_ring(r) for r in coords]
        rings = [r for r in rings if r]
        return {"type": "Polygon", "coordinates": rings} if rings else None
    if gtype == "MultiPolygon":
        polys = []
        for poly in coords:
            rings = [simplify_ring(r) for r in poly]
            rings = [r for r in rings if r]
            if rings:
                polys.append(rings)
        if not polys:
            return None
        if len(polys) == 1:
            return {"type": "Polygon", "coordinates": polys[0]}
        return {"type": "MultiPolygon", "coordinates": polys}
    return None


def resolve_iso2(props):
    for key in ("ISO_A2", "ISO_A2_EH", "POSTAL", "WB_A2"):
        val = str(props.get(key) or "").strip().upper()
        if len(val) == 2 and val.isalpha() and val != "-99":
            # Avoid wrong POSTAL/WB_A2 collisions when NAME explicitly maps
            name = str(props.get("NAME") or props.get("ADMIN") or "").strip()
            if key in ("POSTAL", "WB_A2") and name in NAME_TO_ISO_FIX:
                return NAME_TO_ISO_FIX[name]
            return val
    name = str(props.get("NAME") or props.get("ADMIN") or "").strip()
    return NAME_TO_ISO_FIX.get(name, "")


def main():
    raw = fetch_ne_geojson()
    features_by_iso = {}

    for feat in raw.get("features", []):
        props = feat.get("properties") or {}
        iso = resolve_iso2(props)
        if not iso or iso == "AQ":  # Exclude Antarctica from visited-countries stats overlay
            continue
        geom = simplify_geometry(feat.get("geometry") or {})
        if not geom:
            continue
        name = str(props.get("NAME") or props.get("ADMIN") or iso).strip()

        if iso not in features_by_iso:
            features_by_iso[iso] = {
                "type": "Feature",
                "properties": {"iso": iso, "name": name},
                "geometry": geom,
            }
        else:
            # Merge geometries sharing the same ISO2 (e.g. N. Cyprus -> CY)
            existing = features_by_iso[iso]["geometry"]
            polys = []
            if existing["type"] == "Polygon":
                polys.append(existing["coordinates"])
            else:
                polys.extend(existing["coordinates"])
            if geom["type"] == "Polygon":
                polys.append(geom["coordinates"])
            else:
                polys.extend(geom["coordinates"])
            features_by_iso[iso]["geometry"] = {"type": "MultiPolygon", "coordinates": polys}

    for micro in MICRO_TERRITORIES:
        if micro["iso"] not in features_by_iso:
            features_by_iso[micro["iso"]] = {
                "type": "Feature",
                "properties": {"iso": micro["iso"], "name": micro["name"]},
                "geometry": {"type": "Polygon", "coordinates": [micro["coords"]]},
            }

    features = [features_by_iso[k] for k in sorted(features_by_iso.keys())]
    out = {"type": "FeatureCollection", "features": features}

    # Strict assertions
    iso_set = set(features_by_iso.keys())
    for required in ("JP", "HK", "MO", "TW", "SG", "FR", "NO", "GB", "US", "AU", "KR", "TH", "DE", "IT", "CA"):
        assert required in iso_set, f"Missing required country ISO2: {required}"
    assert len(features) >= 175, f"Expected >= 175 countries, got {len(features)}"

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Wrote {len(features)} countries to {OUT_PATH} ({size_kb:.1f} KB raw)")


if __name__ == "__main__":
    main()
