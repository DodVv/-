"""Generate 51-frame distance-guided, occlusion-aware optical-flow clench animation
(left & right, WebP RGBA) from the 5 canonical keyframes in assets/.

Adaptive segment density matches physical finger travel (~56 fps over 900ms):
  open -> curl1 : 14 steps (frames 00..14)
  curl1 -> curl2: 16 steps (frames 14..30)
  curl2 -> curl3: 14 steps (frames 30..44)
  curl3 -> fist :  6 steps (frames 44..50)
  Total         : 51 frames (00..50)

Forearm & linen sleeve below the wrist are 100% pixel-locked to open on every frame.
"""
import os
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
OUT_DIR = os.path.join(ASSETS, "clench51")
os.makedirs(OUT_DIR, exist_ok=True)

KEYS = ["open", "curl1", "curl2", "curl3", "fist"]
SEG_STEPS = [14, 16, 14, 6]  # Sum = 50 -> 51 frames (00..50)


def load_ink(path: str) -> np.ndarray:
    im = Image.open(path).convert("RGBA")
    alpha = np.asarray(im, dtype=np.float32)[..., 3] / 255.0
    return np.clip(alpha / 1.18, 0.0, 1.0)


def measure_wrist_at_y(ink: np.ndarray, y: int, thresh: float = 0.20):
    band = ink[max(0, y - 4):min(ink.shape[0], y + 5), :].max(axis=0)
    xs = np.where(band > thresh)[0]
    if len(xs) < 2:
        return ink.shape[1] * 0.38, ink.shape[1] * 0.62
    return float(xs[0]), float(xs[-1])


def find_wrist_row(ink: np.ndarray) -> int:
    h, w = ink.shape
    best_y, best_w = int(h * 0.575), 1e9
    for y in range(int(h * 0.48), int(h * 0.72), 4):
        xl, xr = measure_wrist_at_y(ink, y, 0.20)
        span = xr - xl
        if span > w * 0.12 and span < best_w:
            best_w = span
            best_y = y
    return best_y


def make_flow_guide(ink: np.ndarray) -> np.ndarray:
    """Combine ink strokes, multi-scale Gaussian, and an exponential distance
    transform so DIS optical flow tracks fingertips smoothly across white space."""
    soft1 = cv2.GaussianBlur(ink, (0, 0), 2.8)
    soft2 = cv2.GaussianBlur(ink, (0, 0), 11.0)
    binary_empty = (ink <= 0.14).astype(np.uint8)
    dist = cv2.distanceTransform(binary_empty, cv2.DIST_L2, 5)
    dist_guide = np.exp(-dist / 26.0)
    guide = np.clip(0.40 * ink + 0.30 * soft1 + 0.15 * soft2 + 0.15 * dist_guide, 0.0, 1.0)
    return np.clip(guide * 255.0, 0, 255).astype(np.uint8)


def compute_dis_flow(g0: np.ndarray, g1: np.ndarray) -> np.ndarray:
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setPatchSize(8)
    dis.setPatchStride(3)
    dis.setFinestScale(0)
    dis.setGradientDescentIterations(48)
    dis.setVariationalRefinementIterations(12)
    flow = dis.calc(g0, g1, None)
    flow[..., 0] = cv2.GaussianBlur(flow[..., 0], (0, 0), 2.6)
    flow[..., 1] = cv2.GaussianBlur(flow[..., 1], (0, 0), 2.6)
    return flow


def forward_warp_flow(flow: np.ndarray, t: float, gx: np.ndarray, gy: np.ndarray) -> np.ndarray:
    h, w = flow.shape[:2]
    est = flow.copy()
    for _ in range(4):
        mx = np.clip(gx - t * est[..., 0], 0, w - 1)
        my = np.clip(gy - t * est[..., 1], 0, h - 1)
        est = cv2.remap(flow, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return est


def interpolate_ink(
    ink0: np.ndarray,
    ink1: np.ndarray,
    flow01: np.ndarray,
    flow10: np.ndarray,
    t: float,
    gx: np.ndarray,
    gy: np.ndarray,
) -> np.ndarray:
    f01_mid = forward_warp_flow(flow01, t, gx, gy)
    f10_mid = forward_warp_flow(flow10, 1.0 - t, gx, gy)

    # Forward-backward consistency (small where both frames agree)
    fb_err = np.hypot(f01_mid[..., 0] + f10_mid[..., 0], f01_mid[..., 1] + f10_mid[..., 1])
    occ = np.clip((fb_err - 8.0) / 28.0, 0.0, 1.0)

    flow_mid = 0.5 * (f01_mid - f10_mid)

    map0_x = (gx - t * flow_mid[..., 0]).astype(np.float32)
    map0_y = (gy - t * flow_mid[..., 1]).astype(np.float32)
    map1_x = (gx + (1.0 - t) * flow_mid[..., 0]).astype(np.float32)
    map1_y = (gy + (1.0 - t) * flow_mid[..., 1]).astype(np.float32)

    w0 = np.clip(
        cv2.remap(ink0, map0_x, map0_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0),
        0.0, 1.0
    )
    w1 = np.clip(
        cv2.remap(ink1, map1_x, map1_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0.0),
        0.0, 1.0
    )

    # Smooth S-curve weight in occluded regions so disappearing fingertips don't ghost
    s_t = t * t * (3.0 - 2.0 * t)
    eff_t = t * (1.0 - occ * 0.65) + s_t * (occ * 0.65)
    blended = (1.0 - eff_t) * w0 + eff_t * w1

    # Preserve crisp ink density on agreeing strokes
    peak = np.maximum(w0, w1)
    overlap = np.minimum(w0, w1)
    agree = 1.0 - occ
    mid_bell = 1.0 - abs(2.0 * t - 1.0)
    out = np.clip(blended + 0.12 * (peak - blended) * mid_bell * agree + 0.09 * overlap * agree, 0.0, 1.0)
    return out


def ink_to_rgba(ink: np.ndarray, ink_rgb, mid_rgb, highlight_rgb=None, mirror=False) -> Image.Image:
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
    inks = [load_ink(os.path.join(ASSETS, f"v1-left-{k}.png")) for k in KEYS]
    open_ink = inks[0]
    h, w = open_ink.shape
    wrist_y = find_wrist_row(open_ink)
    yy = np.arange(h, dtype=np.float32)[:, None]
    arm_blend = np.clip((yy - (wrist_y - 10.0)) / 42.0, 0.0, 1.0)
    gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
    print(f"Loaded 5 keyframes ({w}x{h}), wrist_y={wrist_y}, target={sum(SEG_STEPS)+1} frames")

    guides = [make_flow_guide(im) for im in inks]

    frame_idx = 0
    for seg in range(len(KEYS) - 1):
        kname = KEYS[seg]
        save_webp(
            Image.open(os.path.join(ASSETS, f"v1-left-{kname}.png")).convert("RGBA"),
            os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"),
        )
        save_webp(
            Image.open(os.path.join(ASSETS, f"v1-right-{kname}.png")).convert("RGBA"),
            os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"),
        )
        print(f"Frame {frame_idx:02d}: keyframe {kname}")
        frame_idx += 1

        flow01 = compute_dis_flow(guides[seg], guides[seg + 1])
        flow10 = compute_dis_flow(guides[seg + 1], guides[seg])

        hand_mask = (1.0 - arm_blend)[..., None]
        flow01 *= hand_mask
        flow10 *= hand_mask

        steps = SEG_STEPS[seg]
        for s in range(1, steps):
            t = s / float(steps)
            interp = interpolate_ink(inks[seg], inks[seg + 1], flow01, flow10, t, gx, gy)
            merged = interp * (1.0 - arm_blend) + open_ink * arm_blend

            left_im = ink_to_rgba(merged, (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
            right_im = ink_to_rgba(merged, (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
            save_webp(left_im, os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"))
            save_webp(right_im, os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"))
            frame_idx += 1
        print(f"  Generated {steps - 1} in-between frames for {KEYS[seg]}->{KEYS[seg+1]}")

    save_webp(
        Image.open(os.path.join(ASSETS, "v1-left-fist.png")).convert("RGBA"),
        os.path.join(OUT_DIR, f"v1-left-{frame_idx:02d}.webp"),
    )
    save_webp(
        Image.open(os.path.join(ASSETS, "v1-right-fist.png")).convert("RGBA"),
        os.path.join(OUT_DIR, f"v1-right-{frame_idx:02d}.webp"),
    )
    total_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR))
    print(f"Frame {frame_idx:02d}: keyframe fist (total={frame_idx + 1} frames, {total_bytes/1024/1024:.2f} MB)")


if __name__ == "__main__":
    main()
