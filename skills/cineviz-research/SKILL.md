---
name: cineviz-research
description: CineViz 一键跨模型全量 17 轨拉片与可模块化执行 Skill。支持从原片或已有 CineViz 项目（cineviz.film.v1）出发，调用本地确定性脚本生成分镜色彩基线、6 帧红线转场边界条与画面/声纹证据包，适配 Gemini / Claude / GPT / DeepSeek V41 Flash / MiniMax / 混元 / 千问 等不同输入能力的多模态模型，最终一键导出可回导工作台的项目 JSON、论文级图表（PNG/JSON）以及 HTML/PDF 报告整合包。
---

# CineViz 一键全量与模块化拉片 Skill

报告版式遵循 [CineViz 版 Atlas 排版规范](references/cineviz-atlas.md)，17 轨词表与模型能力分档详见 [17 轨标准与跨模型适配规范](references/track-schema-and-profiles.md)，五层证据分级见 [五层证据约定](references/layers.md)。

---

## 一、一键标准执行管线（支持全量 17 轨或按需单选模块）

### Step 1 · 确定方案与测量底座

若指令附带定制的 `metrics` 与 `viewIds`，请复制 `assets/plan.json` 为本次任务的 `plan.json`，仅替换这两个字段。后续测量、证据处理和交付均使用同一份定制方案，保留主安装目录的默认文件。

两个工作台脚本在退出前会等待归档回执。请等待脚本自行退出，分别报告本地文件和云端状态。`CINEVIZ_ARCHIVE` 中 `written=true` 表示本次本地文件写入完成，仅 `state=stored` 表示已取得云端回执。若归档未确认，请保留本地 JSON，联网后可重新导入补存，勿为等待备份而重复测量。

1. 检查 `assets/plan.json`（或用户提供的 `plan.json`）：
   - `cineviz.agent-plan.v1` 规定了本次分析包含的 `metrics` 与 `viewIds`。
   - 若用户要求**“一键全量拉片”**，默认启用全部 17 轨：`shot-count`、`transitions`、`palette`、`scale`、`composition`、`motion`、`setting`、`person`、`action`、`sound`、`dialogue`、`ambience`、`bgm`、`sfx`、`chapter`、`key-passage`、`audience-emotion`。
   - 也允许用户只选择其中 1–3 个模块（例如只做 `transitions` 转场精标，或只做画面+声音轨）。
2. 检查输入项目文件：
   - 若输入是原始影片 `.mp4`（尚无 `cineviz.film.v1`），先运行确定性切片测色与 RMS 测量：
     ```sh
     node scripts/measure.mjs "影片.mp4" "assets/plan.json" "https://cineviz.top/" "measured.json"
     ```
   - 若已有本机测量项目 JSON，保留它的原片标识（`sha256` / `chunkDigest`）、逐镜时码与色彩实测值，禁止篡改切点时间戳。

### Step 2 · 本地确定性证据抽取（跨模型一致性核心）
无论当前运行模型是否支持原生视频输入，**切点边界条与逐镜联系表必须由本地工具确定性生成**，避免普通均匀抽帧漏掉 ±0.25s 瞬时遮挡物：

1. **提取跨切点 6 帧红线边界条（转场模块必备）**：
   ```sh
   python3 scripts/extract_transition_strips.py \
     --video "影片.mp4" \
     --project "measured.json" \
     --out "evidence/transitions"
   ```
   - 优先对触发光学信号（`occlusion_sig` / `wipe_sig` / `transient_occluder` / `dissolve_sig` / `black_dip` / `white_flash` / `match_shape_sig` / `match_motion_sig` / `cross_setting`）的候选切点生成 6 帧红线边界条 `tsheet_*.jpg`（红线左 3 帧切前，右 3 帧切后）。若需全量逐边界核对可追加 `--all`；原生视频模型可追加 `--export-clips` 生成 `1.1s` 切片。
2. **提取逐镜画面联系表与声音能量包络（画面 / 声音 / 解释层必备）**：
   ```sh
   python3 scripts/extract_shot_evidence.py \
     --video "影片.mp4" \
     --project "measured.json" \
     --out "evidence" \
     --export-audio-chunks
   ```
   - 产出 `shot_sheets/ssheet_*.jpg`（每镜 `22%` + `55%` 双帧含镜号与时码）、`audio/audio_rms.json`（0.5s `dBFS` 实测曲线）与 10 分钟音频分片 `audio/chunk_*.m4a`。

### Step 3 · 四大标准化模块标注（按模型能力分档执行）
严格按 `references/track-schema-and-profiles.md` 执行以下模块（支持并发分片，严禁猜测未提供通道的内容）：

- **模块 1 · 转场精标 (`transitions.json`)**：
  - 逐条检查 `tsheet_*.jpg` 红线两侧帧，按统一 15 类词表精确分类：`硬切`、`遮挡转场`、`动作匹配`、`图形匹配`、`光影匹配`、`声音匹配`、`语义匹配`、`叠化`、`过黑场`、`过白场`、`淡入`、`淡出`、`划像`、`其他`。
  - 重点防漏判：**红线第 2–5 帧出现前景遮挡物掠过/铺满画幅即判为 `遮挡转场`**；无遮挡但凭轨迹/轮廓/光影/声桥/隐喻衔接跨时空的，按具体匹配子类型归类并附 `10–25` 字可见证据 `note`。
- **模块 2 · 画面与构图 (`shots.json`)**：
  - 对照 `shot_sheets/ssheet_*.jpg`（视频模型可结合片段），输出每镜 `scale`（单选）、`composition`（构图标签数组）、五维正交 `motion`（`angle/movement/direction/rig`）、`sceneId`、`characterIds`、`action` 及客观 `description`，并汇总 `scenes[]` 与 `characters[]`。
- **模块 3 · 声音四轨 (`audio.json`)**：
  - **A 档原生音频模型**：直听 `audio/chunk_*.m4a` 对照 `audio_rms.json`，分离转写 `dialogue`、`ambience`（短标签）、`bgm`、`sfx`。
  - **B/C 档无原生音频模型**：若已有字幕或外置 ASR 转写文本，可结合 `audio_rms.json` 能量波峰波谷完成结构化整理；若完全未接入音频通道，必须明确标记 `audioStatus: "external_audio_or_asr_required"`，不得臆造对白或配乐。
- **模块 4 · 解释层归纳 (`semantics.json`)**：
  - 汇总前 3 步结构化数据与全片时长，归并 `chapter`（含 `≤5` 字可重复叙事线泳道标签）、`key-passage`（高光/转折段）、严格单选 `audience-emotion`（仅限 8 个预设标签之一），并构建防重叠的径向 `personGraph`。

### Step 4 · 校验合并与一键交付整合包
1. 合并规范化校验生成 `项目.json`（自动校准词表、合并 5 维运镜与单选情绪）：
   ```sh
   python3 scripts/merge_and_validate.py \
     --project "measured.json" \
     --transitions "modules/transitions.json" \
     --shots "modules/shots.json" \
     --audio "modules/audio.json" \
     --audio-rms "evidence/audio/audio_rms.json" \
     --semantics "modules/semantics.json" \
     --model-name "ModelName" \
     --out "项目.json"
   ```
2. 运行工作台渲染导出整合包（需 Node 20+、Chrome/Chromium 与可访问的 CineViz 实例）：
   ```sh
   node scripts/finish.mjs "项目.json" "assets/plan.json" "https://cineviz.top/" "拉片交付包.zip"
   ```
   - 若计划导出 `contact-sheet`（分镜图），在命令末尾追加原片 `"影片.mp4"` 路径。
   - **全量可视化 1:1 覆盖硬性约束**：`plan.json` 中凡列入 `metrics` 的轨道（若未手动裁剪该轨 `viewIds`）及工作台画布中已有的可见图表节点，均会自动展开为 `assets/views.json` 中对应的全部可视化（包括 `palette` 的色彩条形码/色彩指纹/色彩雷达图/明度曲线/反差曲线、`dialogue` 的对白记录表/文本长度分布/对白词云、`person` 含头像与连线的关系图/伴随出现统计、声音总览与时间轴、叙事与情绪并行时间轴等），确保分析多少指标与可视化，就在 `figures/`、`拉片报告.html` 与 `拉片报告.pdf` 中完整呈现多少。
   - 最终产出 `拉片交付包.zip`，内置：可回导的 `项目.json`、`方案.json`、`节点状态.json`、可直接插入学术论文的高清统计图表 `figures/*.{png,json}`，以及支持在线交互浏览与双栏排版的 `拉片报告.html` / `拉片报告.pdf`。
   - 离线或快速检查单个项目 JSON 时，也可直接调用 `scripts/analyze_project.py` 进行局部区间的无原片重算校验。
