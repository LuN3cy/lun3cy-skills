# CineViz 17 轨拉片规范与跨模型模块化适配指南

> 本规范使不同能力的多模态模型（**Gemini / Claude / GPT / DeepSeek V41 Flash / MiniMax / 混元 / 千问**）在同一套标准契约下工作：**底层切点、景别、色彩与声音包络由确定性工具测量，语义标注严格按模型可用通道输入**，严禁对不可见/不可听通道做猜测或编造。

---

## 一、全量 17 轨预设指标与标准词表

| 维度 | 指标 ID (`plan.metrics`) | 中文名称 | 输出字段 / 规范词表 |
|---|---|---|---|
| **剪辑** | `shot-count` | 分镜（基础测量） | 由 `measure.mjs` / ONNX 切点生成 `shots` 与 `metrics`（禁止手工改动原片时码） |
| **剪辑** | `transitions` | 转场（单选） | **必选其一**：`硬切`、`遮挡转场`、`动作匹配`、`图形匹配`、`光影匹配`、`声音匹配`、`语义匹配`、`叠化`、`过黑场`、`过白场`、`淡入`、`淡出`、`划像`、`其他` |
| **画面** | `palette` | 色彩（基础测量） | 由切点工具实测 `color` / `frames` / `appearance` |
| **画面** | `scale` | 景别（单选） | `远景`、`全景`、`中景`、`中近景`、`近景`、`特写`、`无法判断` |
| **画面** | `composition` | 构图（可多选） | 如 `三分构图`、`中心构图`、`对称构图`、`纵深透视`、`框式构图`、`过肩镜头`、`正反打`、`俯仰斜拍`、`剪影`、`留白` |
| **画面** | `motion` | 运镜（五维正交对象） | `{ angle, movement, direction, rig, pace? }`：<br>- `angle`: `平视/俯拍/仰拍/顶拍/低角度/倾斜/无法判断`<br>- `movement`: `静止/推/拉/摇/移/升降/变焦/综合/无法判断`<br>- `direction`: `静止/无明显运动/向前/向后/向左/向右/向上/向下/跟随主体/环绕/复合多方向`<br>- `rig`: `三脚架固定/轨道/滑轨/稳定器/斯坦尼康/手持/剧烈晃动/抓拍/车载/移动载体/航拍/升降臂` |
| **画面** | `setting` | 场景空间 | 场次聚类 `scenes[]`（含 `id, name, tags, startShot, endShot, start, end, desc, spatial`） |
| **画面** | `person` | 人物 | `characters[]`（含 `id, name, role, appearance, shots`）+ 每镜 `characterIds[]` + 径向防重叠 `personGraph` |
| **画面** | `action` | 动作 | 每镜关键动作 `action`（10–24 字客观描述镜头内身体/物体动作） |
| **声音** | `sound` | 音量（基础测量） | `audio_rms.json`（0.5s 采样窗 `dBFS` `rmsDb/peakDb` 实测曲线） |
| **声音** | `dialogue` | 对白 | `{ id, start, end, speaker, speakers, text, label, detail }` |
| **声音** | `ambience` | 环境音 | `{ id, start, end, label, tags, detail }`（短标签：`风声/雨声/室内底噪/街市人声/海浪`等） |
| **声音** | `bgm` | BGM 配乐 | `{ id, start, end, label, tags, detail }` |
| **声音** | `sfx` | 特殊音效 | `{ id, start, end, label, tags, detail }`（门响、枪声、转场轰鸣、脚步声等） |
| **解释层** | `chapter` | 章节段落 | `semanticTracks["chapter"]`：`{ id, start, end, startShot, endShot, label, tags, detail }`，`tags` 为重复叙事线泳道（建议 `≤5` 字，如 `现实案发线` / `回忆线`） |
| **解释层** | `key-passage` | 高光点 | `semanticTracks["key-passage"]`：转折点/情节点/高潮段起止时码与分析依据 |
| **解释层** | `audience-emotion` | 情绪感受（严格单选） | `semanticTracks["audience-emotion"]`，每条仅允许 1 个预设标签：`紧张`、`期待`、`惊讶`、`感动`、`悲伤`、`愉悦`、`释然`、`困惑` |

---

## 二、遮挡转场与 5 类匹配转场判定铁律

针对动画电影（如《千年女优》）及 AI 生成视频高频出现的隐蔽转场，先运行 `extract_transition_strips.py` 生成 6 帧红线边界条（左 3 帧切前，右 3 帧切后），再按以下标准精细归类：

1. **`遮挡转场`**：红线紧邻第 2–5 帧存在**前景物体/元素主动掠过或铺满镜头**（柱子、门框、衣袖、行人、车辆、浓烟、水花、快速甩镜），借遮挡完成机位或时空转换。普通同场正反打不得误标。
2. **`动作匹配`**：无全屏遮挡物，相邻镜头通过**相同或延续的物理运动轨迹/姿态**完成无缝对接（如摔倒接摔倒、奔跑接异时代奔跑、转身接转身）。
3. **`图形匹配`**：相邻镜头通过**高度相似的几何轮廓、画框边界、对称构图或主体同位造型**衔接（如门洞接洞穴、电视屏幕框接全屏构图）。
4. **`光影匹配`**：利用强烈的明暗闪变、聚光灯光斑、太阳/焰火余晖或高反差色块完成视觉跨切。
5. **`声音匹配`**：借助跨越切点的台词 L-cut / J-cut、重击音效、呼吸声或连续乐句把两个不同时空缝合在一起。
6. **`语义匹配`**：无明显物理同构或音画延续，但在**意象、隐喻或戏中戏心理逻辑**上形成直接对位（如花开隐喻睁眼苏醒、青年回眸接老年怀念）。

---

## 三、跨模型输入通道适配（Model Profiles）

| 模型档位 | 代表模型 | 转场模块输入 | 画面五维输入 | 声音四轨输入 |
|---|---|---|---|---|
| **A 档：全原生视听** | Gemini / 原生音视频多模态 | `1.1s` 切点视频 + `tsheet_*.jpg` 6 帧红线校验 | `shot_sheets/ssheet_*.jpg` + 可选整片/片段视频 | `audio/chunk_*.m4a` 原声分片 + `audio_rms.json` |
| **B 档：多图/视频视觉** | Qwen-VL-Video / 混元视觉 / MiniMax | `tsheet_*.jpg` 6 帧红线边界条（含光学 cues） | `shot_sheets/ssheet_*.jpg` | 若支持原生音频则读 `.m4a`；无音频入口时结合字幕/外置 ASR 标注，并明示声轨限制 |
| **C 档：图像+长文本** | DeepSeek V41 Flash 等图像理解优先模型 | `tsheet_*.jpg` 6 帧红线边界条 + `transition_candidates.json` | `shot_sheets/ssheet_*.jpg` | 仅在提供字幕或 ASR 转写文本时填 `dialogue`；若未接入原生听音/ASR，必须如实标明 `audioStatus: "external_audio_or_asr_required"`，严禁凭画面臆造台词 |

---

## 四、可拆分执行的 4 个标准化模块（支持一键全量或按需单跑）

用户可运行全部 4 个模块（默认全量 17 轨模式），也可只选其中 1–3 个模块，全部写入各自中间 JSON 后交由 `scripts/merge_and_validate.py` 汇总：
- **模块 1 (`transitions.json`)**：输入 `transition_candidates.json` + `tsheet_*.jpg` -> 输出 `{"items": [{"shotBefore", "shotAfter", "transition", "note"}]}`。
- **模块 2 (`shots.json`)**：输入 `shot_sheets/ssheet_*.jpg` + 时码表 -> 输出 `{"shots": [{"id", "scale", "composition", "motion", "sceneId", "characterIds", "action", "description"}], "scenes": [...], "characters": [...]}`。
- **模块 3 (`audio.json`)**：输入 `audio/chunk_*.m4a` + `audio_rms.json` -> 输出 `{"dialogue": [...], "ambience": [...], "bgm": [...], "sfx": [...]}`。
- **模块 4 (`semantics.json`)**：汇总模块 1+2+3 与 `shots` 时序 -> 输出 `{"scenes": [...], "characters": [...], "personGraph": {...}, "semanticTracks": {"chapter": {"items": [...]}, "key-passage": {"items": [...]}, "audience-emotion": {"items": [...]}}}`。
