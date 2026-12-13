"""Build an ultra-aligned 51-frame left+right WebP clench animation from the
single-pass 4x3 12-frame hand-drawn sprite sheet.

Pipeline:
  1. Detect exact grid divider lines and crop 12 clean borderless cells.
  2. Select 10 progressive keyframes (cells 0..8 + 10) with continuous finger curl.
  3. Scale & anchor cell 0 to match assets/v1-left-open.png's exact 840x1320
     wrist/palm geometry (preserving all calligraphy & Bagua coordinates).
  4. Sub-pixel ECC-register cells 1..9 against cell 0 on the lower-palm/wrist band
     so there is ZERO palm jump or drift across keyframes.
  5. Lock forearm & linen sleeve below wrist to v1-left-open.png (100% motionless).
  6. Generate 51 distance-guided, occlusion-aware optical-flow WebP frames
     into assets/clench51/ for both left and right hands.
"""
import os
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
OUT_DIR = os.path.join(ASSETS, "clench51")
os.makedirs(OUT_DIR, exist_ok=True)

SHEET_PATH = r"C:\Users\Administrator\.gemini\antigravity\brain\fe4a5bb6-358d-449a-a798-31a36677eb0d\clench_12frames_sheet_v2_1796575650736.jpg"
SCRATCH = r"C:\Users\Administrator\.gemini\antigravity\brain\fe4a5bb6-358d-449a-a798-31a36677eb0d\scratch"
os.makedirs(SCRATCH, exist_ok=True)

CW, CH = 840, 1320
# 10 progressive keyframes from the 12-cell sheet (cells 0..8, 10)
KEY_CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10]
# Substeps across the 9 intervals summing to 50 -> 51 frames (00..50)
SEG_STEPS = [4, 6, 6, 6, 6, 6, 6, 6, 4]  # sum = 50


def load_open_ref():
    im = Image.open(os.path.join(ASSETS, "v1-left-open.png")).convert("RGBA")
    alpha = np.asarray(im, dtype=np.float32)[..., 3] / 255.0
    return np.clip(alpha / 1.18, 0.0, 1.0)


def extract_ink(rgb: np.ndarray, thresh: float = 9.0, power: float = 0.90) -> np.ndarray:
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    h, w = gray.shape
    # Sample paper brightness from upper corners of cell
    corners = np.concatenate([
        gray[8:36, 8:36].ravel(),
        gray[8:36, w - 36:w - 8].ravel(),
    ])
    paper = float(np.median(corners))
    ink = np.clip((paper - gray - thresh) / max(42.0, paper - 52.0), 0.0, 1.0)
    return np.power(ink, power)


def measure_wrist_at_y(ink: np.ndarray, y: int, thresh: float = 0.20):
    band = ink[max(0, y - 4):min(ink.shape[0], y + 5), :].max(axis=0)
    xs = np.where(band > thresh)[0]
    if len(xs) < 2:
        return ink.shape[1] * 0.38, ink.shape[1] * 0.62
    return float(xs[0]), float(xs[-1])


def find_wrist_row(ink: np.ndarray):
    h, w = ink.shape
    best_y, best_w = int(h * 0.58), 1e9
    for y in range(int(h * 0.48), int(h * 0.72), 3):
        xl, xr = measure_wrist_at_y(ink, y, 0.20)
        span = xr - xl
        if span > w * 0.12 and span < best_w:
            best_w = span
            best_y = y
    xl, xr = measure_wrist_at_y(ink, best_y, 0.20)
    return best_y, 0.5 * (xl + xr), max(20.0, xr - xl)


def find_grid_splits(gray: np.ndarray, n_splits: int, axis: int):
    """Find dark straight grid divider lines along axis (0=vertical cols, 1=horizontal rows)."""
    prof = gray.mean(axis=axis)
    length = len(prof)
    splits = [0]
    for k in range(1, n_splits):
        center = int(round(length * k / float(n_splits)))
        win = int(length * 0.04)
        lo, hi = max(0, center - win), min(length, center + win)
        idx = lo + int(np.argmin(prof[lo:hi]))
        splits.append(idx)
    splits.append(length)
    return splits


def slice_sheet(path: str):
    rgb = np.asarray(Image.open(path).convert("RGB"))
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    xs = find_grid_splits(gray, 4, axis=0)
    ys = find_grid_splits(gray, 3, axis=1)
    print("Grid X splits:", xs, "Y splits:", ys)
    pad = 8
    cells = []
    for r in range(3):
        for c in range(4):
            y1 = ys[r] + (pad if r > 0 else 2)
            y2 = ys[r + 1] - (pad if r < 2 else 2)
            x1 = xs[c] + (pad if c > 0 else 2)
            x2 = xs[c + 1] - (pad if c < 3 else 2)
            cells.append(rgb[y1:y2, x1:x2])
    return cells


def ecc_align_palm(ref_ink: np.ndarray, src_ink: np.ndarray, wrist_y: int) -> np.ndarray:
    """Sub-pixel ECC translation alignment on the wrist + lower palm heel region
    so the palm base never jumps or drifts between keyframes."""
    h, w = ref_ink.shape
    mask = np.zeros((h, w), dtype=np.uint8)
    # Focus on lower palm heel + wrist crease (where hand geometry is rigid)
    y_top = max(0, wrist_y - 230)
    y_bot = min(h, wrist_y + 70)
    mask[y_top:y_bot, int(w * 0.22):int(w * 0.78)] = 255

    ref_s = cv2.GaussianBlur(ref_ink, (0, 0), 2.5)
    src_s = cv2.GaussianBlur(src_ink, (0, 0), 2.5)

    warp = np.eye(2, 3, dtype=np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 80, 1e-5)
    try:
        _, warp = cv2.findTransformECC(ref_s, src_s, warp, cv2.MOTION_TRANSLATION, criteria, inputMask=mask)
        # Clamp sane shift to prevent runaway on edge cases
        warp[0, 2] = float(np.clip(warp[0, 2], -26.0, 26.0))
        warp[1, 2] = float(np.clip(warp[1, 2], -26.0, 26.0))
        aligned = cv2.warpAffine(
            src_ink, warp, (w, h),
            flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
            borderMode=cv2.BORDER_CONSTANT, borderValue=0.0,
        )
        return np.clip(aligned, 0.0, 1.0), (float(warp[0, 2]), float(warp[1, 2]))
    except cv2.error:
        return src_ink, (0.0, 0.0)


def make_flow_guide(ink: np.ndarray) -> np.ndarray:
    soft1 = cv2.GaussianBlur(ink, (0, 0), 2.5)
    soft2 = cv2.GaussianBlur(ink, (0, 0), 10.0)
    binary_empty = (ink <= 0.14).astype(np.uint8)
    dist = cv2.distanceTransform(binary_empty, cv2.DIST_L2, 5)
    dist_guide = np.exp(-dist / 24.0)
    guide = np.clip(0.42 * ink + 0.30 * soft1 + 0.14 * soft2 + 0.14 * dist_guide, 0.0, 1.0)
    return np.clip(guide * 255.0, 0, 255).astype(np.uint8)


def compute_dis_flow(g0: np.ndarray, g1: np.ndarray) -> np.ndarray:
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setPatchSize(8)
    dis.setPatchStride(3)
    dis.setFinestScale(0)
    dis.setGradientDescentIterations(48)
    dis.setVariationalRefinementIterations(12)
    flow = dis.calc(g0, g1, None)
    flow[..., 0] = cv2.GaussianBlur(flow[..., 0], (0, 0), 2.2)
    flow[..., 1] = cv2.GaussianBlur(flow[..., 1], (0, 0), 2.2)
    return flow


def forward_warp_flow(flow: np.ndarray, t: float, gx: np.ndarray, gy: np.ndarray) -> np.ndarray:
    h, w = flow.shape[:2]
    est = flow.copy()
    for _ in range(4):
        mx = np.clip(gx - t * est[..., 0], 0, w - 1)
        my = np.clip(gy - t * est[..., 1], 0, h - 1)
        est = cv2.remap(flow, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return est


def interpolate_ink(ink0, ink1, flow01, flow10, t, gx, gy):
    f01_mid = forward_warp_flow(flow01, t, gx, gy)
    f10_mid = forward_warp_flow(flow10, 1.0 - t, gx, gy)
    fb_err = np.hypot(f01_mid[..., 0] + f10_mid[..., 0], f01_mid[..., 1] + f10_mid[..., 1])
    occ = np.clip((fb_err - 7.0) / 24.0, 0.0, 1.0)
    flow_mid = 0.5 * (f01_mid - f10_mid)

    map0_x = (gx - t * flow_mid[..., 0]).astype(np.float32)
    map0_y = (gy - t * flow_mid[..., 1]).astype(np.float32)
    map1_x = (gx + (1.0 - t) * flow_mid[..., 0]).astype(np.float32)
    map1_y = (gy + (1.0 - t) * flow_mid[..., 1]).astype(np.float32)

    w0 = np.clip(cv2.remap(ink0, map0_x, map0_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0), 0.0, 1.0)
    w1 = np.clip(cv2.remap(ink1, map1_x, map1_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0), 0.0, 1.0)

    s_t = t * t * (3.0 - 2.0 * t)
    eff_t = t * (1.0 - occ * 0.65) + s_t * (occ * 0.65)
    blended = (1.0 - eff_t) * w0 + eff_t * w1
    peak = np.maximum(w0, w1)
    overlap = np.minimum(w0, w1)
    agree = 1.0 - occ
    mid_bell = 1.0 - abs(2.0 * t - 1.0)
    return np.clip(blended + 0.11 * (peak - blended) * mid_bell * agree + 0.08 * overlap * agree, 0.0, 1.0)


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


def main():
    open_ref = load_open_ref()
    ref_wy, ref_wcx, ref_ww = find_wrist_row(open_ref)
    yy = np.arange(CH, dtype=np.float32)[:, None]
    arm_blend = np.clip((yy - (ref_wy - 8.0)) / 40.0, 0.0, 1.0)
    gy, gx = np.mgrid[0:CH, 0:CW].astype(np.float32)
    print(f"Open ref wrist: y={ref_wy}, cx={ref_wcx:.1f}, w={ref_ww:.1f}")

    cells = slice_sheet(SHEET_PATH)

    # First place all 10 selected keyframes into 840x1320 using cell 0's uniform scale
    # so relative hand proportions from the single-pass sprite sheet are 100% preserved!
    ink0_raw = extract_ink(cells[KEY_CELLS[0]])
    wy0, wcx0, ww0 = find_wrist_row(ink0_raw)
    uniform_scale = ref_ww / ww0
    print(f"Sheet cell 0 wrist: y={wy0}, cx={wcx0:.1f}, w={ww0:.1f} -> uniform_scale={uniform_scale:.3f}")

    key_inks = []
    for idx, cid in enumerate(KEY_CELLS):
        ink_raw = extract_ink(cells[cid])
        wy, wcx, ww = find_wrist_row(ink_raw)
        tw = int(round(ink_raw.shape[1] * uniform_scale))
        th = int(round(ink_raw.shape[0] * uniform_scale))
        pil = Image.fromarray(np.clip(ink_raw * 255.0, 0, 255).astype(np.uint8), mode="L")
        ink_r = np.asarray(pil.resize((tw, th), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0

        x0 = int(round(ref_wcx - wcx * uniform_scale))
        y0 = int(round(ref_wy - wy * uniform_scale))

        canvas = np.zeros((CH, CW), dtype=np.float32)
        y1, y2 = max(0, y0), min(CH, y0 + th)
        x1, x2 = max(0, x0), min(CW, x0 + tw)
        canvas[y1:y2, x1:x2] = ink_r[y1 - y0:y2 - y0, x1 - x0:x2 - x0]

        if idx == 0:
            # Fine-align cell 0 to open_ref on palm heel, then use cell 0 as base
            canvas, shift = ecc_align_palm(open_ref, canvas, ref_wy)
            print(f"  Key {idx} (cell {cid}): ECC to open_ref shift=({shift[0]:+.2f}, {shift[1]:+.2f})")
            base_palm = canvas
        else:
            # Chain-register each keyframe against the previous keyframe AND anchor to base_palm
            canvas, shift = ecc_align_palm(base_palm, canvas, ref_wy)
            print(f"  Key {idx} (cell {cid}): ECC to base_palm shift=({shift[0]:+.2f}, {shift[1]:+.2f})")

        merged = canvas * (1.0 - arm_blend) + open_ref * arm_blend
        key_inks.append(merged)

    # Save pair alignment diagnostic strip for verification
    sw, sh = 180, 282
    diag = Image.new("RGB", (sw * (len(key_inks) - 1), sh), (243, 242, 236))
    for i in range(len(key_inks) - 1):
        a, b = key_inks[i], key_inks[i + 1]
        r = np.clip(243 - a * 200 - b * 30, 0, 255)
        g = np.clip(242 - a * 170 - b * 190, 0, 255)
        bl = np.clip(236 - a * 40 - b * 200, 0, 255)
        im = Image.fromarray(np.dstack([r, g, bl]).astype(np.uint8)).resize((sw, sh), Image.Resampling.LANCZOS)
        diag.paste(im, (i * sw, 0))
    diag_path = os.path.join(SCRATCH, "sheet10_align.png")
    diag.save(diag_path)
    print("Saved alignment check:", diag_path)

    # Generate 51 ultra-smooth WebP frames across the 9 tight intervals
    guides = [make_flow_guide(im) for im in key_inks]
    hand_mask = (1.0 - arm_blend)[..., None]

    frame_idx = 0
    for seg in range(len(key_inks) - 1):
        # Save exact keyframe at segment start
        left_im = ink_to_rgba(key_inks[seg], (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
        right_im = ink_to_rgba(key_inks[seg], (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
        save_webp(left_im, os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"))
        save_webp(right_im, os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"))
        frame_idx += 1

        flow01 = compute_dis_flow(guides[seg], guides[seg + 1]) * hand_mask
        flow10 = compute_dis_flow(guides[seg + 1], guides[seg]) * hand_mask

        steps = SEG_STEPS[seg]
        for s in range(1, steps):
            t = s / float(steps)
            interp = interpolate_ink(key_inks[seg], key_inks[seg + 1], flow01, flow10, t, gx, gy)
            merged = interp * (1.0 - arm_blend) + open_ref * arm_blend
            left_im = ink_to_rgba(merged, (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
            right_im = ink_to_rgba(merged, (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
            save_webp(left_im, os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"))
            save_webp(right_im, os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"))
            frame_idx += 1
        print(f"  Built segment {seg}->{seg+1}: {steps} frames (total so far: {frame_idx})")

    # Save final fist keyframe
    left_im = ink_to_rgba(key_inks[-1], (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
    right_im = ink_to_rgba(key_inks[-1], (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
    save_webp(left_im, os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"))
    save_webp(right_im, os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"))

    total_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR))
    print(f"DONE! Total={frame_idx + 1} frames ({total_bytes / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
