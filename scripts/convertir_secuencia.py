#!/usr/bin/env python3
"""Convierte un GIF fotográfico aprobado en un clip H.264 reproducible en iPhone."""
import argparse
import json
from pathlib import Path
import re
import subprocess

from preparar_media import ROOT, actual_hash, derivatives, run


def probe(path):
    output = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "stream=nb_frames,width,height:format=duration",
         "-select_streams", "v:0", "-of", "json", str(path)]
    )
    return json.loads(output)


def convert(key, source, equipment):
    if not re.fullmatch(r"\d{3}", key):
        raise ValueError("Usa un identificador del catálogo, por ejemplo 002.")
    catalog = json.loads((ROOT / "data/intervalo.json").read_text(encoding="utf-8"))
    if key not in {x["id"] for x in catalog}:
        raise ValueError(f"Ejercicio desconocido: {key}")
    source_info = probe(source)
    seconds = float(source_info["format"]["duration"])
    frame_count = int(source_info["streams"][0]["nb_frames"])
    if frame_count < 12 or seconds < 1:
        raise ValueError("La secuencia debe tener al menos 12 fotogramas y un segundo.")
    base = "assets/demostraciones/"
    record = {
        "id": key,
        "equipo": equipment,
        "archivo": base + f"videos/intervalo/{key}.mp4",
        "poster": base + f"posters/intervalo/{key}.webp",
        "gif": base + f"vistas-previas/intervalo/{key}.gif",
        "fotogramas": base + f"fotogramas/intervalo/{key}/",
        "origen": None,
        "fuente": "Intervalo · secuencia fotorrealista generada",
        "fotogramas_originales": frame_count,
        "fps_video": 30,
    }
    video = ROOT / record["archivo"]
    video.parent.mkdir(parents=True, exist_ok=True)
    run("-ignore_loop", "1", "-i", source, "-filter_threads", 1, "-vf",
        "scale=560:-2:flags=lanczos,tpad=stop_mode=clone:stop_duration=0.5,"
        "minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:vsbmc=1,"
        "scale=960:540:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        "pad=960:540:(ow-iw)/2:(oh-ih)/2:color=0x0d1510,format=yuv420p",
        "-an", "-t", f"{seconds:.4f}", "-c:v", "libx264", "-threads", 2,
        "-preset", "fast", "-crf", 20, "-movflags", "+faststart", video)
    record["sha256"] = actual_hash(video)
    encoded = probe(video)
    record["segundos"] = float(encoded["format"]["duration"])
    record["fotogramas_mp4"] = int(encoded["streams"][0]["nb_frames"])
    derivatives(record, video, True)
    folder = ROOT / record["fotogramas"]
    raw = folder / "originales"
    raw.mkdir(exist_ok=True, parents=True)
    run("-ignore_loop", "1", "-i", source, "-fps_mode", "passthrough",
        "-c:v", "libwebp", "-quality", 94, raw / "frame-%04d.webp")
    assert len(list(raw.glob("frame-*.webp"))) == frame_count
    item = ROOT / "data/demostraciones_propias.json"
    manifest = json.loads(item.read_text(encoding="utf-8"))
    manifest[key] = record
    item.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{key} · {frame_count} originales · {record['fotogramas_mp4']} cuadros en MP4")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("id")
    parser.add_argument("gif", type=Path)
    parser.add_argument("--equipo", action="append", default=[])
    args = parser.parse_args()
    convert(args.id, args.gif, args.equipo)
