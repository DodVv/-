"""Build the left-hand Ink and Mask WebPs. Requires Pillow, NumPy and OpenCV."""

import argparse
import json
from pathlib import Path
import tempfile

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
OUTPUT = ASSETS / "hd_hands"
OPEN_SIZE = (1680, 2640)
SEQ_SIZE = (1260, 1980)
COUNT = 25
WRIST_Y = 770
LOCK_Y = round(1.5 * WRIST_Y)
QA_FRAMES = (0, 4, 8, 12, 16, 20, 24)
OPEN_INK = "left-open-ink-2k.webp"
OPEN_MASK = "left-open-mask-2k.webp"
SEQ_INK = "left-seq-ink-{i2}.webp"
SEQ_MASK = "left-seq-mask-{i2}.webp"
# The clench51 timing table from js/v1/handArtV1.js, paired with the source assets.
GOOD_FRAMES = (
    *range(29), 34, 35, *range(39, 51),
)
GOOD_CUM_MOTION = (
    0.0000, 0.0113, 0.0183, 0.0248, 0.0302, 0.0758, 0.1204, 0.1647, 0.2084, 0.2522,
    0.2968, 0.3107, 0.3237, 0.3371, 0.3502, 0.3645, 0.3786, 0.3991, 0.4183, 0.4366,
    0.4548, 0.4735, 0.4908, 0.5018, 0.5126, 0.5224, 0.5310, 0.5398, 0.5504,
    0.6735, 0.7035,
    0.8290, 0.8582, 0.8707, 0.8839, 0.8971, 0.9102, 0.9242, 0.9481, 0.9618, 0.9743,
    0.9867, 1.0000,
)


def select_frames():
    n = len(GOOD_FRAMES)
    k = COUNT
    targets = np.linspace(0, 1, k)
    dp = np.full((k, n), 1e9)
    prev = np.full((k, n), -1, dtype=int)
    dp[0, 0] = 0.0
    for step in range(1, k):
        for j in range(step, n - (k - 1 - step)):
            cost = (GOOD_CUM_MOTION[j] - targets[step]) ** 2
            best_i = int(np.argmin(dp[step - 1, step - 1:j])) + (step - 1)
            dp[step, j] = dp[step - 1, best_i] + cost
            prev[step, j] = best_i
    idx = n - 1
    chosen = []
    for step in range(k - 1, -1, -1):
        chosen.append(GOOD_FRAMES[idx])
        idx = prev[step, idx]
    chosen.reverse()
    return chosen


def read_alpha(path):
    with Image.open(path) as image:
        return np.array(image.getchannel("A"))


def resize_ink(alpha, size):
    return np.asarray(Image.fromarray(alpha).resize(size, Image.Resampling.LANCZOS))


def sharpen(alpha, *, still):
    ink = alpha.astype(np.float32) / 255
    if still:
        fine = cv2.GaussianBlur(ink, (0, 0), 0.85)
        broad = cv2.GaussianBlur(ink, (0, 0), 2.0)
        ink += 0.72 * (ink - fine) + 0.22 * (fine - broad)
        contrast = 0.24
        ink = np.clip((ink - 0.05) / 0.95, 0, 1)
        curve = ink * ink * (3 - 2 * ink)
        return np.rint(255 * (ink + contrast * (curve - ink))).astype(np.uint8)

    # Sequence frames from clench51 have wider/softer strokes than v1-left-open.png.
    # Focus bloated contours onto their medial ridge (~2.8-3.2px at 1260x1980) while
    # preserving thin interior palm creases untouched.
    fine = cv2.GaussianBlur(ink, (0, 0), 0.90)
    ink = np.clip(ink + 0.68 * (ink - fine), 0, 1)
    bw = (ink >= 0.22).astype(np.uint8)
    dt = cv2.distanceTransform(bw, cv2.DIST_L2, 5)
    k17 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    local_r = cv2.dilate(dt, k17)
    target_half_w = 1.32
    excess = np.maximum(0.0, local_r - target_half_w)
    keep = smoothstep((dt - excess * 0.96 + 0.36) / 0.92)
    bloat_blend = smoothstep((local_r - target_half_w) / 0.75)
    focused = ink * (1.0 - bloat_blend * (1.0 - keep))
    focused = np.clip((focused - 0.06) / 0.88, 0, 1)
    curve = focused * focused * (3 - 2 * focused)
    return np.rint(255 * (0.76 * focused + 0.24 * curve)).astype(np.uint8)


def _flood_solid(alpha, threshold, radius, ref_lower=None):
    wall = (alpha >= threshold).astype(np.uint8)
    if ref_lower is not None:
        wall[WRIST_Y - 10:] |= ref_lower[WRIST_Y - 10:]
    pad = radius + 2
    wall = np.pad(wall, pad)
    cuff = np.flatnonzero(wall[-pad - 1])
    if len(cuff):
        # Close the cropped cuff one row outside the artwork. The padded border stays exterior.
        wall[-pad, cuff[0]:cuff[-1] + 1] = 1
    if radius > 0:
        element = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1,) * 2)
        wall = cv2.morphologyEx(wall, cv2.MORPH_CLOSE, element)
    cv2.floodFill(wall, None, (0, 0), 2, flags=4)
    filled = (wall[pad:-pad, pad:-pad] != 2).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(filled, connectivity=8)
    if n <= 1:
        return np.zeros_like(alpha, dtype=np.uint8)
    largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    return (labels == largest).astype(np.uint8)


def solid_outline(alpha, *, ref_lower=None, is_open=False):
    # Safe upper-bound mask ensures no finger interior leaks; candidate pass minimizes closing
    # so narrow inter-finger gaps (inscribed radius <= 12px) remain 100% open without webbing.
    safe = _flood_solid(alpha, 16 if is_open else 20, 2 if is_open else 3, ref_lower)
    candidates = (
        ((32, 0), (26, 0), (32, 1), (24, 1), (18, 2))
        if is_open
        else ((32, 1), (28, 1), (24, 1), (22, 1), (20, 2))
    )
    chosen = safe
    for thr, rad in candidates:
        cand = _flood_solid(alpha, thr, rad, ref_lower)
        if cand[585, 430] != 1 or int(cand[:WRIST_Y - 20].sum()) < 130000:
            continue
        lost = ((safe == 1) & (cand == 0)).astype(np.uint8)
        lost[WRIST_Y - 15:] = 0
        n, labels, stats, _ = cv2.connectedComponentsWithStats(lost, connectivity=8)
        hollow = False
        for cid in range(1, n):
            if stats[cid, cv2.CC_STAT_AREA] < 600:
                continue
            comp = (labels == cid).astype(np.uint8)
            max_r = float(cv2.distanceTransform(comp, cv2.DIST_L2, 5).max())
            if max_r >= 15.0:
                hollow = True
                break
        if not hollow:
            chosen = cand
            break

    # Strip 1px exterior hair/fuzz spurs while preserving fingertips and keeping solid interior.
    k3 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    opened = cv2.morphologyEx(chosen, cv2.MORPH_OPEN, k3)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(opened, connectivity=8)
    largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    clean = (labels == largest).astype(np.uint8)
    ff = np.pad(clean, 2)
    cv2.floodFill(ff, None, (0, 0), 2, flags=4)
    clean = (ff[2:-2, 2:-2] != 2).astype(np.uint8)
    return clean * 255


def compute_sdf(solid, size, *, still):
    binary = (solid >= 128).astype(np.uint8)
    # Pad exterior slightly so bottom cuff stays solid all the way to the frame edge.
    pad = 16
    padded = np.pad(binary, ((pad, 0), (pad, pad)), mode="constant", constant_values=0)
    padded = np.pad(padded, ((0, pad), (0, 0)), mode="edge")
    dist_in = cv2.distanceTransform(padded, cv2.DIST_L2, 5)[pad:-pad, pad:-pad]
    dist_out = cv2.distanceTransform(1 - padded, cv2.DIST_L2, 5)[pad:-pad, pad:-pad]
    sdf_small = (dist_in - dist_out).astype(np.float32)
    scale = size[0] / solid.shape[1]
    sdf = cv2.resize(sdf_small, size, interpolation=cv2.INTER_CUBIC) * scale
    sigma = 1.65 if still else 1.35
    return cv2.GaussianBlur(sdf, (0, 0), sigma)


def mask_from_sdf(sdf, *, still):
    # Inset mask slightly inside stroke centerline so crisp ink outlines wrap cleanly over mask edge.
    inset = 1.65 if still else 1.25
    aa = 1.8 if still else 1.6
    cov = smoothstep((sdf - inset) / aa + 0.5)
    mask = np.rint(255 * cov).astype(np.uint8)
    # Remove any tiny detached islands (at alpha>=128 or >0) created at acute sleeve/edge corners.
    for thr in (128, 1):
        nz = (mask >= thr).astype(np.uint8)
        n, labels, stats, _ = cv2.connectedComponentsWithStats(nz, connectivity=8)
        if n > 2:
            largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
            stray = ((labels > 0) & (labels != largest)).astype(np.uint8)
            if thr == 128:
                stray = cv2.dilate(stray, np.ones((5, 5), np.uint8))
            mask[stray > 0] = 0
    return mask


def gate_ink_by_sdf(ink, sdf, *, still):
    # Preserve 100% of interior linework while zeroing stray halo/dust outside the clean contour.
    pad_out = 2.0 if still else 1.6
    width = 2.4 if still else 2.2
    gate = smoothstep((sdf + pad_out) / width)
    return np.rint(ink.astype(np.float32) * gate).astype(np.uint8)


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def _median_1d(arr, k=11):
    pad = k // 2
    padded = np.pad(arr, pad, mode="edge")
    return np.median(np.lib.stride_tricks.sliding_window_view(padded, k), axis=-1).astype(np.float32)


def wrist_edges(solid):
    band = solid[WRIST_Y - 76:WRIST_Y + 25]
    left = _median_1d(np.argmax(band, axis=1).astype(np.float32), 11)
    right = _median_1d((band.shape[1] - 1 - np.argmax(band[:, ::-1], axis=1)).astype(np.float32), 11)
    edges = np.column_stack((left, right)).astype(np.float32)
    return cv2.GaussianBlur(edges, (1, 15), 3.6)


def align_wrist(ink, solid, open_edges):
    edges = wrist_edges(solid)
    center_shift = float(np.median((open_edges - edges)[68:78].mean(axis=1)))
    y, x = np.indices(ink.shape, dtype=np.float32)
    map_x = x - center_shift
    start = WRIST_Y - 76
    end = WRIST_Y + 25
    # Match both edges smoothly through and past the forearm lock band to prevent any step/spur.
    fit = smoothstep(np.arange(len(edges), dtype=np.float32)[:, None] / 52)
    target = edges + center_shift + fit * (open_edges - edges - center_shift)
    source_width = np.maximum(1.0, (edges[:, 1] - edges[:, 0]))[:, None]
    target_width = np.maximum(1.0, (target[:, 1] - target[:, 0]))[:, None]
    map_x[start:end] = edges[:, :1] + (x[start:end] - target[:, :1]) * source_width / target_width
    return (
        cv2.remap(ink, map_x, y, cv2.INTER_CUBIC),
        cv2.remap(solid, map_x, y, cv2.INTER_LINEAR),
        center_shift,
    )


def lock_forearm(moving, reference):
    start = LOCK_Y - 45
    fade = smoothstep(np.arange(LOCK_Y - start, dtype=np.float32)[:, None] / (LOCK_Y - start))
    moving[start:LOCK_Y] = np.rint(
        moving[start:LOCK_Y] * (1 - fade) + reference[start:LOCK_Y] * fade
    ).astype(np.uint8)
    moving[LOCK_Y:] = reference[LOCK_Y:]
    return moving


def lock_forearm_sdf(moving_sdf, reference_sdf):
    start = LOCK_Y - 60
    fade = smoothstep(np.arange(LOCK_Y - start, dtype=np.float32)[:, None] / (LOCK_Y - start))
    blended = moving_sdf.copy()
    blended[start:LOCK_Y] = moving_sdf[start:LOCK_Y] * (1 - fade) + reference_sdf[start:LOCK_Y] * fade
    blended[LOCK_Y:] = reference_sdf[LOCK_Y:]
    return blended


def write_layer(name, alpha, quality):
    path = OUTPUT / name
    image = Image.new("RGBA", alpha.shape[::-1], (255, 255, 255, 255))
    image.putalpha(Image.fromarray(alpha))
    image.save(path, format="WEBP", quality=quality, method=4, alpha_quality=100, exact=True)
    with Image.open(path) as decoded:
        pixels = np.asarray(decoded)
    if pixels.shape != (*alpha.shape, 4) or pixels[..., :3].min() != 255:
        raise RuntimeError(f"{name}: expected pure white RGBA")
    decoded_alpha = pixels[..., 3]
    if not np.array_equal(alpha, decoded_alpha):
        raise RuntimeError(f"{name}: WebP round-trip changed alpha")
    return decoded_alpha


def inspect_mask(alpha, name):
    scale = alpha.shape[1] / 840
    center = int(alpha[round(585 * scale), round(430 * scale)])
    corners = alpha[np.ix_([0, -1], [0, -1])].ravel().tolist()
    solid = (alpha >= 128).astype(np.uint8)
    components = cv2.connectedComponents(solid, connectivity=8)[0] - 1
    expected_interior = cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    nonopaque = int(np.count_nonzero((expected_interior == 1) & (alpha != 255)))
    top_y = int(np.flatnonzero(solid.any(axis=1))[0])
    reaches_bottom = bool(solid[-1].any())
    cv2.floodFill(solid, None, (0, 0), 2, flags=4)
    holes = int(np.count_nonzero(solid == 0))
    checks = {
        "palm_center_alpha": center, "corner_alpha": corners, "components": components,
        "hole_pixels": holes, "nonopaque_interior_pixels": nonopaque,
        "reaches_bottom": reaches_bottom, "top_y": top_y,
    }
    if center != 255 or any(corners) or components != 1 or holes or nonopaque or not reaches_bottom:
        raise RuntimeError(f"{name}: mask integrity failed: {checks}")
    return checks


def lap_var(alpha):
    return round(float(cv2.Laplacian(alpha, cv2.CV_32F).var()), 2)


def theme_image(ink, mask, *, night, size):
    w, h = size
    dark, paper = "#080a0f", "#F3F1E8"
    canvas = Image.new("RGB", size, dark if night else paper)
    draw = ImageDraw.Draw(canvas)
    ring = "#75582e" if night else "#b29863"
    x, y, r = round(w * 0.51), round(h * 0.43), round(w * 0.38)
    for radius in (r, round(r * 0.87)):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), outline=ring)
    angles = np.arange(8) * np.pi / 4 + np.pi / 8
    points = [(x + r * np.cos(a), y + r * np.sin(a)) for a in angles]
    for i, point in enumerate(points):
        draw.line([point, points[(i + 3) % 8]], fill=ring)
    bounds = (0, 0, w, h)
    canvas.paste("#1b292b" if night else "#e8dfc6", bounds, mask.resize(size, Image.Resampling.LANCZOS))
    stroke = "#f6deab" if night else "#193f4a"
    canvas.paste(stroke, bounds, ink.resize(size, Image.Resampling.LANCZOS))
    return canvas


def mask_overlay(ink, mask, size):
    canvas = Image.new("RGB", size, "#202a3b")
    draw = ImageDraw.Draw(canvas)
    w, h = size
    for y in range(0, h, 12):
        for x in range(0, w, 12):
            if (x + y) % 24 == 0:
                draw.rectangle((x, y, x + 11, y + 11), fill="#344057")
    blue = mask.resize(size, Image.Resampling.LANCZOS).point(lambda value: value * 0.80)
    red = ink.resize(size, Image.Resampling.LANCZOS).point(lambda value: value * 0.9)
    canvas.paste("#397bd6", (0, 0, w, h), blue)
    canvas.paste("#ff594f", (0, 0, w, h), red)
    return canvas


def write_preview(path):
    sheet = Image.new("RGB", (1672, 1290), "#11151d")
    draw = ImageDraw.Draw(sheet)
    title = ImageFont.load_default(size=23)
    label = ImageFont.load_default(size=17)
    with Image.open(OUTPUT / OPEN_INK) as src_ink, Image.open(OUTPUT / OPEN_MASK) as src_mask:
        ink, mask = src_ink.getchannel("A"), src_mask.getchannel("A")
    for x, name, night in ((24, "Night", True), (404, "Day", False)):
        draw.text((x, 18), name, font=title, fill="#f4e8cf")
        sheet.paste(theme_image(ink, mask, night=night, size=(350, 550)), (x, 51))
    for y, name, box in (
        (51, "Fingertips  /  200%", (552, 253, 954, 377)),
        (335, "Palm lines  /  200%", (572, 956, 974, 1080)),
    ):
        draw.text((818, y - 27), name, font=label, fill="#f4e8cf")
        size = ((box[2] - box[0]) * 2, (box[3] - box[1]) * 2)
        detail = Image.new("RGB", size, "#080a0f")
        detail.paste("#1b292b", (0, 0, *size), mask.crop(box).resize(size, Image.Resampling.BICUBIC))
        detail.paste("#f6deab", (0, 0, *size), ink.crop(box).resize(size, Image.Resampling.BICUBIC))
        sheet.paste(detail, (818, y))

    draw.text((24, 628), "Night sequence", font=title, fill="#f4e8cf")
    draw.text((24, 963), "Coverage check  /  blue mask + red ink", font=title, fill="#f4e8cf")
    size = (162, 255)
    for col, frame in enumerate(QA_FRAMES):
        i2 = f"{frame:02d}"
        x = 24 + col * 234
        with Image.open(OUTPUT / SEQ_INK.format(i2=i2)) as src_ink, Image.open(
            OUTPUT / SEQ_MASK.format(i2=i2)
        ) as src_mask:
            ink, mask = src_ink.getchannel("A"), src_mask.getchannel("A")
        draw.text((x, 666), i2, font=label, fill="#f4e8cf")
        sheet.paste(theme_image(ink, mask, night=True, size=size), (x, 691))
        sheet.paste(mask_overlay(ink, mask, size), (x, 1000))
    sheet.save(path)


def write_manifest(frames, metrics, webp_bytes):
    relative = OUTPUT.relative_to(ROOT).as_posix()
    manifest = {
        "open2k": {
            "width": OPEN_SIZE[0], "height": OPEN_SIZE[1],
            "ink": f"{relative}/{OPEN_INK}", "mask": f"{relative}/{OPEN_MASK}",
        },
        "seq": {
            "count": COUNT, "width": SEQ_SIZE[0], "height": SEQ_SIZE[1],
            "inkPattern": f"{relative}/{SEQ_INK}", "maskPattern": f"{relative}/{SEQ_MASK}",
            "sourceFrames": frames,
        },
        "metrics": metrics,
    }
    metrics["total_size_mb"] = round(webp_bytes / 1_000_000, 3)
    payload = json.dumps(manifest, indent=2) + "\n"
    metrics["total_size_mb"] = round((webp_bytes + len(payload)) / 1_000_000, 3)
    if webp_bytes + len(payload) > 10_000_000:
        raise RuntimeError(f"Asset pack exceeds 10 MB: {metrics['total_size_mb']} MB")
    (OUTPUT / "manifest.json").write_bytes((json.dumps(manifest, indent=2) + "\n").encode("utf-8"))


def build(qa_path):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    frames = select_frames()
    alpha = read_alpha(ASSETS / "v1-left-open.png")
    solid = solid_outline(alpha, is_open=True)
    open_lower = (solid > 0).astype(np.uint8)
    open_edges = wrist_edges(solid)
    open_sdf = compute_sdf(solid, OPEN_SIZE, still=True)
    ink = write_layer(
        OPEN_INK,
        gate_ink_by_sdf(sharpen(resize_ink(alpha, OPEN_SIZE), still=True), open_sdf, still=True),
        95,
    )
    mask = write_layer(OPEN_MASK, mask_from_sdf(open_sdf, still=True), 92)
    still_checks = inspect_mask(mask, OPEN_MASK)
    still_lap = lap_var(ink)
    print(f"open2k  lap_var={still_lap}  {still_checks}", flush=True)

    reference_ink = resize_ink(ink, SEQ_SIZE)
    reference_mask = cv2.resize(mask, SEQ_SIZE, interpolation=cv2.INTER_AREA)
    reference_sdf = compute_sdf(solid, SEQ_SIZE, still=False)
    webp_bytes = sum((OUTPUT / name).stat().st_size for name in (OPEN_INK, OPEN_MASK))
    sequence_checks = []
    laps = []
    for index, frame in enumerate(frames):
        i2 = f"{index:02d}"
        ink, mask, shift = reference_ink, reference_mask, 0.0
        if index:
            alpha = read_alpha(ASSETS / "clench51" / f"v1-left-{frame:02d}.webp")
            solid = solid_outline(alpha, ref_lower=open_lower, is_open=False)
            alpha, solid, shift = align_wrist(alpha, solid, open_edges)
            sdf = lock_forearm_sdf(compute_sdf(solid, SEQ_SIZE, still=False), reference_sdf)
            raw_ink = gate_ink_by_sdf(sharpen(resize_ink(alpha, SEQ_SIZE), still=False), sdf, still=False)
            ink = lock_forearm(raw_ink, reference_ink)
            mask = mask_from_sdf(sdf, still=False)
            mask[LOCK_Y:] = reference_mask[LOCK_Y:]
        ink_name, mask_name = SEQ_INK.format(i2=i2), SEQ_MASK.format(i2=i2)
        ink, mask = write_layer(ink_name, ink, 88), write_layer(mask_name, mask, 85)
        locked = np.array_equal(ink[LOCK_Y:], reference_ink[LOCK_Y:]) and np.array_equal(
            mask[LOCK_Y:], reference_mask[LOCK_Y:]
        )
        if not locked:
            raise RuntimeError(f"seq {i2}: forearm lock failed")
        if index == 0 and not (
            np.array_equal(ink, reference_ink) and np.array_equal(mask, reference_mask)
        ):
            raise RuntimeError("seq 00 differs from the downsampled 2K layers")
        checks = inspect_mask(mask, mask_name)
        sequence_checks.append(checks)
        laps.append(lap_var(ink))
        webp_bytes += (OUTPUT / ink_name).stat().st_size + (OUTPUT / mask_name).stat().st_size
        print(f"seq {i2}  source={frame:02d}  wrist_dx={shift:+.2f}  lap_var={laps[-1]}  {checks}", flush=True)

    top_y = [checks["top_y"] for checks in sequence_checks]
    steps = np.diff(top_y)
    metrics = {
        "open2k_lap_var": still_lap,
        "seq_lap_var_min": min(laps),
        "seq_lap_var_median": round(float(np.median(laps)), 2),
        "seq_lap_var": laps,
        "seq_top_y": top_y,
        "seq_top_y_monotonic": bool(np.all(steps >= 0)),
        "seq_top_y_max_step": int(np.max(np.abs(steps))),
        "seq00_matches_downsampled_open": True,
        "forearm_lock_start_y": LOCK_Y,
        "forearm_pixel_lock": True,
        "mask_integrity": {"open2k": still_checks, "seq": sequence_checks},
    }
    write_manifest(frames, metrics, webp_bytes)
    write_preview(qa_path)
    print(f"sourceFrames={frames}")
    print(f"seq_top_y={top_y}  deltas={steps.tolist()}  monotonic={metrics['seq_top_y_monotonic']}")
    print(f"lap_var open2k={still_lap}, seq min={min(laps)}, median={metrics['seq_lap_var_median']}")
    print(f"total_size_mb={metrics['total_size_mb']:.3f}  forearm_lock_y={LOCK_Y}  QA={qa_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--qa", type=Path, default=Path(tempfile.gettempdir()) / "hd_hands_qa.png")
    build(parser.parse_args().qa)
