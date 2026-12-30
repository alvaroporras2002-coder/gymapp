"""Prueba de regresión: cada ficha numerada conserva su identidad y su propio medio."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from compilar_catalogo import build, read


def check_assets():
    source = read("videos.json")
    own = read("demostraciones_propias.json")
    photos = read("fotos.json")
    assert len(source) == 143 and len(photos) == 102
    for photo in photos:
        assert (ROOT / photo["archivo"]).is_file(), photo
    for video in [*source, *own.values()]:
        file = ROOT / video["archivo"]
        with file.open("rb") as stream:
            assert hashlib.file_digest(stream, "sha256").hexdigest() == video["sha256"]
        assert (ROOT / video["poster"]).is_file()
        assert (ROOT / video["gif"]).is_file()
        folder = ROOT / video["fotogramas"]
        sequence = json.loads((folder / "secuencia.json").read_text())
        assert sequence["fps"] == 12 and len(sequence["frames"]) >= 12
        assert all((folder / name).is_file() for name in sequence["frames"])
    print("Fotos, MP4, GIF y secuencias WebP coinciden con su manifiesto.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--medios", action="store_true")
    args = parser.parse_args()
    build()
    compiled = (ROOT / "data" / "catalogo.js").read_text().removeprefix("globalThis.INTERVALO_CATALOGO = ").strip().removesuffix(";")
    data = json.loads(compiled)
    original = read("intervalo.json")
    assert len(original) == 120
    assert [x["id"] for x in data["plan"]] == [f"{i:03d}" for i in range(1,121)]
    for item, before in zip(data["plan"], original):
        assert item["nombre"] == before["nombre"] and item["indicacion"] == before["indicacion"]
        if item["media"]:
            assert item["media"]["archivo"].endswith(".mp4")
            assert item["media"]["poster"].endswith(".webp")
    entries = {
        **{f"p-{item['id']}": item["media"] for item in data["plan"]},
        **{f"b-{item['id']}": item for item in data["biblioteca"]},
    }
    launch = data["lanzamiento"]
    assert len(launch) == len(set(launch)) == 120
    assert all(entries[key] for key in launch)
    assert len({entries[key]["sha256"] for key in launch}) == 120
    assert {f"p-{item['id']}" for item in data["plan"] if item["media"]} <= set(launch)
    sprites = data["miniaturas"]
    assert {r["video"] for r in sprites["celdas"]} == {v["id"] for v in data["biblioteca"]} | set(read("demostraciones_propias.json"))
    assert all((ROOT / r["archivo"]).is_file() for r in sprites["celdas"])
    known = set(read("equivalencias.json")) | set(read("demostraciones_propias.json"))
    assert {x["id"] for x in data["plan"] if x["media"]} == known
    subprocess.run(["node", "--check", str(ROOT / "app" / "intervalo.js")], check=True)
    if args.medios:
        check_assets()
    print("Catálogo comprobado: 120 ejercicios reproducibles con videos distintos y las 120 fichas originales conservadas.")


if __name__ == "__main__":
    main()
