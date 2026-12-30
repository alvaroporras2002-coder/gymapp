#!/usr/bin/env python3
"""Build the static, dependency-free catalog from versioned data files."""
import json
from collections import Counter, defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def read(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def select_launch_catalog(plan_with_media, videos, matches):
    """Make 120 playable entries without relabeling a movement or duplicating its clip."""
    ready = [item for item in plan_with_media if item["media"]]
    launch = [f"p-{item['id']}" for item in ready]
    groups = Counter(item["grupo"] for item in ready)
    equivalents = set(matches.values())
    candidates = defaultdict(deque)

    def priority(item):
        equipment = set(item["equipo"])
        if equipment == {"Peso corporal"}:
            return 0
        if "Mancuernas" in equipment:
            return 1
        return 2

    for item in sorted(videos, key=priority):
        if item["id"] not in equivalents:
            candidates[item["grupo"]].append(item)
    while len(launch) < 120 and candidates:
        group = min(candidates, key=lambda name: (groups[name], priority(candidates[name][0]), name))
        item = candidates[group].popleft()
        launch.append(f"b-{item['id']}")
        groups[group] += 1
        if not candidates[group]:
            del candidates[group]
    if len(launch) != 120:
        raise ValueError("El catálogo de lanzamiento requiere 120 videos distintos.")
    return launch


def build():
    plan = read("intervalo.json")
    videos = read("videos.json")
    matches = read("equivalencias.json")
    original = read("demostraciones_propias.json")
    photos = read("fotos.json")
    by_slug = {row["id"]: row for row in videos}
    by_id = {row["id"]: row for row in plan}

    if len(by_slug) != len(videos) or len(by_id) != len(plan):
        raise ValueError("Los identificadores de los catálogos deben ser únicos.")
    if set(matches) - by_id.keys() or set(matches.values()) - by_slug.keys():
        raise ValueError("Hay una equivalencia que apunta a un ejercicio desconocido.")
    if set(original) - by_id.keys():
        raise ValueError("Hay un clip propio sin ejercicio en el catálogo.")

    result = {
        "plan": [
            {
                **row,
                "media": original.get(row["id"], by_slug.get(matches.get(row["id"]))),
            }
            for row in plan
        ],
        "biblioteca": videos,
        "fotos": photos,
        "miniaturas": read("miniaturas.json"),
    }
    result["lanzamiento"] = select_launch_catalog(result["plan"], videos, matches)
    destination = DATA / "catalogo.js"
    destination.write_text(
        "globalThis.INTERVALO_CATALOGO = "
        + json.dumps(result, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    total = sum(row["media"] is not None for row in result["plan"])
    print(f"{len(result['lanzamiento'])} de lanzamiento · {total}/{len(plan)} originales con video · {len(videos)} en biblioteca")


if __name__ == "__main__":
    build()
