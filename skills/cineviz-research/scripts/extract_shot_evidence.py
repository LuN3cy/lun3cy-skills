#!/usr/bin/env python3
"""Extract universal visual & audio evidence sheets from a video + CineViz measured project.json
so any multimodal model (native-video or image-only) can execute all 17 preset tracks consistently."""
import argparse, json, math, pathlib, struct, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

SW, SH = 192, 108


def _grab_frame(video: str, t: float) -> Image.Image:
    cmd = [
        "ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", video,
        "-frames:v", "1", "-vf", f"scale={SW}:{SH}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    ]
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, check=False).stdout
    expected = SW * SH * 3
    if len(raw) >= expected:
        return Image.frombytes("RGB", (SW, SH), raw[:expected])
    return Image.new("RGB", (SW, SH), (28, 30, 36))


def _extract_shot_pair(args):
    shot, video_str = args
    st = float(shot["start"])
    en = float(shot["end"])
    dur = max(0.05, en - st)
    t1 = st + dur * 0.22
    t2 = st + dur * 0.55
    return int(shot["id"]), st, en, dur, _grab_frame(video_str, t1), _grab_frame(video_str, t2)


def extract_audio_rms(video: pathlib.Path, duration: float, out_dir: pathlib.Path, export_chunks: bool) -> dict:
    audio_dir = out_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", "8000",
        "-f", "s16le", "-",
    ]
    pcm = subprocess.run(cmd, stdout=subprocess.PIPE, check=False).stdout
    sr = 8000
    win = 4000  # 0.5s
    total_samples = len(pcm) // 2
    points = []
    if total_samples > 0:
        samples = struct.unpack(f"<{total_samples}h", pcm[:total_samples * 2])
        for off in range(0, total_samples, win):
            t = round(off / sr, 3)
            if t > duration:
                break
            seg = samples[off:off + win]
            if not seg:
                break
            sq = sum(x * x for x in seg) / len(seg)
            rms = max(math.sqrt(sq) / 32768.0, 1e-6)
            peak = max(max(abs(x) for x in seg) / 32768.0, 1e-6)
            points.append({
                "time": t,
                "rmsDb": round(max(-96.0, min(0.0, 20.0 * math.log10(rms))), 2),
                "peakDb": round(max(-96.0, min(0.0, 20.0 * math.log10(peak))), 2),
            })

    rms_path = audio_dir / "audio_rms.json"
    rms_obj = {
        "windowSeconds": 0.5,
        "unit": "dBFS",
        "channelPolicy": "mono-downmix-8kHz-ffmpeg",
        "note": f"8kHz mono 0.5s window RMS envelope ({len(points)} pts)",
        "points": points,
    }
    rms_path.write_text(json.dumps(rms_obj, ensure_ascii=False), "utf-8")

    chunks = []
    if export_chunks:
        chunk_sec = 600.0
        idx = 0
        t = 0.0
        while t < duration - 0.1:
            len_s = min(chunk_sec, duration - t)
            cp = audio_dir / f"chunk_{idx:02d}.m4a"
            subprocess.run([
                "ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-t", f"{len_s:.2f}",
                "-i", str(video), "-vn", "-ac", "1", "-ar", "24000", "-b:a", "48k", str(cp),
            ], check=False)
            chunks.append({"index": idx, "file": f"audio/{cp.name}", "start": round(t, 2), "end": round(t + len_s, 2)})
            t += chunk_sec
            idx += 1

    return {"rmsFile": "audio/audio_rms.json", "pointCount": len(points), "chunks": chunks}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--video", required=True, type=pathlib.Path)
    ap.add_argument("--project", required=True, type=pathlib.Path)
    ap.add_argument("--out", required=True, type=pathlib.Path)
    ap.add_argument("--per-sheet", type=int, default=20)
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--export-audio-chunks", action="store_true")
    args = ap.parse_args()

    t0 = time.time()
    proj = json.loads(args.project.read_text("utf-8"))
    if proj.get("schema") == "cineviz.timeline.v1":
        proj = proj["research"]
    shots = proj.get("shots", [])
    duration = float(proj.get("source", {}).get("duration") or (shots[-1]["end"] if shots else 0))
    if not shots:
        raise SystemExit("No shots in project JSON")

    sheets_dir = args.out / "shot_sheets"
    sheets_dir.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        rows = list(ex.map(_extract_shot_pair, [(s, str(args.video)) for s in shots]))

    sheet_files = []
    cols = 2
    rows_per_sheet = (args.per_sheet + cols - 1) // cols
    cell_w = SW * 2 + 12
    cell_h = SH + 24
    for off in range(0, len(rows), args.per_sheet):
        batch = rows[off:off + args.per_sheet]
        sidx = off // args.per_sheet
        actual_rows = (len(batch) + cols - 1) // cols
        im = Image.new("RGB", (cols * cell_w + 16, actual_rows * cell_h + 32), (18, 20, 26))
        dr = ImageDraw.Draw(im)
        dr.text((10, 8), f"Shot Contact Sheet {sidx:02d} (#{batch[0][0]} - #{batch[-1][0]})", fill=(235, 240, 248))
        for i, (sid, st, en, dur, f1, f2) in enumerate(batch):
            r = i // cols
            c = i % cols
            x0 = 10 + c * cell_w
            y0 = 30 + r * cell_h
            dr.text((x0 + 2, y0 + 2), f"#{sid:03d} {st:.2f}-{en:.2f}s ({dur:.2f}s)", fill=(255, 224, 145))
            im.paste(f1, (x0 + 2, y0 + 18))
            im.paste(f2, (x0 + 6 + SW, y0 + 18))
        sp = sheets_dir / f"ssheet_{sidx:02d}.jpg"
        im.save(sp, quality=85)
        sheet_files.append({
            "file": f"shot_sheets/{sp.name}",
            "firstShot": batch[0][0],
            "lastShot": batch[-1][0],
            "count": len(batch),
        })

    audio_info = extract_audio_rms(args.video, duration, args.out, args.export_audio_chunks)
    manifest = {
        "schema": "cineviz.evidence-manifest.v1",
        "title": proj.get("title", ""),
        "duration": round(duration, 3),
        "shotCount": len(shots),
        "source": proj.get("source", {}),
        "shotSheets": sheet_files,
        "audio": audio_info,
        "elapsedSeconds": round(time.time() - t0, 1),
    }
    (args.out / "evidence_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), "utf-8")
    print(json.dumps({"shots": len(shots), "sheets": len(sheet_files), "audioPoints": audio_info["pointCount"], "elapsedSec": manifest["elapsedSeconds"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
