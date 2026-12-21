# /// script
# requires-python = ">=3.9"
# dependencies = ["pillow"]
# ///
"""Pick the mark color that stands out most from one or more screenshots.

Usage: uv run mark_color.py before.png after.png
Prints the mark color and the text color to use on it. Images passed together share one color.
"""
import math
import sys

from PIL import Image

CANDIDATES = {
    "red": "#FF3B30",
    "orange": "#FF4F00",
    "yellow": "#FFD60A",
    "lime": "#B8F000",
    "green": "#00B84A",
    "blue": "#0A84FF",
    "violet": "#8B5CF6",
    "pink": "#FF5CA8",
}
# Least OKLab distance from the typical pixel. Below it a thin line fades into the background.
MIN_BACKGROUND_DISTANCE = 0.35


def linear_rgb(rgb):
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (v / 255 for v in rgb)]


def oklab(rgb):
    r, g, b = linear_rgb(rgb)
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )


def hex_to_rgb(color):
    return tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))


def load_pixels(path):
    image = Image.open(path).convert("RGB")
    image.thumbnail((240, 240))
    data = image.tobytes()
    return [oklab(data[i:i + 3]) for i in range(0, len(data), 3)]


def distances(color, pixels):
    """Distance from the closest color in the image (ignoring the rarest 0.5%) and from the typical one."""
    target = oklab(hex_to_rgb(color))
    ranked = sorted(math.dist(target, p) for p in pixels)
    return ranked[len(ranked) // 200], ranked[len(ranked) // 2]


def pick(images):
    scores = {}
    for name, color in CANDIDATES.items():
        per_image = [distances(color, pixels) for pixels in images]
        scores[name] = (min(d[0] for d in per_image), min(d[1] for d in per_image))
    readable = [n for n in scores if scores[n][1] >= MIN_BACKGROUND_DISTANCE]
    return max(readable or scores, key=lambda n: scores[n][0])


def text_on(color):
    r, g, b = linear_rgb(hex_to_rgb(color))
    return "#000000" if 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 else "#FFFFFF"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    name = pick([load_pixels(path) for path in sys.argv[1:]])
    print(f"mark {CANDIDATES[name]} ({name}), text {text_on(CANDIDATES[name])}")
