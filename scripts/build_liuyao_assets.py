"""Build and inspect the alpha-only engraving assets. Requires Pillow and NumPy."""

import json
from functools import lru_cache
from math import ceil, cos, floor, pi, sin, tau
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets" / "liuyao"
FONTS = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
SCALE = 4
LANCZOS = Image.Resampling.LANCZOS
SHELL_SIZE, COIN_SIZE, TRAY_SIZE = 1024, 512, 1024
COIN_CENTER, COIN_RADIUS, COIN_RIM = 256, 224, 190
HOLE_HALF, HOLE_CORNER, INNER_RIM = 54, 3, 72
TRAY_RADIUS = 486
MARGINAL_SCALES = 22
SHELL_INSET = 1.8
COIN_LEGEND = "開元通寶"
BRANCHES = "子丑寅卯辰巳午未申酉戌亥"
# Lower, middle, upper line. South is at the top of the Later Heaven dial.
TRIGRAMS = (
    ("离", (1, 0, 1)), ("坤", (0, 0, 0)), ("兑", (1, 1, 0)), ("乾", (1, 1, 1)),
    ("坎", (0, 1, 0)), ("艮", (0, 0, 1)), ("震", (1, 0, 0)), ("巽", (0, 1, 1)),
)
FONT_CANDIDATES = (
    "STLITI.TTF", "STKAITI.TTF", "simkai.ttf", "STFANGSO.TTF", "simfang.ttf",
    "simsun.ttc", "mingliub.ttc", "SimsunExtG.ttf", "NotoSerifSC-VF.ttf", "msyh.ttc",
)

# Each fallback stroke is a path on a 100-unit em square. The cash legend uses
# broader chisel cuts than the small dial labels.
GLYPH_PATHS = {
    "開": "18,90 19,12 45,10 43,42 19,42|19,26 43,24|56,42 55,11 83,9 83,88 73,86|56,26 82,24|57,41 82,39|30,52 72,50|28,66 74,64|43,52 42,72 37,82 32,86|61,51 61,88",
    "元": "26,23 73,20|13,42 88,39|43,43 40,62 30,77 13,88|59,42 57,72 59,83 70,86 84,84 91,73",
    "通": "40,12 80,10 67,22 56,29|49,20 62,29|40,68 40,32 82,30 80,68 72,66|41,44 81,42|41,56 81,54|61,33 60,66|15,18 25,27|10,43 27,40 25,52 18,59 27,62 22,75|9,87 22,76 37,81 58,87 90,84",
    "寶": "48,8 55,17|17,26 20,20 83,19 78,29|24,31 46,29|26,40 44,39|21,49 48,46|35,31 33,48|60,27 53,38 78,36|65,33 64,49|55,45 51,50|73,42 79,48|29,57 72,54 70,80 30,81 29,57|31,65 70,63|31,73 70,71|38,82 21,92|60,82 80,91",
    "离": "48,9 55,17|19,25 82,23|31,32 30,54 71,52 72,31|39,32 62,46|61,29 42,46|20,92 20,64 81,61 80,90 71,88|54,54 43,78 61,75|56,70 64,82",
    "坤": "9,46 37,44|24,24 22,68|9,75 37,64|43,29 86,26 84,66 44,68 43,29|45,47 85,44|66,14 65,89",
    "兑": "30,13 38,24|69,12 60,26|25,32 76,30 73,56 27,57 25,32|42,57 38,72 23,86 12,88|59,57 57,77 60,86 82,85 88,74",
    "乾": "8,28 49,26|28,13 27,40|15,41 44,39 43,64 15,66 15,41|15,53 43,51|8,76 49,74|28,66 27,90|66,13 60,29 51,40|60,29 91,27|55,51 87,48 67,72 64,81 69,87 90,85 94,77",
    "坎": "9,45 38,44|23,24 23,70|8,76 38,63|62,15 54,36 45,49|55,34 90,31 82,48|67,41 65,59 56,75 43,88|66,58 79,77 91,86",
    "艮": "31,81 31,18 72,16 70,54 32,56|32,37 71,34|18,88 31,81 49,73|46,56 58,72 72,81 87,89|79,55 64,70",
    "震": "21,15 81,14|12,40 15,25 86,23 84,38|50,16 50,48|24,34 37,33|24,43 38,42|61,33 75,32|61,41 75,40|22,53 83,50|22,53 19,74 11,88|31,62 75,60|26,71 87,69|39,72 38,91 54,84|56,70 66,83 87,91|77,74 67,79",
    "巽": "14,16 42,14 41,30 17,31 17,42 45,41|55,15 83,13 81,29 56,30 56,41 87,39|24,53 78,51|35,49 35,72|65,48 65,71|14,73 88,71|37,79 20,90|63,79 83,89",
    "子": "24,20 75,18 53,36 49,42|49,42 53,74 51,86 41,81|13,55 88,52",
    "丑": "24,21 73,19 70,79|20,48 72,46|42,21 38,79|11,81 89,78",
    "寅": "46,10 54,18|16,36 19,22 85,20 80,35|25,38 75,35|50,37 50,70|27,48 73,46 72,71 28,73 27,48|29,60 72,58|38,79 21,91|61,78 81,89",
    "卯": "39,17 22,28 22,62 37,54|41,29 40,61 33,77 19,88|56,89 58,23 79,21 79,62 70,60",
    "辰": "23,19 86,17|23,19 23,56 19,73 10,87|33,35 78,33|27,50 88,48|39,51 38,86 56,78|53,51 63,71 88,87|78,56 65,67",
    "巳": "24,23 76,20 73,53 26,55|26,43 25,76 30,83 72,83 82,79 85,67",
    "午": "34,14 27,30 18,42|28,29 80,27|14,53 88,50|52,30 51,90",
    "未": "22,30 79,27|13,49 88,46|50,13 49,89|48,48 36,66 14,82|51,48 68,66 88,80",
    "申": "21,29 80,27 78,69 23,71 21,29|22,49 79,47|51,13 50,89",
    "酉": "15,21 87,18|22,36 81,34 80,83 23,85 22,36|42,20 41,49 33,61|59,20 58,51 62,57 74,56|24,69 79,67",
    "戌": "24,34 87,31|24,34 22,65 11,86|31,57 57,55|59,14 63,55 70,73 84,88 90,77|84,45 72,63 58,77 46,84|73,17 84,24",
    "亥": "46,12 54,22|14,31 87,28|48,31 33,49 53,46|67,39 49,62 21,78|79,51 66,72 38,89|63,72 84,88",
}


def smoothstep(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def rgba(alpha, color="white"):
    image = Image.new("RGBA", alpha.size, color)
    image.putalpha(alpha)
    return image


def polar(center, radius, angle):
    return np.array((center[0] + radius * cos(angle), center[1] + radius * sin(angle)))


def arc(center, radius, start, end, step=2.8):
    count = max(3, ceil(abs(end - start) * radius / step) + 1)
    return np.array([polar(center, radius, angle) for angle in np.linspace(start, end, count)])


def bezier(points, count=25):
    p, q, r, s = np.asarray(points, dtype=float)
    u = np.linspace(0, 1, count)[:, None]
    return (1-u)**3*p + 3*(1-u)**2*u*q + 3*(1-u)*u**2*r + u**3*s


def bow(first, last, bend):
    first, last = np.asarray(first), np.asarray(last)
    delta = last - first
    normal = np.array((-delta[1], delta[0])) / np.linalg.norm(delta)
    return bezier((first, first + delta / 3 + normal * bend,
                   first + 2 * delta / 3 + normal * bend, last))


def normals(points):
    tangent = np.gradient(points, axis=0)
    normal = np.column_stack((-tangent[:, 1], tangent[:, 0]))
    return normal / np.maximum(1e-6, np.linalg.norm(normal, axis=1))[:, None]


def join(*paths):
    return np.concatenate((*[path[:-1] for path in paths[:-1]], paths[-1]))


def walk(points, samples):
    distance = np.insert(np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1)), 0, 0)
    return np.column_stack([
        np.interp(samples * distance[-1], distance, points[:, axis]) for axis in (0, 1)
    ])


class Engraving:
    """Draw coverage at 4× and reduce each channel once in grayscale."""

    def __init__(self, size):
        self.size = size
        self.alpha = Image.new("L", (size * SCALE,) * 2)
        self.draw = ImageDraw.Draw(self.alpha)

    @staticmethod
    def pixels(points):
        return list(map(tuple, np.rint(np.asarray(points) * SCALE).astype(int)))

    def line(self, points, width, tone):
        self.draw.line(self.pixels(points), fill=int(tone), width=max(1, round(width * SCALE)),
                       joint="curve")

    def fill(self, points, tone):
        self.draw.polygon(self.pixels(points), fill=int(tone))

    def ring(self, center, radius, width, tone):
        self.line(arc(center, radius, 0, tau, step=2), width, tone)

    def dot(self, center, radius, tone):
        x, y = center
        box = tuple(round(v * SCALE) for v in (x - radius, y - radius, x + radius, y + radius))
        self.draw.ellipse(box, fill=int(tone))

    def cut(self, points, width, tone):
        t = np.linspace(0, 1, len(points))
        half_width = width / 2 * (0.10 + 0.90 * np.sin(pi * t)**0.72)
        sides = normals(points) * half_width[:, None]
        # Adjacent polygons keep the continuous tapered cut and allow faded ends.
        rail_a, rail_b = points - sides, points + sides
        for i in range(len(t) - 1):
            fade = min(1, 0.28 + min(i + 0.5, len(t) - 1.5 - i) * 0.42)
            self.fill((rail_a[i], rail_a[i + 1], rail_b[i + 1], rail_b[i]), tone * fade)

    def finish(self):
        return self.alpha.resize((self.size,) * 2, LANCZOS)


def diamond(plate, center, radius, tone, *, tall=1.0):
    x, y = center
    plate.fill(((x, y - radius * tall), (x + radius, y),
                (x, y + radius * tall), (x - radius, y)), tone)


@lru_cache(maxsize=None)
def font_glyph(char):
    for name in FONT_CANDIDATES:
        for index in range(2 if name.lower().endswith(".ttc") else 1):
            try:
                font = ImageFont.truetype(str(FONTS / name), 128 * SCALE, index=index)
            except OSError:
                continue
            # FreeType can return a nonempty .notdef box. Compare both bitmap and shape.
            glyph = font.getmask(char, mode="L")
            if not glyph.getbbox():
                continue
            signature = glyph.size, bytes(glyph)
            missing = (font.getmask(c, mode="L") for c in ("\u0378", "\ufdd0", "\U0010ffff"))
            if all(signature != (test.size, bytes(test)) for test in missing):
                bitmap = Image.frombytes("L", glyph.size, signature[1])
                return bitmap.crop(bitmap.getbbox()), name if not index else f"{name}#{index}"

    vector = Engraving(100)
    width = 8.8 if char in COIN_LEGEND else 6.2
    for stroke in GLYPH_PATHS[char].split("|"):
        points = [tuple(map(int, point.split(","))) for point in stroke.split()]
        vector.cut(walk(np.array(points), np.linspace(0, 1, 29)), width, 255)
    return vector.alpha.crop(vector.alpha.getbbox()), "built-in vector"


def letter(plate, char, center, size, tone, *, relief=False):
    source, _ = font_glyph(char)
    scale = size * SCALE / max(source.size)
    glyph = source.resize(tuple(round(dim * scale) for dim in source.size), LANCZOS)
    if relief:
        glyph = Image.fromarray(engraved_letter(glyph, tone))
    else:
        glyph = glyph.point([round(i * tone / 255) for i in range(256)])
    point = np.rint(np.array(center) * SCALE - np.array(glyph.size) / 2).astype(int)
    plate.alpha.paste(glyph, tuple(point), glyph.point(lambda x: 255 if x else 0))


def engraved_letter(glyph, tone):
    # A bright bevel and a small offset heel surround the dense, slightly modulated cast face.
    pad = 4 * SCALE
    padded = Image.new("L", (glyph.width + 2 * pad, glyph.height + 2 * pad))
    padded.paste(glyph, (pad, pad))
    face = np.asarray(padded, dtype=np.float32)
    outside = np.asarray(padded.filter(ImageFilter.MaxFilter(9)), dtype=np.float32)
    inside = np.asarray(padded.filter(ImageFilter.MinFilter(11)), dtype=np.float32)
    yy, xx = np.ogrid[:face.shape[0], :face.shape[1]]
    grain = 0.80 + 0.036 * np.sin(xx * 0.067 + yy * 0.109) + 0.046 * (1 - yy / len(yy))
    heel = np.roll(outside, (5, 3), axis=(0, 1)) * 0.29
    bevel = face * grain + (outside - face) * 0.42 + (face - inside) * 0.17
    return np.rint(np.minimum(255, np.maximum(heel, bevel)) * tone / 255).astype(np.uint8)


def shell_point(angle, inset=0):
    side, front = sin(angle), cos(angle)
    phase = ((angle / tau) * MARGINAL_SCALES + 0.5) % 1
    scallop = sin(pi * phase)**2 * (4.5 + 2.0 * sin(2 * angle + 0.35))
    neck = 12 * np.exp(-(side / 0.19)**2) * max(0, front)**12
    rx = 317 + 22 * front - 8 * cos(3 * angle) + 3 * sin(2 * angle)
    ry = 408 + 7 * front
    amount = max(0, 1 - inset / 27)
    return (512 + side * (rx + amount * scallop - inset),
            509 - front * (ry + amount * scallop - inset) + neck)


def shell_arc(start, end, inset=0, step=2.1):
    n = max(4, ceil(abs(end - start) * 410 / step) + 1)
    return np.array([shell_point(t, inset) for t in np.linspace(start, end, n)])


def shell_anatomy():
    """Lay out a shared seam graph of five vertebral and eight costal scutes."""
    top_angle, tail_angle = 0.31, 0.35
    right_angles = np.array((top_angle, 1.08, 1.57, 2.03, pi - tail_angle))
    inset = 48
    centers = [(512, y) for y in (292, 440, 593, 738)]
    widths = (61, 72, 69, 54)
    sides, lateral, ribs = {}, [], []
    for side in (-1, 1):
        halo = right_angles * side
        xys = [(512 + side * w, y - h) for w, (_, y), h in
               zip(widths, centers, (15, 18, 17, 12), strict=True)]
        shoulder = [(512 + side * w, y) for w, y in ((89, 353), (103, 505), (81, 650))]
        spine = [shell_point(halo[0], inset), xys[0], shoulder[0], xys[1], shoulder[1],
                 xys[2], shoulder[2], xys[3], shell_point(halo[4], inset)]
        segment = [bow(a, b, side * (2.2 if i % 2 else -2.5))
                   for i, (a, b) in enumerate(zip(spine, spine[1:]))]
        ribs_out = [bow(shoulder[i], shell_point(halo[i + 1], inset), side * bend)
                    for i, bend in enumerate((-12, 9, 15))]
        sides[side] = xys, segment
        lateral.extend(ribs_out)
        for i in range(4):
            start = 0 if i == 0 else 2 * i
            stop = 8 if i == 3 else 2 * i + 2
            outside = shell_arc(halo[i], halo[i + 1], inset)
            wall = [join(*segment[start:stop])]
            if i < 3:
                wall.append(ribs_out[i])
            wall.append(outside[::-1])
            if i:
                wall.append(ribs_out[i - 1][::-1])
            ribs.append(join(*wall))

    left, left_edges = sides[-1]
    right, right_edges = sides[1]
    cross = [join(bow(l, c, 1.9), bow(c, r, 1.5))
             for l, c, r in zip(left, centers, right, strict=True)]
    top = shell_arc(-top_angle, top_angle, inset)
    tail = shell_arc(pi + tail_angle, pi - tail_angle, inset)
    caps = [top, *cross, tail]
    vertebrae = []
    for i, (start, stop) in enumerate(((0, 1), (1, 3), (3, 5), (5, 7), (7, 8))):
        vertebrae.append(join(caps[i], join(*right_edges[start:stop]), caps[i + 1][::-1],
                              join(*left_edges[start:stop])[::-1]))
    return vertebrae + ribs, [*left_edges, *right_edges, *cross, *lateral]


def groove(plate, points, width, tone, gap=4.15):
    # Keep the ends of adjoining incisions narrow where the scutes meet.
    normal = normals(points)
    phase = np.linspace(0, pi, len(points))
    spacing = (0.48 + 0.52 * np.sin(phase)**0.4) * gap / 2
    wavering = 0.23 * np.sin(phase * 7)
    plate.cut(points - normal * (spacing + wavering)[:, None], width, tone)
    plate.cut(points + normal * (spacing - wavering)[:, None], width * 0.83, tone * 0.72)


def scute_grain(plate, polygon, index):
    rim = walk(polygon, np.linspace(0, 1, 361))
    center = rim[:-1].mean(axis=0)
    relative = rim - center
    phase = np.linspace(0, tau, len(rim))
    east = (center[0] - 512) / 300
    for k, inset in enumerate((0.10, 0.19, 0.29, 0.40, 0.53)):
        tremor = (0.010 * np.sin(phase * 7 + index + 0.3 * k)
                  + 0.006 * np.sin(phase * 15 - index))
        row = center + relative * (1 - inset + tremor[:, None])
        position = (index * 19 + k * 23) % 31
        while position < 355:
            length = 36 + (position * 13 + index * 7) % 36
            part = row[position:min(position + length, len(row))]
            local_light = np.clip(1 + (part[:, 0].mean() - center[0]) / 300, 0.78, 1.14)
            plate.cut(part[::3] if len(part) >= 13 else part,
                      1.65 - k * 0.18, (148 - k * 15) * local_light)
            position += length + 6 + (position + 3 * k) % 9

    for k, fraction in enumerate(np.linspace(0.005, 0.99, 125)):
        point = rim[round(fraction * 360)]
        radial = point - center
        unit = radial / np.linalg.norm(radial)
        shade = 0.73 * unit[0] + 0.69 * unit[1] + 0.40 * east
        if shade < 0.35 + 0.09 * sin(k * 2.1):
            continue
        vector = np.array((-unit[1], unit[0]))
        depth = (0.13 + 0.29 * min(1, shade)) * (0.87 + 0.13 * sin(k * 1.53))
        first = point - radial * 0.055
        last = point - radial * depth + vector * (5 + 8 * shade)
        plate.cut(bow(first, last, -3.0)[::2], 0.91 + 0.61 * shade, 75 + 87 * shade)


def engrave_shell_rim(plate, outer):
    boundaries = (np.arange(MARGINAL_SCALES + 1) - 0.5) * tau / MARGINAL_SCALES
    for index, (start, end) in enumerate(zip(boundaries, boundaries[1:])):
        middle = (start + end) / 2
        shade = 0.5 + 0.5 * sin(middle - 0.75)
        for depth, width, tone in ((17, 1.35, 146), (27, 1.0, 102), (38, 0.85, 75)):
            trim = 0.029 + 0.0003 * depth
            plate.cut(shell_arc(start + trim, end - trim, depth), width, tone + 34 * shade)
        steps = 13 + round(14 * shade)
        for i, angle in enumerate(np.linspace(start + 0.011, end - 0.011, steps)):
            length = 10 + shade * 20 + 5 * sin(index * 2.3 + i * 0.7)
            first = shell_point(angle, 7 + 2 * sin(i * 0.67))
            last = shell_point(angle + 0.017 * sin(middle + 0.6), length + 8)
            plate.cut(bow(first, last, 1.9)[::2], 0.78 + 0.45 * shade, 62 + 96 * shade)
        groove(plate, bow(shell_point(start, 4), shell_point(start, 48), 3.4),
               1.65, 186, gap=3.85)

    for depth, width, tone in ((48, 2.75, 222), (44, 1.45, 145), (8, 1.7, 173)):
        plate.line(shell_arc(0, tau, depth), width, tone)
    plate.line(outer, 4.4, 245)
    for a, b, width, tone in ((-1.93, -0.42, 1.28, 217), (-0.34, 0.74, 1.2, 205),
                               (1.29, 2.98, 1.15, 174)):
        plate.cut(shell_arc(a, b, 12.0), width, tone)


def shell_mask(outline):
    # Only the narrow antialias band needs distances. Measure exactly against the
    # sampled contour segments, then sign them with the 4× filled silhouette.
    silhouette = Engraving(SHELL_SIZE)
    silhouette.fill(outline, 255)
    inside = np.asarray(silhouette.alpha)[SCALE // 2::SCALE, SCALE // 2::SCALE] > 0
    distance_sq = np.full((SHELL_SIZE,) * 2, 16.0, dtype=np.float32)
    for a, b in zip(outline, outline[1:]):
        x0, y0 = np.floor(np.minimum(a, b) - 4).astype(int)
        x1, y1 = np.ceil(np.maximum(a, b) + 4).astype(int)
        yy, xx = np.ogrid[y0:y1, x0:x1]
        dx, dy = xx + 0.5 - a[0], yy + 0.5 - a[1]
        vx, vy = b - a
        fraction = np.clip((dx * vx + dy * vy) / (vx * vx + vy * vy), 0, 1)
        patch = distance_sq[y0:y1, x0:x1]
        np.minimum(patch, (dx - fraction * vx)**2 + (dy - fraction * vy)**2, out=patch)
    sdf = np.where(inside, 1, -1) * np.sqrt(distance_sq)
    return Image.fromarray(np.rint(255 * smoothstep((sdf - SHELL_INSET) / 1.8 + 0.5)).astype(np.uint8))


def build_shell():
    ink, accent = Engraving(SHELL_SIZE), Engraving(SHELL_SIZE)
    outer = shell_arc(0, tau)
    shields, seams = shell_anatomy()
    for i, polygon in enumerate(shields):
        scute_grain(ink, polygon, i)
    for i, seam in enumerate(seams):
        groove(ink, seam, 2.6 - 0.13 * (i % 4), 241 - 8 * (i % 3))
    engrave_shell_rim(ink, outer)
    for start, end in ((135, 244), (313, 397), (451, 477), (550, 565),
                       (606, 684), (760, 846)):
        for shift, width, tone in ((-4, 1.8, 149), (2, 0.9, 99)):
            ink.cut(bow((512 + shift, start), (514 + shift, end), -1.95), width, tone)

    center = (512, 514)
    accent.ring(center, 33, 1.7, 214)
    accent.ring(center, 28, 0.9, 151)
    for i in range(8):
        angle = -pi / 2 + i * pi / 4
        diamond(accent, polar(center, 24, angle), 2.9 if i % 2 == 0 else 1.5, 192)
    diamond(accent, center, 11.7, 250, tall=1.3)
    accent.dot(center, 2.8, 0)
    for center in ((512, 373), (512, 654)):
        accent.ring(center, 8.0, 1.1, 145)
        diamond(accent, center, 3.8, 229, tall=1.35)
    return {"mask": shell_mask(outer), "ink": ink.finish(), "accent": accent.finish()}


def coin_geometry():
    y, x = np.ogrid[:COIN_SIZE, :COIN_SIZE]
    x, y = x + 0.5 - COIN_CENTER, y + 0.5 - COIN_CENTER
    qx = np.abs(x) - (HOLE_HALF - HOLE_CORNER)
    qy = np.abs(y) - (HOLE_HALF - HOLE_CORNER)
    hole = (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))
            + np.minimum(np.maximum(qx, qy), 0) - HOLE_CORNER)
    outside = COIN_RADIUS - np.hypot(x, y)
    # AA opens outward from the square cut. Every sample inside it stays transparent.
    hole_gate = smoothstep(hole / 0.9)
    coverage = smoothstep(outside / 1.7 + 0.5) * hole_gate
    return Image.fromarray(np.rint(255 * coverage).astype(np.uint8)), hole_gate


def rounded_square(center, half, corner):
    x, y = center
    d = half - corner
    corners = ((x + d, y - d), (x + d, y + d), (x - d, y + d), (x - d, y - d))
    parts = [arc(point, corner, (i - 1) * pi / 2, i * pi / 2, step=1)
             for i, point in enumerate(corners)]
    # Keep the arc endpoints so each bevel is tangent to its long straight edge.
    return np.vstack((*parts, parts[0][0]))


def engrave_coin_rims(ink):
    center = (COIN_CENTER,) * 2
    for i in range(288):
        angle = i * tau / 288
        shade = (1 + cos(angle - 0.89)) / 2
        start = COIN_RIM + 4.6 + 1.6 * sin(1.7 * i)
        end = COIN_RADIUS - 5.2 - (1 - shade) * (5.5 + 3 * sin(i * 0.91))
        ink.cut(bow(polar(center, start, angle - 0.03),
                    polar(center, end, angle + 0.013), 2.4 + 2 * shade)[::2],
                1.15 + 1.03 * shade, 95 + 110 * shade)
    for i in range(4):
        angle = i * pi / 2
        rotate = np.array(((cos(angle), -sin(angle)), (sin(angle), cos(angle))))
        for j, u in enumerate(np.linspace(-64, 64, 47)):
            end = HOLE_HALF + 5 if abs(u) < 53 else abs(u) + 2
            local_shade = (1 + cos(angle + pi / 2 - 0.89)) / 2
            points = bow((u + 2, INNER_RIM - 2), (u - 1, end), 1.1 * sin(0.42 * j))
            ink.cut(points[::2] @ rotate.T + center, 1.15 + 0.74 * local_shade,
                    95 + 98 * local_shade)

    circles = ((222, 3.8, 248), (215.7, 1.65, 185), (204.5, 0.9, 109),
               (194.9, 1.05, 139), (COIN_RIM, 3.25, 236), (185, 1.4, 149))
    for radius, width, tone in circles:
        ink.ring(center, radius, width, tone)
    for half, corner, width, tone in ((56, 4.3, 2.5, 231), (61.8, 6, 1.3, 151),
                                      (INNER_RIM, 7.5, 2.7, 233), (76.6, 9, 1.0, 102)):
        ink.line(rounded_square(center, half, corner), width, tone)
    for radius, start, end, width, tone in ((218.8, pi, 1.64 * pi, 1.1, 219),
                                            (182.4, -0.11, 0.78 * pi, 1.25, 142)):
        ink.cut(arc(center, radius, start, end), width, tone)


def coin_field(ink):
    # Open arcs in the four inter-letter fields suggest casting flow and leave the legend clear.
    center = (COIN_CENTER,) * 2
    for i in range(4):
        angle = pi / 4 + i * pi / 2
        for j, (r, half) in enumerate(((113, 0.11), (122, 0.154), (137, 0.182),
                                       (150, 0.198), (163, 0.215), (174, 0.149))):
            offset = 0.018 * sin(i * 2.3 + j)
            ink.cut(arc(center, r, angle - half + offset, angle + half + offset),
                    0.95 + 0.22 * (j % 3), 112 + 12 * (j % 3))
        for j in range(8):
            a = angle + (j - 3.5) * 0.047
            r = 166 + 3 * sin(j * 1.4 + i)
            ink.cut(bow(polar(center, r - 7, a), polar(center, r + 10, a + 0.026), 1.4)[::2],
                    1.28, 116)


def engrave_coin_front(ink, accent):
    centers = ((256, 124), (256, 388), (388, 256), (124, 256))
    for char, point in zip(COIN_LEGEND, centers, strict=True):
        letter(ink, char, point, 84, 255, relief=True)
    for i in range(4):
        diamond(accent, polar((256, 256), 144, pi / 4 + i * pi / 2), 3.6, 170, tall=1.22)


def engrave_cloud(ink, center, side):
    # A ruyi head turns back into a spiral; a second edge follows the tail into the scroll.
    segments = (
        ((-39, 22), (-22, 34), (-16, 17), (-3, 23)),
        ((-3, 23), (16, 34), (40, 15), (36, -1)),
        ((36, -1), (34, -19), (18, -18), (14, -21)),
        ((14, -21), (3, -39), (-28, -31), (-32, -13)),
        ((-32, -13), (-37, 3), (-24, 14), (-12, 11)),
        ((-12, 11), (-1, 9), (6, -2), (2, -9)),
        ((2, -9), (-2, -16), (-14, -16), (-17, -8)),
    )
    curve = join(*[bezier(s, 16) for s in segments])
    curve = curve * (side, 1) + center
    ink.cut(curve, 5.1, 246)
    curve_normal = normals(curve)
    rim = curve + curve_normal * (side * 5.1)
    rim_normal = normals(rim)
    ink.cut(rim[5:-6], 1.8, 178)
    for a, b in ((8, 25), (28, 44), (46, 59), (70, 86)):
        ink.cut(rim[a:b] + rim_normal[a:b] * (side * 4.0), 1.45, 114)
    for i in range(7, 68, 3):
        a = curve[i] + curve_normal[i] * (side * 2.7)
        b = rim[i + 2] + rim_normal[i + 2] * (side * (4.5 + 1.8 * sin(i)))
        ink.cut(bow(a, b, -side * 1.15)[::2], 1.15, 122)


def engrave_coin_back(ink, accent):
    left, right = (196, 106), (316, 106)
    outside = bezier((left, (212, 183), (300, 183), right), 81)
    inside = bezier((left, (224, 158), (288, 158), right), 81)
    for line, width, tone in ((outside, 5.6, 245), (inside, 3.4, 237),
                              (outside[7:-7] + (0, 6.6), 1.55, 125)):
        ink.cut(line, width, tone)
    for i in range(2, 79, 2):
        ink.cut(bow(inside[i], outside[min(i + 3, 80)] + (0, 1.6), 0.86)[::2], 1.6, 155)
    sun = (256, 113)
    accent.ring(sun, 19.4, 1.65, 238)
    accent.dot(sun, 13.9, 255)
    accent.ring(sun, 23.8, 0.8, 121)
    for center, side in (((126, 257), 1), ((386, 257), -1)):
        engrave_cloud(ink, center, side)
        accent.dot((center[0] - 13 * side, center[1] - 4), 4.7, 231)

    sky = (256, 336)
    for i, (r, span) in enumerate(((45, 0.98), (55, 0.94), (67, 0.84), (80, 0.71))):
        ink.cut(arc(sky, r, pi / 2 - span, pi / 2 + span), 1.45 + 0.32 * (i % 2),
                139 + 21 * i)
    for i, angle in enumerate((0.97, pi / 2, 2.17)):
        star = polar(sky, 59, angle)
        ink.ring(star, 8.8 if i == 1 else 6.5, 1.4, 211)
        diamond(ink, star, 5.3 if i == 1 else 4.2, 243, tall=1.22)
    for i in range(13):
        angle = 0.99 + i * 0.096
        ink.dot(polar(sky, 80, angle), 1.2, 169)


def build_coin(face, mask, hole_gate):
    ink, accent = Engraving(COIN_SIZE), Engraving(COIN_SIZE)
    coin_field(ink)
    engrave_coin_rims(ink)
    face(ink, accent)
    channels = {"mask": mask}
    for name, layer in (("ink", ink), ("accent", accent)):
        alpha = np.asarray(layer.finish())
        channels[name] = Image.fromarray(np.rint(alpha * hole_gate).astype(np.uint8))
    return channels


def dashed_arc(plate, center, radius, start, end, count, width, tone, duty=0.57):
    interval = (end - start) / count
    for i in range(count):
        a = start + i * interval
        plate.line(arc(center, radius, a, a + duty * interval), width, tone)


def trigram(plate, center, angle, lines):
    radial = np.array((cos(angle), sin(angle)))
    tangent = np.array((-sin(angle), cos(angle)))
    for row, solid in enumerate(lines):
        point = polar(center, 360 + 11 * row, angle)
        intervals = ((-29, 29),) if solid else ((-29, -6), (6, 29))
        for a, b in intervals:
            plate.fill((point + a * tangent - 2.5 * radial, point + b * tangent - 2.5 * radial,
                        point + b * tangent + 2.5 * radial, point + a * tangent + 2.5 * radial), 213)
            plate.line((point + a * tangent + 3.9 * radial, point + b * tangent + 3.9 * radial),
                       0.75, 100)


def build_tray():
    ink, accent = Engraving(TRAY_SIZE), Engraving(TRAY_SIZE)
    hub = (512, 512)
    rings = ((TRAY_RADIUS, 2.15, 173), (479, 1.15, 104), (469, 0.80, 78),
             (443, 1.55, 156), (435, 1.0, 100), (400, 0.9, 97), (390, 0.84, 85),
             (344, 1.45, 151), (334, 1.0, 100), (314, 0.85, 82), (276, 1.3, 112),
             (260, 0.9, 67), (239, 1.1, 59), (228, 0.85, 42))
    for radius, width, tone in rings:
        ink.ring(hub, radius, width, tone)
    dashed_arc(ink, hub, 251, 0, tau, 120, 1.1, 84, duty=0.37)
    dashed_arc(ink, hub, 319, 0, tau, 96, 0.95, 89, duty=0.38)
    dashed_arc(ink, hub, 429, 0, tau, 144, 1.2, 110, duty=0.42)

    for i in range(72):
        angle = -pi / 2 + i * tau / 72
        major = i % 3 == 0
        ink.line((polar(hub, 446 if major else 461, angle), polar(hub, 477, angle)),
                 1.85 if major else 1.1, 190 if major else 122)
        if major:
            diamond(ink, polar(hub, 438.5, angle), 2.25, 151)
        for half in (0.018, 0.035):
            ink.line((polar(hub, 473, angle + half), polar(hub, 477, angle + half)), 0.77, 82)

    for i, (name, lines) in enumerate(TRIGRAMS):
        angle = -pi / 2 + i * tau / 8
        bearing = angle + pi / 8
        ink.line((polar(hub, 345, bearing), polar(hub, 432, bearing)), 1.15, 123)
        for radius in (354, 409, 422):
            ink.ring(polar(hub, radius, bearing), 2.65, 1, 134)
        trigram(ink, hub, angle, lines)
        letter(ink, name, polar(hub, 414, angle), 24.5, 210)
        for j in (-1, 1):
            p = polar(hub, 414, angle + j * 0.089)
            diamond(ink, p, 2.4, 121)
            ink.dot(polar(hub, 415, angle + j * 0.137), 1.45, 106)
        ink.cut(bow(polar(hub, 242, angle), polar(hub, 273, angle), 0.65), 1.0, 88)
        if i % 2 == 0:
            point = polar(hub, 330, angle)
            accent.ring(point, 6.1, 1.0, 175)
            diamond(accent, point, 3.15, 246, tall=1.25)
            accent.line((polar(hub, 450, angle), polar(hub, 459, angle)), 1.5, 219)
            accent.dot(polar(hub, 480, angle), 1.6, 151)

    for i, name in enumerate(BRANCHES):
        angle = pi / 2 + i * tau / 12
        letter(ink, name, polar(hub, 295, angle), 23.5, 187)
        other = angle + pi / 12
        ink.line((polar(hub, 277, other), polar(hub, 313, other)), 0.9, 102)
        for delta, radius in ((-0.05, 287), (-0.019, 298), (0.04, 304)):
            ink.dot(polar(hub, radius, other + delta), 1.95, 116)
    for i in range(8):
        a = -pi / 2 + i * pi / 4
        points = (polar(hub, 204, a - pi / 8), polar(hub, 224, a), polar(hub, 204, a + pi / 8))
        ink.line(points, 1.0, 38)
        ink.dot(polar(hub, 224, a), 1.85, 58)
    return {"ink": ink.finish(), "accent": accent.finish()}


# Homepage body and source-in Ink gradient stops (js/v1/handArtV1.js).
THEMES = {
    "night": {
        "paper": "#080A0F", "panel": "#10141E", "text": "#EFE7D8", "muted": "#B1A58F",
        "rule": "#373024", "gold": "#E6C27A", "cyan": "#77BBD1", "red": "#EE584A",
        "body": ("#151A26", "#0D111A", "#080A10"),
        "cash": ("#493826", "#2A2118", "#18100C"),
        "side": ((0, "#F0E0BE", 0.095), (0.45, "#FFFFFF", 0), (0.85, "#030408", 0.34),
                 (1, "#020306", 0.48)),
        "ink": ((0, "#FAF0D7"), (0.42, "#EAD29B"), (0.75, "#C8A564"), (1, "#988159")),
        "cash_ink": ((0, "#FBF1DB"), (0.42, "#EBD3A0"), (0.75, "#CC9C6A"), (1, "#9B7A5A")),
        "ink_opacity": 0.98, "ao": ("#020307", 0.24), "cuff": (0.32, 0.18, "#04060C"),
    },
    "day": {
        "paper": "#F3F1E8", "panel": "#ECE7D9", "text": "#1E1D1A", "muted": "#62594B",
        "rule": "#D6CCB5", "gold": "#B08234", "cyan": "#1E435A", "red": "#B7281F",
        "body": ("#F8F5ED", "#F4F0E5", "#EEE9DC"),
        "cash": ("#F4E7CC", "#E2CEA5", "#C9B087"),
        "side": ((0, "#FFFEF8", 0.35), (0.48, "#FFFFFF", 0), (0.82, "#262A2E", 0.09),
                 (1, "#1A1E22", 0.15)),
        "ink": ((0, "#163950"), (0.55, "#1F4B66"), (1, "#2D556D")),
        "cash_ink": ((0, "#1D1A17"), (0.55, "#2A2420"), (1, "#3A322C")),
        "ink_opacity": 0.96, "ao": ("#262018", 0.075), "cuff": (0.08, 0.04, "#1C222A"),
    },
}

ASSET_GROUPS = {
    "turtle-shell": (SHELL_SIZE, ("mask", "ink", "accent")),
    "coin-front": (COIN_SIZE, ("mask", "ink", "accent")),
    "coin-back": (COIN_SIZE, ("mask", "ink", "accent")),
    "bagua-tray": (TRAY_SIZE, ("ink", "accent")),
}
INK_LIMITS = {"turtle-shell": (0.08, 0.38), "coin-front": (0.10, 0.45),
              "coin-back": (0.10, 0.45), "bagua-tray": (0.03, 0.22)}


def rgb(color):
    return np.asarray(ImageColor.getrgb(color), dtype=np.float32)


def gradient(at, stops):
    positions, colors = zip(*stops, strict=True)
    return np.stack([np.interp(at, positions, values) for values in np.asarray(colors).T], axis=-1)


def compose_figure(channels, theme, kind, *, canvas_size=None):
    mask = channels["mask"]
    width, height = canvas_size or mask.size
    y, x = np.ogrid[:height, :width]
    y, x = (y.astype(np.float32) + 0.5) / height, (x.astype(np.float32) + 0.5) / width
    cash = kind == "cash"
    body_colors = theme["cash" if cash else "body"]
    body = gradient((y - 0.08) / 0.92, [(t, rgb(c)) for t, c in zip((0, 0.55, 1), body_colors)])
    dx, dy = 0.68 * width, 0.73 * height
    axis = ((x - 0.16) * width * dx + (y - 0.15) * height * dy) / (dx * dx + dy * dy)
    side = gradient(axis, [(t, (*[v * opacity for v in rgb(c)], opacity))
                           for t, c, opacity in theme["side"]])
    body = body * (1 - side[..., 3:]) + side[..., :3]
    if kind == "hand":
        color, opacity = theme["ao"]
        dist = np.hypot((x - 430 / 840) * width, (y - 597 / 1320) * height)
        ao = (opacity * np.clip((1 - dist / (205 * width / 840)) / 0.92, 0, 1))[..., None]
        body = body * (1 - ao) + rgb(color) * ao
        dark, end, color = theme["cuff"]
        cuff_y = np.minimum(1, (y - 0.65) / 0.30)
        cuff = np.interp(cuff_y, (0, 0.55, 1), (0, dark, end))[..., None]
        body = body * (1 - cuff) + rgb(color) * cuff
    base = Image.fromarray(np.rint(body).astype(np.uint8)).convert("RGBA")
    base.putalpha(mask.resize((width, height), LANCZOS))

    ink_colors = theme["cash_ink" if cash else "ink"]
    tinted = gradient((y - 0.08) / 0.88, [(t, rgb(c)) for t, c in ink_colors])
    ink = Image.fromarray(np.rint(tinted).astype(np.uint8)).resize((width, height), Image.Resampling.NEAREST)
    alpha = channels["ink"].resize((width, height), LANCZOS)
    ink.putalpha(alpha.point([round(a * theme["ink_opacity"]) for a in range(256)]))
    base.alpha_composite(ink)
    if "accent" in channels:
        base.alpha_composite(rgba(channels["accent"].resize((width, height), LANCZOS), theme["red"]))
    return base


def compose_tray(channels, theme):
    y, x = np.ogrid[:TRAY_SIZE, :TRAY_SIZE]
    radius = np.hypot(x - TRAY_SIZE / 2, y - TRAY_SIZE / 2)
    outer = smoothstep((radius - 244) / 120)[..., None]
    color = rgb(theme["cyan"]) * (1 - outer) + rgb(theme["gold"]) * outer
    result = Image.fromarray(np.rint(color).astype(np.uint8)).convert("RGBA")
    result.putalpha(channels["ink"].point([round(a * 0.72) for a in range(256)]))
    result.alpha_composite(rgba(channels["accent"], theme["red"]))
    return result


def canvas_alpha(path, dimensions):
    with Image.open(path) as image:
        if image.format != "WEBP" or image.mode != "RGBA" or image.size != dimensions:
            raise ValueError(f"{path.name}: expected {dimensions[0]}×{dimensions[1]} RGBA WebP")
        if set(image.getextrema()[:3]) != {(255, 255)}:
            raise ValueError(f"{path.name}: expected white RGB at every alpha")
        alpha = image.getchannel("A")
    if not alpha.getbbox():
        raise ValueError(f"{path.name}: empty alpha")
    return alpha


def check_shell_mask(alpha):
    pixels = np.asarray(alpha)
    edge = int(max(pixels[:8].max(), pixels[-8:].max(), pixels[:, :8].max(), pixels[:, -8:].max()))
    peaks = {}
    for threshold in (1, 128):
        fill = alpha.point([255 if a >= threshold else 0 for a in range(256)])
        seed = (SHELL_SIZE // 2,) * 2
        if fill.getpixel(seed) != 255:
            raise ValueError("turtle-shell-mask.webp: missing center")
        ImageDraw.floodfill(fill, seed, 0)
        if fill.getbbox():
            raise ValueError(f"turtle-shell-mask.webp: disconnected mask at alpha ≥ {threshold}")
        peaks[str(threshold)] = 1
    if edge != 0:
        raise ValueError("turtle-shell-mask.webp: alpha spills into the outer 8px")
    return {"components_by_alpha_threshold": peaks, "outer_8px_max_alpha": edge,
            "sdf_inset_px": SHELL_INSET}


def check_coins(front, back, hole_gate):
    details = {}
    for face, channels in (("front", front), ("back", back)):
        for channel, alpha in channels.items():
            pixels = np.asarray(alpha)
            checks = {}
            for side in (90, 96):
                start, end = COIN_CENTER - side // 2, COIN_CENTER + side // 2
                checks[f"center_{side}px_max_alpha"] = int(pixels[start:end, start:end].max())
            checks["rounded_hole_max_alpha"] = int(pixels[hole_gate == 0].max())
            if any(checks.values()):
                raise ValueError(f"coin-{face}-{channel}.webp: alpha inside the square hole")
            details[f"coin-{face}-{channel}.webp"] = checks
    front_alpha, back_alpha = (np.asarray(channels["mask"]) for channels in (front, back))
    front_body, back_body = front_alpha >= 128, back_alpha >= 128
    iou = float(np.count_nonzero(front_body & back_body) / np.count_nonzero(front_body | back_body))
    equal = bool(np.array_equal(front_alpha, back_alpha))
    if iou < 0.998 or not equal:
        raise ValueError(f"coin masks must be pixel-identical, IoU={iou:.6f}")
    return {"hole_channels": details, "mask_iou": iou, "mask_pixel_identical": equal}


def verify_assets(hole_gate):
    groups, metrics = {}, {}
    for name, (size, labels) in ASSET_GROUPS.items():
        group = {}
        for label in labels:
            filename = f"{name}-{label}.webp"
            alpha = canvas_alpha(OUTPUT / filename, (size, size))
            pixels = np.asarray(alpha)
            coverage = np.count_nonzero(pixels) / pixels.size
            visible = np.count_nonzero(pixels >= 32) / pixels.size
            stats = {
                "size_px": [size, size], "mode": "RGBA", "rgb": [255, 255, 255],
                "bounds_px": list(alpha.getbbox()), "max_alpha": int(pixels.max()),
                "coverage_alpha_gt_0": round(coverage, 6),
                "coverage_alpha_ge_32": round(visible, 6),
                "mean_alpha": round(float(pixels.mean()), 4),
            }
            if label == "ink":
                lower, upper = INK_LIMITS[name]
                if not lower <= visible <= upper:
                    raise ValueError(f"{filename}: visible ink {visible:.2%} outside {lower:.0%}–{upper:.0%}")
                stats["coverage_alpha_ge_32_limits"] = [lower, upper]
            group[label] = alpha
            metrics[filename] = stats
        groups[name] = group
    checks = {
        "webp_count": len(metrics), "all_rgba_white_rgb_nonempty": True,
        "shell_mask": check_shell_mask(groups["turtle-shell"]["mask"]),
        "coins": check_coins(groups["coin-front"], groups["coin-back"], hole_gate),
    }
    return groups, metrics, checks


@lru_cache(maxsize=None)
def caption_font(size, chinese):
    names = ("simkai.ttf", "simsun.ttc", "NotoSerifSC-VF.ttf") if chinese else ("georgia.ttf", "segoeui.ttf")
    for name in names:
        try:
            return ImageFont.truetype(str(FONTS / name), size)
        except OSError:
            continue
    return None if chinese else ImageFont.load_default(size=size)


def label(draw, center, chinese, english, size, color, anchor="mm"):
    font = caption_font(size, True)
    draw.text(center, chinese if font else english, font=font or caption_font(size, False),
              fill=color, anchor=anchor)


def place(canvas, piece, center):
    x, y = center
    canvas.alpha_composite(piece, (round(x - piece.width / 2), round(y - piece.height / 2)))


def theater_frame(draw, box, theme):
    x0, y0, x1, y1 = box
    draw.rectangle(box, fill=theme["panel"], outline=theme["rule"])
    for x, dx in ((x0, 1), (x1, -1)):
        for y, dy in ((y0, 1), (y1, -1)):
            draw.line(((x + 4 * dx, y + 16 * dy), (x + 4 * dx, y + 4 * dy),
                       (x + 17 * dx, y + 4 * dy)), fill=theme["gold"])


def plate_sample(piece, box, theme, stripe=False):
    alpha = piece.crop(box)
    enlarged = alpha.resize((alpha.width * 3, alpha.height * 3), LANCZOS)
    swatch = Image.new("RGBA", enlarged.size, theme["paper"])
    if stripe:
        draw = ImageDraw.Draw(swatch)
        for x in range(-swatch.height, swatch.width, 26):
            draw.line(((x, swatch.height), (x + swatch.height, 0)), fill=theme["cyan"], width=7)
            draw.line(((x + 11, swatch.height), (x + 11 + swatch.height, 0)),
                      fill=theme["rule"], width=2)
    swatch.alpha_composite(enlarged)
    return swatch


def render_qa_panel(groups, hand_channels, name):
    theme = THEMES[name]
    panel = Image.new("RGBA", (1100, 1400), theme["paper"])
    draw = ImageDraw.Draw(panel)
    title, eng = ("夜观 · 玄墨", "Ink Night") if name == "night" else ("昼览 · 绢本", "Silk Paper")
    label(draw, (37, 48), title, eng, 37, theme["text"], anchor="lm")
    label(draw, (1060, 48), "掌中乾坤 · 玄龟摇钱", "LIUYAO / ENGRAVING",
          21, theme["muted"], anchor="rm")
    draw.line((36, 80, 1064, 80), fill=theme["rule"])
    theater_frame(draw, (36, 96, 670, 675), theme)
    theater_frame(draw, (692, 96, 1064, 675), theme)
    label(draw, (353, 124), "玄龟背甲 · 八卦铜盘", "Shell and trigram dial", 22, theme["text"])
    label(draw, (878, 124), "首页左掌", "Homepage left hand", 22, theme["text"])

    shell = compose_figure(groups["turtle-shell"], theme, "shell")
    tray = compose_tray(groups["bagua-tray"], theme)
    place(panel, tray.resize((542, 521), LANCZOS), (353, 402))
    place(panel, shell.resize((429, 429), LANCZOS), (353, 402))
    hand = compose_figure(hand_channels, theme, "hand", canvas_size=(510, 802))
    crop = hand.getbbox()
    hand = hand.crop((crop[0], crop[1], crop[2], min(crop[3], crop[1] + 641)))
    hand.thumbnail((300, 516), LANCZOS)
    place(panel, hand, (878, 402))

    theater_frame(draw, (36, 692, 1064, 982), theme)
    coins = [compose_figure(groups[f"coin-{face}"], theme, "cash") for face in ("front", "back")]
    for i, (coin, label_zh, label_en) in enumerate(zip(
        coins, ("字 · 阴", "背 · 阳"), ("Obverse", "Reverse"), strict=True
    )):
        x = 173 + 252 * i
        place(panel, coin.resize((256, 256), LANCZOS), (x, 824))
        label(draw, (x, 956), label_zh, label_en, 21, theme["text"])
    draw.line((570, 722, 570, 952), fill=theme["rule"])
    label(draw, (817, 731), "舞台实寸 · 42 px", "Stage scale · 42 px", 23, theme["text"])
    place(panel, tray.resize((253, 192), LANCZOS), (817, 850))
    for x, coin, label_zh, label_en in zip((758, 876), coins, ("字", "背"), ("Front", "Back"), strict=True):
        place(panel, coin.resize((48, 48), LANCZOS), (x, 850))
        label(draw, (x, 956), label_zh, label_en, 17, theme["muted"])

    label(draw, (40, 1010), "缘盾与边缘 · 3×", "Scutes and edge · 3×", 21, theme["text"], anchor="lm")
    label(draw, (657, 1010), "方孔透底 · 3×", "Open cash hole · 3×", 21, theme["text"], anchor="lm")
    for piece, area, position, stripes in (
        (shell, (701, 494, 891, 612), (36, 1030), False),
        (coins[1], (196, 196, 316, 316), (655, 1030), True),
    ):
        sample = plate_sample(piece, area, theme, stripe=stripes)
        panel.alpha_composite(sample, position)
        x, y = position
        draw.rectangle((x, y, x + sample.width - 1, y + sample.height - 1), outline=theme["rule"])
    return panel


def write_preview(groups):
    hand_channels = {}
    for channel in ("ink", "mask"):
        path = ROOT / "assets" / "hd_hands" / f"left-open-{channel}-2k.webp"
        with Image.open(path) as image:
            hand_channels[channel] = image.getchannel("A")
    preview = Image.new("RGB", (2200, 1400))
    for i, name in enumerate(("night", "day")):
        preview.paste(render_qa_panel(groups, hand_channels, name).convert("RGB"), (1100 * i, 0))
    destination = OUTPUT / "_qa_preview.png"
    preview.save(destination, optimize=True)
    with Image.open(destination) as image:
        image.load()
        if image.format != "PNG" or image.size != (2200, 1400):
            raise ValueError("QA preview must be a 2200×1400 PNG")


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    coin_mask, hole_gate = coin_geometry()
    assets = {
        "turtle-shell": build_shell(),
        "coin-front": build_coin(engrave_coin_front, coin_mask, hole_gate),
        "coin-back": build_coin(engrave_coin_back, coin_mask, hole_gate),
        "bagua-tray": build_tray(),
    }
    for name, channels in assets.items():
        for label, alpha in channels.items():
            rgba(alpha).save(OUTPUT / f"{name}-{label}.webp", format="WEBP",
                             lossless=True, quality=100, method=6, exact=True)

    groups, metrics, checks = verify_assets(hole_gate)
    write_preview(groups)
    characters = COIN_LEGEND + "".join(name for name, _ in TRIGRAMS) + BRANCHES
    manifest = {
        "version": 1, "generator": "scripts/build_liuyao_assets.py", "supersample": SCALE,
        "encoding": "Lossless WebP, RGBA white RGB with artwork in Alpha",
        "geometry": {
            "shell": {"vertebral_scutes": 5, "costal_scutes": 8, "marginal_scutes": MARGINAL_SCALES},
            "coin": {"center_px": [COIN_CENTER] * 2, "outer_radius_px": COIN_RADIUS,
                     "rim_inner_radius_px": COIN_RIM, "hole_half_px": HOLE_HALF,
                     "hole_corner_px": HOLE_CORNER, "hole_rim_half_px": INNER_RIM},
            "tray": {"outer_radius_px": TRAY_RADIUS, "ticks": 72, "major_ticks": 24},
        },
        "glyph_sources": {char: font_glyph(char)[1] for char in characters},
        "assets": metrics, "checks": checks,
        "preview": {"file": "_qa_preview.png", "size_px": [2200, 1400],
                    "stage_coin_diameter_px": 42, "detail_scale": 3},
    }
    (OUTPUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Verified {len(metrics)} WebPs and the 2200×1400 QA preview.")


if __name__ == "__main__":
    main()
