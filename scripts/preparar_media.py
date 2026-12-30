#!/usr/bin/env python3
"""Materializa originales CC0 y derivados locales sin tocar las fotos de campaña."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def run(*command):
    subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                    "-threads", "1", *map(str, command)], check=True)


def actual_hash(path):
    with open(path, "rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def original(record, upstream):
    target = ROOT / record["archivo"]
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_file() and actual_hash(target) == record["sha256"]:
        return target
    work = target.with_suffix(".descarga")
    try:
        if upstream:
            shutil.copyfile(upstream / "media" / "video" / target.name, work)
        else:
            with urlopen(record["origen"], timeout=60) as response, work.open("wb") as output:
                shutil.copyfileobj(response, output)
        if actual_hash(work) != record["sha256"]:
            raise ValueError(f"El archivo descargado difiere del original: {target.name}")
        work.replace(target)
    finally:
        work.unlink(missing_ok=True)
    return target


def derivatives(record, input_file, frames):
    for field in ["poster", "gif"]:
        (ROOT / record[field]).parent.mkdir(parents=True, exist_ok=True)
    if not (ROOT / record["poster"]).is_file():
        run("-ss", min(1.0, record["segundos"] / 3), "-i", input_file,
            "-frames:v", 1, "-vf", "scale=640:-2:flags=lanczos", "-c:v", "libwebp",
            "-quality", 80, ROOT / record["poster"])
    if not (ROOT / record["gif"]).is_file():
        # One palette shared by the entire cycle limits color flickering.
        run("-i", input_file, "-filter_complex_threads", 1,
            "-filter_complex", "fps=12,scale=400:-2:flags=lanczos,split[a][b];"
            "[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
            "-an", "-loop", 0, ROOT / record["gif"])
    if frames:
        folder = ROOT / record["fotogramas"]
        finished = folder / "secuencia.json"
        if finished.is_file():
            return
        folder.mkdir(parents=True, exist_ok=True)
        run("-i", input_file, "-vf", "fps=12,scale=480:-2:flags=lanczos",
            "-c:v", "libwebp", "-quality", 79, folder / "frame-%04d.webp")
        names = sorted(x.name for x in folder.glob("frame-*.webp"))
        if len(names) < 12:
            raise ValueError(f"Movimiento sin suficientes fotogramas: {record['id']}")
        finished.write_text(json.dumps({"fps": 12, "frames": names}, indent=2), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fuente-local", type=Path, help="Checkout local del repositorio CC0.")
    parser.add_argument("--fotogramas", action="store_true", help="Exporta secuencias WebP a 12 fps.")
    parser.add_argument("--trabajos", type=int, default=min(6, os.cpu_count() or 1))
    args = parser.parse_args()
    records = json.loads((ROOT / "data" / "videos.json").read_text(encoding="utf-8"))
    own = json.loads((ROOT / "data" / "demostraciones_propias.json").read_text(encoding="utf-8"))

    def process(record):
        if record["origen"]:
            video = original(record, args.fuente_local)
        else:
            video = ROOT / record["archivo"]
            if not video.is_file() or actual_hash(video) != record["sha256"]:
                raise ValueError(f"El video propio falta o difiere del manifiesto: {record['archivo']}")
        derivatives(record, video, args.fotogramas)
        return record["id"]

    records.extend(own.values())
    with ThreadPoolExecutor(max_workers=args.trabajos) as pool:
        for count, slug in enumerate(pool.map(process, records), 1):
            if count % 24 == 0 or count == len(records):
                print(f"{count}/{len(records)} preparados · {slug}", flush=True)


if __name__ == "__main__":
    main()
