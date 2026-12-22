#!/usr/bin/env python3
"""
Extract Japan-wide OSM POIs (convenience stores, drugstores, cafes, public toilets)
from Geofabrik's japan-latest.osm.pbf (or a regional PBF such as hokkaido-latest.osm.pbf)
into compact Vite-bundled JSON datasets under src/data/nationwide/.

Requirements:
  - osmium-tool (`sudo apt-get install -y osmium-tool`)
  - curl (only needed if --pbf is not provided)

Usage:
  # Download latest all-Japan PBF (~2.6 GB) and extract all 4 categories:
  python3 scripts/extract_japan_pois.py

  # Reuse an already downloaded PBF file:
  python3 scripts/extract_japan_pois.py --pbf /tmp/japan-latest.osm.pbf

  # Download only Hokkaido PBF (~181 MB):
  python3 scripts/extract_japan_pois.py --region hokkaido
"""

import argparse
import datetime
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

GEOFABRIK_URLS = {
    "japan": "https://download.openstreetmap.fr/extracts/asia/japan-latest.osm.pbf",
    "japan-geofabrik": "https://download.geofabrik.de/asia/japan-latest.osm.pbf",
    "hokkaido": "https://download.geofabrik.de/asia/japan/hokkaido-latest.osm.pbf",
}

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "src" / "data" / "nationwide"


def geom_centroid(geom):
    """Compute representative (lat, lng) for any GeoJSON geometry."""
    if not geom or "type" not in geom or "coordinates" not in geom:
        return None
    gtype = geom["type"]
    coords = geom["coordinates"]
    if gtype == "Point":
        if len(coords) >= 2:
            return (float(coords[1]), float(coords[0]))
        return None

    # Flatten nested coordinate arrays to compute bounding-box center
    min_lat = 90.0
    max_lat = -90.0
    min_lng = 180.0
    max_lng = -180.0
    found = False

    stack = [coords]
    while stack:
        cur = stack.pop()
        if isinstance(cur, list) and cur:
            if isinstance(cur[0], (int, float)) and len(cur) >= 2:
                lng = float(cur[0])
                lat = float(cur[1])
                if lat < min_lat:
                    min_lat = lat
                if lat > max_lat:
                    max_lat = lat
                if lng < min_lng:
                    min_lng = lng
                if lng > max_lng:
                    max_lng = lng
                found = True
            else:
                stack.extend(cur)

    if not found:
        return None
    return ((min_lat + max_lat) / 2.0, (min_lng + max_lng) / 2.0)


def classify_categories(props):
    """Return matching app POI categories for an OSM feature's properties."""
    cats = []
    shop = props.get("shop", "")
    amenity = props.get("amenity", "")
    tourism = props.get("tourism", "")
    historic = props.get("historic", "")
    vending = props.get("vending", "")

    if shop == "convenience":
        cats.append("konbini")
    if shop == "chemist" or amenity == "pharmacy":
        cats.append("drugstore")
    if amenity == "cafe":
        cats.append("cafe")
    if amenity == "toilets":
        cats.append("toilet")
    if shop in ("mall", "department_store"):
        cats.append("mall")
    if tourism in ("attraction", "viewpoint", "museum", "theme_park"):
        cats.append("attraction")
    if amenity == "place_of_worship" or historic == "castle":
        cats.append("shrine")
    if shop == "supermarket":
        cats.append("supermarket")
    if amenity == "parking":
        cats.append("parking")
    if amenity in ("restaurant", "fast_food"):
        cats.append("restaurant")
    if amenity in ("luggage_locker", "locker", "left_luggage") or vending == "luggage_locker":
        cats.append("locker")
    return cats


def pick_name(props, category):
    return (
        props.get("name:zh")
        or props.get("name:zh-Hant")
        or props.get("name")
        or props.get("name:ja")
        or props.get("name:en")
        or props.get("brand")
        or ""
    ).strip()


def pick_brand(props):
    return (
        props.get("brand")
        or props.get("brand:en")
        or props.get("operator")
        or ""
    ).strip()


def compact_tuple(lat, lng, name, brand, hours, wheelchair):
    """Build compact tuple [lat, lng, name, brand, hours, wheelchair] trimming trailing empty strings."""
    row = [round(lat, 5), round(lng, 5), name, brand, hours, wheelchair]
    while len(row) > 2 and row[-1] == "":
        row.pop()
    return row


def download_pbf(region, dest_path):
    url = GEOFABRIK_URLS[region]
    print(f"[download] {url} -> {dest_path}")
    subprocess.run(
        ["curl", "-L", "--fail", "--retry", "3", "-o", str(dest_path), url],
        check=True,
    )


CATEGORY_TAG_FILTERS = {
    "konbini": ["nwr/shop=convenience"],
    "drugstore": ["nwr/shop=chemist", "nwr/amenity=pharmacy"],
    "cafe": ["nwr/amenity=cafe"],
    "toilet": ["nwr/amenity=toilets"],
    "mall": ["nwr/shop=mall", "nwr/shop=department_store"],
    "attraction": ["nwr/tourism=attraction,viewpoint,museum,theme_park"],
    "shrine": ["nwr/amenity=place_of_worship", "nwr/historic=castle"],
    "supermarket": ["nwr/shop=supermarket"],
    "parking": ["nwr/amenity=parking"],
    "restaurant": ["nwr/amenity=restaurant,fast_food"],
    "locker": ["nwr/amenity=luggage_locker,locker,left_luggage", "nwr/vending=luggage_locker"],
}


def extract_pois(pbf_path, region_label, only_cats=None):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    target_cats = [c for c in CATEGORY_TAG_FILTERS if not only_cats or c in only_cats]
    if not target_cats:
        sys.exit(f"Error: no valid categories selected from {list(CATEGORY_TAG_FILTERS)}")

    tag_args = []
    for cat in target_cats:
        tag_args.extend(CATEGORY_TAG_FILTERS[cat])

    with tempfile.TemporaryDirectory(prefix="jp_poi_extract_") as tmpdir:
        filtered_pbf = os.path.join(tmpdir, "filtered.osm.pbf")
        print(f"[osmium] Filtering {len(target_cats)} POI categories ({', '.join(target_cats)}) from {pbf_path} ...")
        subprocess.run(
            [
                "osmium",
                "tags-filter",
                "--overwrite",
                "-o",
                filtered_pbf,
                str(pbf_path),
                *tag_args,
            ],
            check=True,
        )

        print("[osmium] Exporting to GeoJSONSeq and streaming into Python ...")
        proc = subprocess.Popen(
            [
                "osmium",
                "export",
                "-f",
                "geojsonseq",
                "--geometry-types=point,polygon,linestring",
                filtered_pbf,
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )

        target_set = set(target_cats)
        buckets = {cat: [] for cat in target_cats}
        seen = {cat: set() for cat in target_cats}

        for raw_line in proc.stdout:
            line = raw_line.lstrip("\x1e").strip()
            if not line:
                continue
            try:
                feat = json.loads(line)
            except json.JSONDecodeError:
                continue

            props = feat.get("properties") or {}
            cats = [c for c in classify_categories(props) if c in target_set]
            if not cats:
                continue

            center = geom_centroid(feat.get("geometry"))
            if not center:
                continue
            lat, lng = center
            if not (20.0 <= lat <= 46.5 and 122.0 <= lng <= 154.5):
                continue

            name = pick_name(props, cats[0])
            brand = pick_brand(props)
            hours = str(props.get("opening_hours") or "").strip()
            wheelchair = str(props.get("wheelchair") or "").strip()

            # Deduplicate overlapping node+building at ~11m precision with same name
            dedup_coord = (round(lat, 4), round(lng, 4), name.lower())
            for cat in cats:
                if dedup_coord in seen[cat]:
                    continue
                seen[cat].add(dedup_coord)
                buckets[cat].append(compact_tuple(lat, lng, name, brand, hours, wheelchair))

        stderr_out = proc.stderr.read()
        ret = proc.wait()
        if ret != 0:
            print(stderr_out, file=sys.stderr)
            raise RuntimeError(f"osmium export failed with exit code {ret}")

    today = datetime.date.today().isoformat()
    for cat, items in buckets.items():
        # Sort by latitude ascending so runtime binary search is O(log N)
        items.sort(key=lambda r: (r[0], r[1]))
        payload = {
            "source": f"Geofabrik OSM {region_label} ({Path(pbf_path).name})",
            "generatedAt": today,
            "category": cat,
            "count": len(items),
            "fields": ["lat", "lng", "name", "brand", "hours", "wheelchair"],
            "items": items,
        }
        out_path = OUT_DIR / f"jp-poi-{cat}.json"
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
        size_mb = out_path.stat().st_size / (1024 * 1024)
        print(f"[done] {out_path.name}: {len(items):,} POIs ({size_mb:.2f} MB)")


def main():
    parser = argparse.ArgumentParser(description="Extract Japan OSM POIs from Geofabrik PBF.")
    parser.add_argument("--pbf", type=str, default="", help="Path to an existing .osm.pbf file")
    parser.add_argument(
        "--region",
        choices=list(GEOFABRIK_URLS.keys()),
        default="japan",
        help="Geofabrik region to download if --pbf is not specified (default: japan)",
    )
    parser.add_argument(
        "--only",
        type=str,
        default="",
        help="Comma-separated subset of categories to extract (e.g. mall,attraction,shrine)",
    )
    args = parser.parse_args()
    only_cats = [x.strip() for x in args.only.split(",") if x.strip()] if args.only else None

    if args.pbf:
        pbf_path = Path(args.pbf)
        if not pbf_path.exists():
            sys.exit(f"Error: PBF file not found: {pbf_path}")
        extract_pois(pbf_path, args.region.capitalize(), only_cats=only_cats)
    else:
        with tempfile.TemporaryDirectory(prefix="geofabrik_") as dl_dir:
            pbf_path = Path(dl_dir) / f"{args.region}-latest.osm.pbf"
            download_pbf(args.region, pbf_path)
            extract_pois(pbf_path, args.region.capitalize(), only_cats=only_cats)


if __name__ == "__main__":
    main()
