#!/usr/bin/env python3
"""Merge modular VLM/LLM outputs (transitions, shots, audio, semantics) back into a valid
cineviz.film.v1 project JSON, normalizing labels strictly to the 17-track CineViz preset vocabularies."""
import argparse, json, pathlib

TRANSITION_VOCAB = {
    "硬切", "遮挡转场", "动作匹配", "图形匹配", "光影匹配", "声音匹配", "语义匹配",
    "匹配转场", "叠化", "过黑场", "过白场", "淡入", "淡出", "划像", "其他",
}
SCALE_VOCAB = {"远景", "全景", "中景", "中近景", "近景", "特写", "无法判断"}
EMOTION_VOCAB = {"紧张", "期待", "惊讶", "感动", "悲伤", "愉悦", "释然", "困惑"}

MOTION_MAP = {
    "angle": {"平视", "俯拍", "仰拍", "顶拍", "低角度", "倾斜", "无法判断"},
    "movement": {"静止", "推", "拉", "摇", "移", "升降", "变焦", "综合", "无法判断"},
    "direction": {"静止/无明显运动", "向前", "向后", "向左", "向右", "向上", "向下", "跟随主体", "环绕", "复合多方向"},
    "rig": {"三脚架固定", "轨道/滑轨", "稳定器/斯坦尼康", "手持", "剧烈晃动/抓拍", "车载/移动载体", "航拍/升降臂"},
}


def norm_scale(val: str) -> str:
    if val in SCALE_VOCAB:
        return val
    for k in ["中近景", "大远景", "远景", "全景", "大特写", "特写", "近景", "中景"]:
        if k in str(val):
            return "远景" if k == "大远景" else "特写" if k == "大特写" else k
    return "无法判断"


def norm_motion(raw: dict) -> dict:
    if not isinstance(raw, dict):
        return {"angle": "平视", "movement": "静止", "direction": "静止/无明显运动", "rig": "三脚架固定"}
    return {
        "angle": raw.get("angle") if raw.get("angle") in MOTION_MAP["angle"] else "平视",
        "movement": raw.get("movement") if raw.get("movement") in MOTION_MAP["movement"] else "静止",
        "direction": raw.get("direction") if raw.get("direction") in MOTION_MAP["direction"] else "静止/无明显运动",
        "rig": raw.get("rig") if raw.get("rig") in MOTION_MAP["rig"] else "三脚架固定",
        **({"pace": raw["pace"]} if raw.get("pace") else {}),
    }


def _hex_color(val, default="#565c78") -> str:
    s = str(val or "").strip()
    if len(s) == 7 and s.startswith("#") and all(c in "0123456789abcdefABCDEF" for c in s[1:]):
        return s
    return default


def _clamp(val, lo: float, hi: float, default: float) -> float:
    try:
        num = float(val)
        return max(lo, min(hi, num))
    except (TypeError, ValueError):
        return default


def norm_person_graph(raw: dict) -> dict:
    """Normalize personGraph positions and edges into strict CineViz PersonEdge schema."""
    if not isinstance(raw, dict):
        return {"positions": [], "edges": []}
    seen_pos = set()
    positions = []
    for p in raw.get("positions", []):
        if not isinstance(p, dict):
            continue
        name = str(p.get("name") or "").strip()
        if not name or name in seen_pos:
            continue
        seen_pos.add(name)
        positions.append({
            "name": name,
            "x": round(_clamp(p.get("x"), 0.0, 1.0, 0.5), 4),
            "y": round(_clamp(p.get("y"), 0.0, 1.0, 0.5), 4),
        })
    seen_pairs = set()
    seen_ids = set()
    edges = []
    for idx, e in enumerate(raw.get("edges", []), start=1):
        if not isinstance(e, dict):
            continue
        frm = str(e.get("from") or "").strip()
        to = str(e.get("to") or "").strip()
        if not frm or not to or frm == to:
            continue
        pair = tuple(sorted((frm, to)))
        if pair in seen_pairs:
            continue
        seen_pairs.add(pair)
        eid = str(e.get("id") or f"e{idx:02d}").strip()
        if eid in seen_ids:
            eid = f"e{idx:02d}"
        seen_ids.add(eid)
        line_color = _hex_color(e.get("lineColor") or e.get("color"), "#6a7394")
        text_color = _hex_color(e.get("textColor") or line_color, line_color)
        dashed = e["dashed"] if isinstance(e.get("dashed"), bool) else (str(e.get("style") or "").lower() == "dashed")
        underline = e.get("underline") if e.get("underline") in ("none", "solid", "dashed") else "none"
        edges.append({
            "id": eid,
            "from": frm,
            "to": to,
            "label": str(e.get("label") or "")[:80],
            "lineColor": line_color,
            "lineWidth": round(_clamp(e.get("lineWidth") if e.get("lineWidth") is not None else e.get("width"), 1.0, 10.0, 2.0), 2),
            "lineOpacity": round(_clamp(e.get("lineOpacity"), 0.0, 1.0, 0.9), 2),
            "dashed": dashed,
            "textColor": text_color,
            "textSize": round(_clamp(e.get("textSize"), 9.0, 22.0, 11.5), 1),
            "textWeight": int(_clamp(e.get("textWeight"), 300, 800, 600)),
            "textOpacity": round(_clamp(e.get("textOpacity"), 0.0, 1.0, 0.95), 2),
            "underline": underline,
        })
    return {"positions": positions, "edges": edges}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--project", required=True, type=pathlib.Path, help="Base measured cineviz.film.v1 JSON")
    ap.add_argument("--out", required=True, type=pathlib.Path, help="Merged cineviz.film.v1 output JSON")
    ap.add_argument("--transitions", type=pathlib.Path)
    ap.add_argument("--shots", type=pathlib.Path)
    ap.add_argument("--audio", type=pathlib.Path)
    ap.add_argument("--audio-rms", type=pathlib.Path)
    ap.add_argument("--semantics", type=pathlib.Path)
    ap.add_argument("--model-name", default="VLM")
    args = ap.parse_args()

    proj = json.loads(args.project.read_text("utf-8"))
    shot_map = {int(s["id"]): s for s in proj.get("shots", [])}
    summary = {"model": args.model_name, "modulesApplied": [], "warnings": []}

    # Optional RMS audio measurement backfill
    if args.audio_rms and args.audio_rms.exists():
        rms = json.loads(args.audio_rms.read_text("utf-8"))
        dur = float(proj.get("source", {}).get("duration") or 0)
        pts = [p for p in rms.get("points", []) if 0 <= p["time"] <= dur]
        if pts:
            proj["audio"] = {
                "windowSeconds": float(rms.get("windowSeconds", 0.5)),
                "unit": "dBFS",
                "channelPolicy": rms.get("channelPolicy", "mono-downmix-8kHz-ffmpeg"),
                "note": rms.get("note", "8kHz mono RMS envelope"),
                "points": pts,
            }
            summary["modulesApplied"].append("audio-rms")

    # Module 1: Transitions
    trans_list = []
    verified_trans = {}
    if args.transitions and args.transitions.exists():
        tr = json.loads(args.transitions.read_text("utf-8"))
        for it in tr.get("items", tr if isinstance(tr, list) else []):
            sa = int(it["shotAfter"])
            label = it.get("transition") or it.get("label") or "硬切"
            if label not in TRANSITION_VOCAB:
                summary["warnings"].append(f"shot {sa}: unknown transition '{label}' mapped to '其他'")
                label = "其他"
            verified_trans[sa] = (label, it.get("note", ""))
        summary["modulesApplied"].append("transitions")

    ordered_shots = sorted(shot_map.values(), key=lambda x: int(x["id"]))
    for i in range(1, len(ordered_shots)):
        prev_s, curr_s = ordered_shots[i - 1], ordered_shots[i]
        sid_b, sid_a = int(prev_s["id"]), int(curr_s["id"])
        t = round(float(curr_s["start"]), 3)
        lbl, note = verified_trans.get(sid_a, ("硬切", ""))
        curr_s["transitionIn"] = lbl
        if note:
            curr_s["transitionNote"] = note
        trans_list.append({
            "id": f"tr-{sid_b}-{sid_a}",
            "start": t,
            "end": t,
            "label": lbl,
            "tags": [lbl],
            "shotBefore": sid_b,
            "shotAfter": sid_a,
            "detail": f"#{sid_b} -> #{sid_a}（{lbl}）" + (f"：{note}" if note else ""),
            "evidenceNote": note,
        })
    proj["transitions"] = trans_list

    # Module 2: Shots (scale, composition, motion, setting, person, action)
    actions = []
    if args.shots and args.shots.exists():
        sh = json.loads(args.shots.read_text("utf-8"))
        for it in sh.get("shots", sh if isinstance(sh, list) else []):
            sid = int(it["id"])
            if sid not in shot_map:
                continue
            target = shot_map[sid]
            if it.get("scale"):
                target["scale"] = norm_scale(it["scale"])
            if it.get("composition"):
                comp = it["composition"]
                target["composition"] = comp if isinstance(comp, list) else [str(comp)]
            if it.get("motion"):
                target["motion"] = norm_motion(it["motion"])
            if it.get("sceneId"):
                target["sceneId"] = str(it["sceneId"])
            if it.get("characterIds") is not None:
                target["characterIds"] = [str(c) for c in it["characterIds"]]
            if it.get("action"):
                target["action"] = str(it["action"])
                actions.append({
                    "id": f"act-{sid:04d}",
                    "start": target["start"],
                    "end": target["end"],
                    "shotId": sid,
                    "label": target["action"],
                    "detail": str(it.get("description") or target["action"]),
                })
            if it.get("description"):
                target["description"] = str(it["description"])
        if actions:
            proj["actions"] = actions
        if sh.get("scenes"):
            proj["scenes"] = sh["scenes"]
        if sh.get("characters"):
            proj["characters"] = sh["characters"]
        summary["modulesApplied"].append("shots")

    # Module 3: Four-track audio
    if args.audio and args.audio.exists():
        au = json.loads(args.audio.read_text("utf-8"))
        tracks = {}
        for k in ["dialogue", "ambience", "bgm", "sfx"]:
            items = au.get(k) or au.get("audioTracks", {}).get(k)
            if isinstance(items, list) and items:
                tracks[k] = items
        if tracks:
            proj["audioTracks"] = tracks
            summary["modulesApplied"].append("audio")

    # Module 4: Semantic layer + PersonGraph
    if args.semantics and args.semantics.exists():
        sem = json.loads(args.semantics.read_text("utf-8"))
        if sem.get("scenes") and not proj.get("scenes"):
            proj["scenes"] = sem["scenes"]
        if sem.get("characters") and not proj.get("characters"):
            proj["characters"] = sem["characters"]
        if sem.get("personGraph"):
            proj["personGraph"] = norm_person_graph(sem["personGraph"])
        st = sem.get("semanticTracks", {})
        # Enforce strict single-select audience-emotion tags
        emo = st.get("audience-emotion", {}).get("items", [])
        for it in emo:
            tags = it.get("tags") or ([it["label"]] if it.get("label") else [])
            first = tags[0] if tags and tags[0] in EMOTION_VOCAB else "紧张"
            it["tags"] = [first]
            it["label"] = first
        if st:
            proj["semanticTracks"] = st
        summary["modulesApplied"].append("semantics")

    proj["shots"] = [shot_map[sid] for sid in sorted(shot_map)]
    args.out.write_text(json.dumps(proj, ensure_ascii=False, indent=2), "utf-8")
    (args.out.parent / "validation_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), "utf-8")
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == "__main__":
    main()
