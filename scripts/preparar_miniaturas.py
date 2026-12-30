#!/usr/bin/env python3
"""Pack poster crops into compact, versionable sheets for the GitHub checkout."""
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
TARGET = ROOT / "assets/demostraciones/miniaturas"
COLS, ROWS, WIDTH, HEIGHT = 6, 7, 192, 108


def main():
    videos = json.loads((DATA / "videos.json").read_text(encoding="utf-8"))
    own = json.loads((DATA / "demostraciones_propias.json").read_text(encoding="utf-8"))
    records = [*videos, *own.values()]
    capacity = COLS * ROWS
    sheets = []
    TARGET.mkdir(exist_ok=True, parents=True)
    for start in range(0, len(records), capacity):
        sheet = Image.new("RGB", (COLS * WIDTH, ROWS * HEIGHT), "#17201b")
        name = TARGET / f"lamina-{start // capacity + 1:02}.webp"
        for index, clip in enumerate(records[start:start + capacity]):
            with Image.open(ROOT / clip["poster"]) as image:
                cell = ImageOps.fit(image.convert("RGB"), (WIDTH, HEIGHT), Image.Resampling.LANCZOS)
            x, y = index % COLS, index // COLS
            sheet.paste(cell, (x * WIDTH, y * HEIGHT))
            sheets.append({
                "video": clip["id"], "archivo": name.relative_to(ROOT).as_posix(),
                "columna": x, "fila": y,
            })
        sheet.save(name, "WEBP", quality=77, method=6)

    index = {"columnas": COLS, "filas": ROWS, "celdas": sheets}
    (DATA / "miniaturas.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
