"""Export the POSTECH street-view review queue as GeoJSON from a game map."""
import argparse
import json
import math
from pathlib import Path


def survey(campus, ledger):
    lon, lat = campus["origin"]
    if campus["origin"] != ledger["map_origin"]:
        raise ValueError("The game map and observation ledger have different origins")
    east = 111320 * math.cos(math.radians(lat))
    observations = {}
    for observation in ledger["observations"]:
        observations.setdefault(observation["road_osm"], []).append(observation)

    reviews = {item["road_osm"]: item["status"] for item in ledger.get("road_reviews", [])}
    if any(status not in ("complete", "no_imagery") for status in reviews.values()):
        raise ValueError("Unknown whole-road review status")
    features = []
    for road in campus["r"]:
        if road["t"] == "waterway":
            continue
        way = road["osm"]
        records = observations.get(way, [])
        properties = {
            "osm_way": way,
            "road_type": road["t"],
            "name": road.get("n"),
            "observed_frontages": [item["place"] for item in records],
            "panoramas": [item["panorama"] for item in records],
            "status": reviews.get(way, "partial" if records else "unreviewed"),
        }
        coordinates = [[round(lon + x / east, 7), round(lat - z / 110574, 7)]
                       for x, z in road["p"]]
        features.append({"type": "Feature", "properties": properties,
                         "geometry": {"type": "LineString", "coordinates": coordinates}})
    absent = (observations.keys() | reviews.keys()) - {f["properties"]["osm_way"] for f in features}
    if absent:
        raise ValueError(f"Observed OSM ways missing from this map: {sorted(absent)}")
    return {"type": "FeatureCollection", "attribution": "© OpenStreetMap contributors, ODbL",
            "features": features}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("campus", type=Path, help="Built campus.json containing OSM road way IDs")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    ledger_path = Path(__file__).resolve().parents[1] / "docs/streetview-road-observations.json"
    result = survey(json.loads(args.campus.read_text()), json.loads(ledger_path.read_text()))
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
