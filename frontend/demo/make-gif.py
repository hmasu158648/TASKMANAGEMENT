"""record-demo.mjs が保存した画面(demo/out/)を、1 つの GIF にまとめる。使い方は、docs/demo-recording.md を参照。

必要なもの: Python 3 と Pillow(画像を扱うライブラリ)。
"""

import json
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE / "out"
GIF = HERE.parent.parent / "docs" / "images" / "demo.gif"
STEP = 0.1  # 1 コマの長さ(秒)。小さくすると、滑らかになるが、ファイルが大きくなる


def load(name):
    with Image.open(OUT_DIR / name) as image:
        return image.convert("RGB")


def main():
    record = json.loads((OUT_DIR / "frames.json").read_text(encoding="utf-8"))
    frames, end = record["frames"], record["end"]

    # 一定の間隔ごとに、その時点の画面を選ぶ。変化がない間は、同じコマを長く表示する
    names, durations = [], []
    index, now = 0, frames[0]["time"]
    while now < end:
        while index + 1 < len(frames) and frames[index + 1]["time"] <= now:
            index += 1
        if names and names[-1] == frames[index]["file"]:
            durations[-1] += int(STEP * 1000)
        else:
            names.append(frames[index]["file"])
            durations.append(int(STEP * 1000))
        now += STEP

    # GIF は 256 色まで。色がちらつかないよう、全体から選んだ画面で、共通の色の一覧を作る
    samples = [load(name) for name in names[:: max(1, len(names) // 12)]]
    width, height = samples[0].size
    sheet = Image.new("RGB", (width, height * len(samples)))
    for i, sample in enumerate(samples):
        sheet.paste(sample, (0, height * i))
    palette = sheet.quantize(256, method=Image.Quantize.MEDIANCUT)

    images = [load(name).quantize(palette=palette, dither=Image.Dither.NONE) for name in names]
    images[0].save(
        GIF, save_all=True, append_images=images[1:], duration=durations, loop=0, optimize=False
    )
    print(f"{GIF}: {len(images)} コマ、{sum(durations) / 1000:.1f} 秒、{GIF.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
