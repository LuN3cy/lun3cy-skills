#!/usr/bin/env python3
"""Scan all cut boundaries in a CineViz project for occlusion, match-cut, dissolve, wipe, and fade cues,
and export 6-frame red-line boundary strips (+ optional 1.1s MP4 clips) for cross-model VLM verification."""
import argparse, json, pathlib, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
import numpy as np
from PIL import Image, ImageDraw

W, H = 160, 86


def _edge_map(g: np.ndarray) -> np.ndarray:
    gx = np.abs(g[:, 1:] - g[:, :-1])
    gy = np.abs(g[1:, :] - g[:-1, :])
    return (gx[:-1, :] + gy[:, :-1]) > 18.0


def scan_cut(args):
    idx, shots, video, export_clips, clips_dir, all_cross = args
    s_prev, s_curr = shots[idx - 1], shots[idx]
    sid_prev = int(s_prev["id"])
    sid_curr = int(s_curr["id"])
    t_cut = float(s_curr.get("start", s_curr.get("startTime", 0.0)))
    t_start = max(0.0, t_cut - 0.42)

    cmd = [
        "ffmpeg", "-v", "error", "-ss", f"{t_start:.3f}", "-i", str(video),
        "-t", "0.86", "-vf", f"fps=10,scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    ]
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=False).stdout
    fb = W * H * 3
    n = len(raw) // fb
    if n < 5:
        return None
    arr = np.frombuffer(raw[:n * fb], dtype=np.uint8).reshape(n, H, W, 3).astype(np.float32)
    gray = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    lumas = gray.mean(axis=(1, 2))
    mid = n // 2
    A, B = arr[0], arr[-1]
    gA, gB = gray[0], gray[-1]
    c_slice = range(max(1, mid - 2), min(n - 1, mid + 2))
    min_luma = float(min(lumas[i] for i in c_slice))
    max_luma = float(max(lumas[i] for i in c_slice))

    diff_AB = A - B
    ab_norm2 = float(np.sum(diff_AB * diff_AB)) + 1e-6
    ab_dist = float(np.sqrt(ab_norm2 / A.size))
    best_dissolve_ratio, dissolve_frames = 1.0, 0
    for i in c_slice:
        F = arr[i]
        alpha = float(np.sum((F - B) * diff_AB) / ab_norm2)
        if 0.18 <= alpha <= 0.82:
            pred = alpha * A + (1.0 - alpha) * B
            resid = float(np.sqrt(np.mean((F - pred) ** 2)))
            dA = float(np.sqrt(np.mean((F - A) ** 2)))
            dB = float(np.sqrt(np.mean((F - B) ** 2)))
            ratio = resid / (min(dA, dB) + 1e-3)
            best_dissolve_ratio = min(best_dissolve_ratio, ratio)
            if ratio < 0.58 and min(dA, dB) > 10.0:
                dissolve_frames += 1

    def flat_ratio(g: np.ndarray) -> float:
        grad = np.abs(g[:-1, 1:] - g[:-1, :-1]) + np.abs(g[1:, :-1] - g[:-1, :-1])
        return float(np.mean(grad < 3.5))

    def extreme_ratio(g: np.ndarray) -> float:
        return float(max(np.mean(g < 22), np.mean(g > 225)))

    flat_jump = max(flat_ratio(gray[i]) for i in c_slice) - max(flat_ratio(gA), flat_ratio(gB))
    occ_jump = max(extreme_ratio(gray[i]) for i in c_slice) - max(extreme_ratio(gA), extreme_ratio(gB))
    flat_mid = max(flat_ratio(gray[i]) for i in c_slice)

    wipe_score = 0.0
    for i in c_slice:
        F = arr[i]
        lr = (np.mean(np.abs(F[:, :W // 2] - B[:, :W // 2])) - np.mean(np.abs(F[:, :W // 2] - A[:, :W // 2]))) + \
             (np.mean(np.abs(F[:, W // 2:] - A[:, W // 2:])) - np.mean(np.abs(F[:, W // 2:] - B[:, W // 2:])))
        rl = (np.mean(np.abs(F[:, :W // 2] - A[:, :W // 2])) - np.mean(np.abs(F[:, :W // 2] - B[:, :W // 2]))) + \
             (np.mean(np.abs(F[:, W // 2:] - B[:, W // 2:])) - np.mean(np.abs(F[:, W // 2:] - A[:, W // 2:])))
        wipe_score = max(wipe_score, float(max(lr, rl)) / (ab_dist + 1.0))

    transient_spike = 0.0
    if ab_dist > 15:
        for i in c_slice:
            F = arr[i]
            dA = float(np.sqrt(np.mean((F - A) ** 2)))
            dB = float(np.sqrt(np.mean((F - B) ** 2)))
            transient_spike = max(transient_spike, min(dA, dB) / ab_dist)

    # Graphic/lighting match cues across cut boundaries
    eA, eB = _edge_map(gA), _edge_map(gB)
    inter = float(np.sum(eA & eB))
    union = float(np.sum(eA | eB)) + 1e-6
    edge_iou = inter / union
    gA_c = gA - gA.mean()
    gB_c = gB - gB.mean()
    denom = float(np.sqrt(np.sum(gA_c ** 2) * np.sum(gB_c ** 2))) + 1e-6
    luma_corr = float(np.sum(gA_c * gB_c)) / denom
    mot_a = float(np.mean(np.abs(gray[max(0, mid - 1)] - gray[0])))
    mot_b = float(np.mean(np.abs(gray[-1] - gray[min(n - 1, mid)])))

    reasons = []
    if min_luma < 14 and (lumas[0] > 24 or lumas[-1] > 24):
        reasons.append("black_dip")
    if max_luma > 235 and (lumas[0] < 215 or lumas[-1] < 215):
        reasons.append("white_flash")
    if dissolve_frames >= 2 or (best_dissolve_ratio < 0.45 and ab_dist > 18):
        reasons.append("dissolve_sig")
    if flat_jump > 0.14 or occ_jump > 0.18 or (flat_mid > 0.72 and ab_dist > 25):
        reasons.append("occlusion_sig")
    if wipe_score > 0.42 and ab_dist > 20:
        reasons.append("wipe_sig")
    if transient_spike > 0.85 and ab_dist > 22 and "black_dip" not in reasons and "white_flash" not in reasons:
        reasons.append("transient_occluder")
    if (edge_iou > 0.26 and luma_corr > 0.48) or luma_corr > 0.78:
        reasons.append("match_shape_sig")
    if mot_a > 12.0 and mot_b > 12.0 and ab_dist > 22:
        reasons.append("match_motion_sig")
    if all_cross or (s_prev.get("settingTag") and s_curr.get("settingTag") and s_prev.get("settingTag") != s_curr.get("settingTag")):
        if s_prev.get("settingTag") != s_curr.get("settingTag"):
            reasons.append("cross_setting")

    frames = None
    clip_rel = None
    if reasons or all_cross:
        picks = np.linspace(0, n - 1, 6).round().astype(int)
        frames = arr[picks].astype(np.uint8)
        if export_clips:
            clip_p = clips_dir / f"cut_{sid_prev:04d}_{sid_curr:04d}.mp4"
            subprocess.run([
                "ffmpeg", "-v", "error", "-y", "-ss", f"{max(0.0, t_cut - 0.55):.3f}", "-i", str(video),
                "-t", "1.10", "-vf", "scale=640:346", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-an", str(clip_p),
            ], check=False)
            clip_rel = f"clips/{clip_p.name}"

    return {
        "shotBefore": sid_prev, "shotAfter": sid_curr, "time": round(t_cut, 3),
        "reasons": reasons, "clipVideo": clip_rel,
        "metrics": {
            "minLuma": round(min_luma, 1), "maxLuma": round(max_luma, 1),
            "dissolveRatio": round(best_dissolve_ratio, 3), "flatJump": round(flat_jump, 3),
            "occJump": round(occ_jump, 3), "wipeScore": round(wipe_score, 3),
            "transientSpike": round(transient_spike, 3), "edgeIoU": round(edge_iou, 3),
            "lumaCorr": round(luma_corr, 3), "motA": round(mot_a, 1), "motB": round(mot_b, 1),
        },
        "_frames": frames,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--video", required=True, type=pathlib.Path)
    ap.add_argument("--project", required=True, type=pathlib.Path)
    ap.add_argument("--out", required=True, type=pathlib.Path)
    ap.add_argument("--export-clips", action="store_true")
    ap.add_argument("--all", action="store_true", help="Include every cut boundary even if no optical cue triggered")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    proj = json.loads(args.project.read_text("utf-8"))
    if proj.get("schema") == "cineviz.timeline.v1":
        proj = proj["research"]
    shots = proj.get("shots") or proj.get("analysis", {}).get("shots", [])
    if len(shots) < 2:
        raise SystemExit("Need at least 2 shots in project JSON")

    args.out.mkdir(parents=True, exist_ok=True)
    clips_dir = args.out / "clips"
    if args.export_clips:
        clips_dir.mkdir(exist_ok=True)

    t0 = time.time()
    tasks = [(i, shots, args.video, args.export_clips, clips_dir, args.all) for i in range(1, len(shots))]
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        res = [r for r in ex.map(scan_cut, tasks) if r is not None]

    flagged = [r for r in res if r["_frames"] is not None]
    sheets = []
    for off in range(0, len(flagged), 12):
        batch = flagged[off:off + 12]
        sidx = off // 12
        im = Image.new("RGB", (6 * W + 14, len(batch) * (H + 24) + 32), (20, 22, 28))
        dr = ImageDraw.Draw(im)
        dr.text((8, 8), f"Transition Boundary Sheet {sidx:02d} ({len(batch)} candidates)", fill=(240, 244, 250))
        for ri, it in enumerate(batch):
            y = 30 + ri * (H + 24)
            cues = ",".join(it["reasons"]) if it["reasons"] else "baseline"
            dr.text((8, y + 2), f"#{it['shotBefore']:03d}->#{it['shotAfter']:03d} @{it['time']:.2f}s [{cues}]", fill=(255, 225, 160))
            for fi in range(6):
                im.paste(Image.fromarray(it["_frames"][fi]), (6 + fi * W + (4 if fi >= 3 else 0), y + 18))
            cx = 6 + 3 * W + 1
            dr.line([(cx, y + 18), (cx, y + 18 + H)], fill=(255, 70, 70), width=2)
        sp = args.out / f"tsheet_{sidx:02d}.jpg"
        im.save(sp, quality=86)
        sheets.append(sp.name)

    clean = [{k: v for k, v in r.items() if k != "_frames"} for r in flagged]
    manifest = {
        "schema": "cineviz.transition-candidates.v1",
        "scannedCuts": len(res), "flaggedCount": len(clean),
        "elapsedSeconds": round(time.time() - t0, 1),
        "reasonCounts": dict(Counter(rs for r in clean for rs in r["reasons"])),
        "sheets": sheets, "candidates": clean,
    }
    (args.out / "transition_candidates.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), "utf-8")
    print(json.dumps({"scanned": len(res), "flagged": len(clean), "sheets": len(sheets), "elapsedSec": manifest["elapsedSeconds"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
