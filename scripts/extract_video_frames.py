"""Export aligned 9:16 first/last reference frames for AI video generation, and
extract a smooth 51-frame transparent left+right WebP clench sequence from the
resulting MP4 video.

Usage:
  1. Export first/last frames (720x1280 9:16 on #F3F2EC paper):
       python scripts/extract_video_frames.py --export-refs

  2. Extract 51 locked-forearm WebP frames from generated video:
       python scripts/extract_video_frames.py --video assets/video_ref/hand_clench.mp4
"""
import argparse
import os
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
REF_DIR = os.path.join(ASSETS, "video_ref")
OUT_DIR = os.path.join(ASSETS, "clench51")

CW, CH = 840, 1320
# 9:16 portrait canvas for video models (exact scale of 840x1320 centered horizontally)
VW, VH = 720, 1280
PAPER_RGB = (243, 242, 236)
TARGET_FRAMES = 51  # indices 00..50


def load_open_ink():
    im = Image.open(os.path.join(ASSETS, "v1-left-open.png")).convert("RGBA")
    alpha = np.asarray(im, dtype=np.float32)[..., 3] / 255.0
    return np.clip(alpha / 1.18, 0.0, 1.0)


def measure_wrist_at_y(ink: np.ndarray, y: int, thresh: float = 0.20):
    band = ink[max(0, y - 4):min(ink.shape[0], y + 5), :].max(axis=0)
    xs = np.where(band > thresh)[0]
    if len(xs) < 2:
        return ink.shape[1] * 0.38, ink.shape[1] * 0.62
    return float(xs[0]), float(xs[-1])


def find_wrist_row(ink: np.ndarray):
    h, w = ink.shape
    best_y, best_w = int(h * 0.575), 1e9
    for y in range(int(h * 0.48), int(h * 0.72), 4):
        xl, xr = measure_wrist_at_y(ink, y, 0.20)
        span = xr - xl
        if span > w * 0.12 and span < best_w:
            best_w = span
            best_y = y
    xl, xr = measure_wrist_at_y(ink, best_y, 0.20)
    return best_y, 0.5 * (xl + xr), max(20.0, xr - xl)


def composite_to_9x16(rgba_path: str, out_path: str):
    """Place 840x1320 transparent hand onto 720x1280 #F3F2EC paper with forearm
    touching the bottom edge (same scale and anchor for first & last frame)."""
    im = Image.open(rgba_path).convert("RGBA")
    scale = VH / float(CH)  # 1280 / 1320 = 0.9697
    nw = int(round(CW * scale))  # 815 -> slightly wider than 720, crop equal empty side margins
    nh = VH
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    bg = Image.new("RGBA", (VW, VH), (*PAPER_RGB, 255))
    x0 = (VW - nw) // 2
    bg.alpha_composite(resized, (x0, 0))
    bg.convert("RGB").save(out_path, optimize=True)


def extract_ink_from_rgb(rgb: np.ndarray, thresh: float = 9.0, power: float = 0.92) -> np.ndarray:
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    # Estimate local paper brightness from upper/side border margins
    corners = np.concatenate([
        gray[:40, :40].ravel(),
        gray[:40, -40:].ravel(),
        gray[40:160, :30].ravel(),
        gray[40:160, -30:].ravel(),
    ])
    paper = float(np.median(corners))
    ink = np.clip((paper - gray - thresh) / max(45.0, paper - 52.0), 0.0, 1.0)
    return np.power(ink, power)


def unproject_9x16_to_canvas(ink_v: np.ndarray) -> np.ndarray:
    """Inverse of composite_to_9x16: map 720x1280 back into 840x1320."""
    vh, vw = ink_v.shape
    scale = CH / float(vh)
    nw = int(round(vw * scale))
    pil = Image.fromarray(np.clip(ink_v * 255.0, 0, 255).astype(np.uint8), mode="L")
    resized = np.asarray(pil.resize((nw, CH), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0
    canvas = np.zeros((CH, CW), dtype=np.float32)
    x0 = (CW - nw) // 2
    if x0 >= 0:
        canvas[:, x0:x0 + nw] = resized
    else:
        sx = -x0
        canvas[:, :] = resized[:, sx:sx + CW]
    return canvas


def ink_to_rgba(ink: np.ndarray, ink_rgb, mid_rgb, highlight_rgb=None, mirror: bool = False) -> Image.Image:
    if mirror:
        ink = np.fliplr(ink)
    ink_c = np.clip(ink, 0.0, 1.0)
    alpha = np.clip(ink_c * 1.18, 0.0, 1.0)
    t = np.clip((ink_c - 0.14) / 0.74, 0.0, 1.0)[..., None]
    rgb = np.array(mid_rgb, dtype=np.float32) * (1.0 - t) + np.array(ink_rgb, dtype=np.float32) * t
    if highlight_rgb is not None:
        mid_band = np.clip(1.0 - np.abs(ink_c - 0.45) * 3.0, 0.0, 1.0)[..., None] * 0.18
        rgb = rgb * (1.0 - mid_band) + np.array(highlight_rgb, dtype=np.float32) * mid_band
    out = np.dstack([
        np.clip(rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    return Image.fromarray(out, mode="RGBA")


def save_webp(im: Image.Image, path: str):
    im.save(path, format="WEBP", quality=90, method=4)


def export_refs():
    os.makedirs(REF_DIR, exist_ok=True)
    first_out = os.path.join(REF_DIR, "first_open.png")
    last_out = os.path.join(REF_DIR, "last_fist.png")
    composite_to_9x16(os.path.join(ASSETS, "v1-left-open.png"), first_out)
    composite_to_9x16(os.path.join(ASSETS, "v1-left-fist.png"), last_out)
    print("Exported:", first_out)
    print("Exported:", last_out)


def extract_video(video_path: str, trim_start: float = 0.0, trim_end: float = 0.0, reverse: bool = False):
    if not os.path.exists(video_path):
        raise FileNotFoundError(video_path)

    os.makedirs(OUT_DIR, exist_ok=True)
    open_ink = load_open_ink()
    ref_wy, ref_wcx, ref_ww = find_wrist_row(open_ink)
    yy = np.arange(CH, dtype=np.float32)[:, None]
    arm_blend = np.clip((yy - (ref_wy - 10.0)) / 42.0, 0.0, 1.0)

    cap = cv2.VideoCapture(video_path)
    frames_rgb = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        frames_rgb.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cap.release()

    if len(frames_rgb) < 4:
        raise RuntimeError(f"Too few frames in video: {len(frames_rgb)}")

    n_total = len(frames_rgb)
    i_start = int(round(n_total * trim_start))
    i_end = max(i_start + 2, int(round(n_total * (1.0 - trim_end))))
    frames_rgb = frames_rgb[i_start:i_end]
    if reverse:
        frames_rgb = frames_rgb[::-1]

    print(f"Video loaded: {n_total} frames -> using {len(frames_rgb)} frames, sampling {TARGET_FRAMES} frames")

    sample_indices = np.linspace(0, len(frames_rgb) - 1, TARGET_FRAMES)
    for out_idx, fpos in enumerate(sample_indices):
        if out_idx == 0:
            save_webp(
                Image.open(os.path.join(ASSETS, "v1-left-open.png")).convert("RGBA"),
                os.path.join(OUT_DIR, "v1-left-00.webp"),
            )
            save_webp(
                Image.open(os.path.join(ASSETS, "v1-right-open.png")).convert("RGBA"),
                os.path.join(OUT_DIR, "v1-right-00.webp"),
            )
            continue
        if out_idx == TARGET_FRAMES - 1:
            save_webp(
                Image.open(os.path.join(ASSETS, "v1-left-fist.png")).convert("RGBA"),
                os.path.join(OUT_DIR, f"v1-left-{out_idx:02d}.webp"),
            )
            save_webp(
                Image.open(os.path.join(ASSETS, "v1-right-fist.png")).convert("RGBA"),
                os.path.join(OUT_DIR, f"v1-right-{out_idx:02d}.webp"),
            )
            continue

        rgb = frames_rgb[int(round(fpos))]
        ink_v = extract_ink_from_rgb(rgb)
        canvas = unproject_9x16_to_canvas(ink_v)

        # Fine wrist-center alignment per frame to suppress any tiny video camera drift
        wy, wcx, ww = find_wrist_row(canvas)
        dx = int(round(ref_wcx - wcx))
        dy = int(round(ref_wy - wy))
        if abs(dx) <= 28 and abs(dy) <= 28 and (dx != 0 or dy != 0):
            M = np.float32([[1, 0, dx], [0, 1, dy]])
            canvas = cv2.warpAffine(canvas, M, (CW, CH), flags=cv2.INTER_LINEAR, borderValue=0.0)

        merged = canvas * (1.0 - arm_blend) + open_ink * arm_blend
        left_im = ink_to_rgba(merged, (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
        right_im = ink_to_rgba(merged, (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
        save_webp(left_im, os.path.join(OUT_DIR, f"v1-left-{out_idx:02d}.webp"))
        save_webp(right_im, os.path.join(OUT_DIR, f"v1-right-{out_idx:02d}.webp"))

    total_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR))
    print(f"Done! Wrote {TARGET_FRAMES} left+right WebP frames to {OUT_DIR} ({total_bytes/1024/1024:.2f} MB)")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--export-refs", action="store_true", help="Export 9:16 first_open.png & last_fist.png")
    p.add_argument("--video", type=str, help="Path to generated MP4 video")
    p.add_argument("--trim-start", type=float, default=0.0, help="Fraction to trim from start (0..0.4)")
    p.add_argument("--trim-end", type=float, default=0.0, help="Fraction to trim from end (0..0.4)")
    p.add_argument("--reverse", action="store_true", help="Reverse video frame order")
    args = p.parse_args()

    if args.export_refs:
        export_refs()
    if args.video:
        extract_video(args.video, args.trim_start, args.trim_end, args.reverse)
    if not args.export_refs and not args.video:
        p.print_help()


if __name__ == "__main__":
    main()
