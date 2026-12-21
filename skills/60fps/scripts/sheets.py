# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10.1"]
# ///
"""Contact sheets of a local video file, straight from ffmpeg.

uv run sheets.py VIDEO [--start S] [--end S] [--fps N] [--out DIR]
    overview.png (30 moments) and sheet-001.png, sheet-002.png, ... (every frame)
uv run sheets.py VIDEO --detail 1.2 3.4 ... [--out DIR]
    detail.png: the chosen moments, large
"""
import argparse, json, subprocess, tempfile
from fractions import Fraction
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BG, FG = "#0b0b0b", "#dddddd"
FONT = ImageFont.load_default(12)
PER_ROW, SHEET_HEIGHT = 15, 730


def probe(video):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "V:0", "-show_streams", "-show_format", "-of", "json", video],
        capture_output=True, text=True, check=True).stdout
    data = json.loads(out)
    if not data["streams"]:
        raise SystemExit("no video stream in this file")
    s = data["streams"][0]
    w, h = s["width"], s["height"]
    sar = s.get("sample_aspect_ratio", "1:1").replace(":", "/")
    if not sar.startswith("0/"):
        w = w * Fraction(sar)
    # Phones store upright video sideways with a rotation flag; ffmpeg applies it when decoding.
    if any(abs(int(d.get("rotation", 0))) % 180 == 90 for d in s.get("side_data_list", [])):
        w, h = h, w
    return {
        "duration": float(s.get("duration") or data["format"]["duration"]),
        "native": float(Fraction(s["r_frame_rate"])),
        "size": (float(w), float(h)),
        "hdr": s.get("color_transfer") in ("arib-std-b67", "smpte2084"),
    }


def fit(size, box_w, box_h):
    """Fit the video's own shape into a box, turned upright for vertical video."""
    w, h = size
    if h > w:
        box_w, box_h = box_h, box_w
    k = min(box_w / w, box_h / h)
    return round(w * k), round(h * k)


def decode(video, size, filters="", start=0.0, args=()):
    """Yield frames as images of the given size."""
    w, h = size
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-ss", f"{start:.6f}", "-i", video, "-map", "0:V:0", *args,
           "-vf", f"{filters}scale={w}:{h}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as p:
        while len(raw := p.stdout.read(w * h * 3)) == w * h * 3:
            yield Image.frombytes("RGB", (w, h), raw)
    if p.returncode:
        raise SystemExit(f"ffmpeg failed with code {p.returncode}")


def stamp(t):
    m, s = divmod(round(t, 2), 60)
    return f"{int(m)}:{s:05.2f}" if m else f"{s:.2f}s"


def moments(video, info, times, box, cols, path):
    """Chosen moments in a grid, the time under each."""
    w, h = fit(info["size"], *box)
    gap, label = 4, 16
    rows = -(-len(times) // cols)
    img = Image.new("RGB", (cols * (w + gap) + gap, rows * (h + label + gap) + gap), BG)
    draw = ImageDraw.Draw(img)
    last = info["duration"] - 1 / info["native"]
    for i, t in enumerate(times):
        t = max(0.0, min(t, last))
        x, y = gap + i % cols * (w + gap), gap + i // cols * (h + label + gap)
        # 1 ms early, so a rounded time never lands on the next frame.
        for frame in decode(video, (w, h), start=max(0.0, t - 0.001), args=("-frames:v", "1")):
            img.paste(frame, (x, y))
        draw.text((x, y + h + 1), stamp(t), FG, FONT)
    img.save(path)


def sheets(video, info, start, end, fps, out):
    """Every frame, 15 per row, the row's start time on the left."""
    w, h = fit(info["size"], 96, 54)
    gap, left, top = 2, 62, 20
    rows = max(4, SHEET_HEIGHT // (h + gap))
    per = PER_ROW * rows
    count = n = 0
    img = draw = None

    def save():
        used = -(-((count - 1) % per + 1) // PER_ROW)
        draw.text((4, 3), f"sheet {n}   {stamp(first)} to {stamp(start + count / fps)}   {fps} fps, {PER_ROW} per row", FG, FONT)
        img.crop((0, 0, img.width, top + used * (h + gap))).save(out / f"sheet-{n:03d}.png")

    frames = decode(video, (w, h), f"fps={fps}:start_time=0,", start, ("-t", f"{end - start:.6f}"))
    for frame in frames:
        r, c = divmod(count % per, PER_ROW)
        if count % per == 0:
            n += 1
            first = start + count / fps
            img = Image.new("RGB", (left + PER_ROW * (w + gap), top + rows * (h + gap)), BG)
            draw = ImageDraw.Draw(img)
        y = top + r * (h + gap)
        if c == 0:
            draw.text((4, y + h // 2 - 7), stamp(start + count / fps), FG, FONT)
        img.paste(frame, (left + c * (w + gap), y))
        count += 1
        if count % per == 0:
            save()
    if count % per:
        save()
    return count, n


def main():
    p = argparse.ArgumentParser()
    p.add_argument("video")
    p.add_argument("--start", type=float, default=0.0)
    p.add_argument("--end", type=float)
    p.add_argument("--fps", type=int)
    p.add_argument("--detail", type=float, nargs="+")
    p.add_argument("--out", type=Path)
    a = p.parse_args()

    info = probe(a.video)
    out = a.out or Path(tempfile.mkdtemp(prefix="60fps-"))
    out.mkdir(parents=True, exist_ok=True)
    upright = info["size"][1] > info["size"][0]
    if a.detail:
        moments(a.video, info, a.detail, (480, 270), 6 if upright else 3, out / "detail.png")
        print(out / "detail.png")
        return

    for old in out.glob("sheet-*.png"):
        old.unlink()
    end = min(a.end or info["duration"], info["duration"])
    if a.start >= end:
        raise SystemExit(f"nothing to read: the video is {info['duration']:.2f}s long")
    fps = a.fps or (30 if info["native"] <= 31 else 60)
    times = [a.start + (end - a.start) * i / 30 for i in range(30)]
    moments(a.video, info, times, (240, 135), 10 if upright else 6, out / "overview.png")
    count, n = sheets(a.video, info, a.start, end, fps, out)
    print(json.dumps({"out": str(out), "duration": round(info["duration"], 3), "nativeFps": round(info["native"], 2),
                      "fps": fps, "frames": count, "sheets": n, "hdr": info["hdr"]}))


if __name__ == "__main__":
    main()
