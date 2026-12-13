import os
import numpy as np
from PIL import Image

BRAIN = r"C:\Users\Administrator\.gemini\antigravity\brain\9b3e59e9-fd1e-46a7-a824-b67e97c0685d"
OUT_DIR = r"e:\AI\AI_Storage\01_Projects\跨Agent\BS\assets"
SCRATCH = os.path.join(BRAIN, "scratch")
os.makedirs(SCRATCH, exist_ok=True)

CW, CH = 840, 1320

FRAMES = [
    ("curl1", os.path.join(BRAIN, "raw_curl1_v3_1796561435518.jpg")),
    ("curl2", os.path.join(BRAIN, "raw_curl2_1796561401888.jpg")),
    ("curl3", os.path.join(BRAIN, "v1_left_stage3_85pct_1796561496678.jpg")),
]


def extract_ink(img_rgb: Image.Image, thresh=9.5, power=0.90) -> np.ndarray:
    gray = np.asarray(img_rgb.convert("L"), dtype=np.float32)
    corners = np.concatenate([
        gray[:40, :40].ravel(),
        gray[:40, -40:].ravel(),
        gray[-40:, :40].ravel(),
        gray[-40:, -40:].ravel(),
    ])
    paper = float(np.median(corners))
    ink = np.clip((paper - gray - thresh) / max(40.0, paper - 52.0), 0.0, 1.0)
    return np.power(ink, power)


def measure_wrist_at_y(ink: np.ndarray, y: int, thresh: float = 0.18):
    band = ink[max(0, y - 4):min(ink.shape[0], y + 5), :].max(axis=0)
    xs = np.where(band > thresh)[0]
    if len(xs) < 2:
        return ink.shape[1] * 0.38, ink.shape[1] * 0.62
    return float(xs[0]), float(xs[-1])


def find_wrist_row(ink: np.ndarray):
    """找到手掌下方最窄的腕部行（在图像高度 45%..72% 之间搜索最窄外轮廓）。"""
    h, w = ink.shape
    y_start, y_end = int(h * 0.48), int(h * 0.72)
    best_y, best_w = int(h * 0.575), 1e9
    for y in range(y_start, y_end, 4):
        xl, xr = measure_wrist_at_y(ink, y, thresh=0.20)
        span = xr - xl
        if span > w * 0.12 and span < best_w:
            best_w = span
            best_y = y
    xl, xr = measure_wrist_at_y(ink, best_y, thresh=0.20)
    return best_y, 0.5 * (xl + xr), max(20.0, xr - xl)


def resize_ink(ink: np.ndarray, tw: int, th: int) -> np.ndarray:
    pil = Image.fromarray(np.clip(ink * 255.0, 0, 255).astype(np.uint8), mode="L")
    return np.asarray(pil.resize((tw, th), Image.Resampling.LANCZOS), dtype=np.float32) / 255.0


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
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    ])
    return Image.fromarray(out, mode="RGBA")


# 从已有的 v1-left-open.png 提取基准腕部几何与共享前臂/袖口
open_rgba = Image.open(os.path.join(OUT_DIR, "v1-left-open.png")).convert("RGBA")
open_alpha = np.asarray(open_rgba, dtype=np.float32)[..., 3] / 255.0
open_ink_ref = np.clip(open_alpha / 1.18, 0.0, 1.0)

REF_WRIST_Y, REF_WRIST_CX, REF_WRIST_W = find_wrist_row(open_ink_ref)
print(f"Reference open wrist: y={REF_WRIST_Y}, cx={REF_WRIST_CX:.1f}, w={REF_WRIST_W:.1f}")

yy = np.arange(CH, dtype=np.float32)[:, None]
# 在腕线下平滑切换到 open_ink_ref 的共享前臂+袖口，保证所有帧前臂/袖口 100% 像素锁定
arm_blend = np.clip((yy - (REF_WRIST_Y - 10.0)) / 42.0, 0.0, 1.0)

strip_imgs = [open_rgba]

for name, path in FRAMES:
    raw = Image.open(path).convert("RGB")
    ink = extract_ink(raw, thresh=9.5, power=0.90)
    wy, wcx, ww = find_wrist_row(ink)
    scale = REF_WRIST_W / ww
    tw = int(round(ink.shape[1] * scale))
    th = int(round(ink.shape[0] * scale))
    ink_r = resize_ink(ink, tw, th)

    x0 = int(round(REF_WRIST_CX - wcx * scale))
    y0 = int(round(REF_WRIST_Y - wy * scale))

    canvas = np.zeros((CH, CW), dtype=np.float32)
    y1, y2 = max(0, y0), min(CH, y0 + th)
    x1, x2 = max(0, x0), min(CW, x0 + tw)
    canvas[y1:y2, x1:x2] = ink_r[y1 - y0:y2 - y0, x1 - x0:x2 - x0]

    # 融合：腕部以上用本帧手掌，腕部以下锁定 open 共享前臂+亚麻袖口
    merged = canvas * (1.0 - arm_blend) + open_ink_ref * arm_blend

    left_im = ink_to_rgba(merged, (24, 56, 78), (74, 108, 128), (186, 142, 64), mirror=False)
    right_im = ink_to_rgba(merged, (32, 27, 24), (96, 80, 72), (183, 44, 34), mirror=True)
    left_im.save(os.path.join(OUT_DIR, f"v1-left-{name}.png"), optimize=True)
    right_im.save(os.path.join(OUT_DIR, f"v1-right-{name}.png"), optimize=True)
    strip_imgs.append(left_im)
    print(f"Built {name}: src_wrist=({wy},{wcx:.1f},{ww:.1f}), scale={scale:.3f}, offset=({x0},{y0})")

fist_rgba = Image.open(os.path.join(OUT_DIR, "v1-left-fist.png")).convert("RGBA")
strip_imgs.append(fist_rgba)

# 生成 5 帧横排对比图
sw, sh = 280, 440
strip = Image.new("RGB", (sw * len(strip_imgs), sh), (243, 242, 236))
for idx, im in enumerate(strip_imgs):
    bg = Image.new("RGBA", (sw, sh), (243, 242, 236, 255))
    bg.alpha_composite(im.resize((sw, sh), Image.Resampling.LANCZOS))
    strip.paste(bg.convert("RGB"), (idx * sw, 0))
strip_path = os.path.join(SCRATCH, "clench_strip.png")
strip.save(strip_path)
print("Saved strip:", strip_path)
