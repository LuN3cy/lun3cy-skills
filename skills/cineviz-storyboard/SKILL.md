---
name: cineviz-storyboard
description: 从本地 MP4/H.264 逐镜提取真实首帧，制作白底 Google Sans 分镜表，交付逐镜原尺寸 PNG 压缩包、可查看／复制／下载原图的离线 HTML 逐镜表和精确帧号清单，也支持 PNG、JPEG、PDF 拼图。可复用匹配片源的 CineViz 项目，或使用用户自行合法取得的兼容 CineCut 权重切镜。支持每页镜头数和页面比例设置。
---

# CineViz 分镜表

用于分镜表、逐镜拉片索引和镜头首帧导出。通过 `npx skills` 安装时使用 Node.js 22.20+；安装完成后的运行器需要 Node.js 20+、Chrome，以及可由 Chrome WebCodecs 逐帧解码的 MP4/H.264。从本 Skill 目录运行，影片与成果放在 Skill 目录之外。

## 交付逐镜原图

用户只说“解析分镜”时，默认用 `--format html`。指定 PNG、JPEG 或 PDF 时保留指定的分页拼图。所有格式均在同一次解码中生成以下文件，无需视觉模型或额外抽帧。

- `frames.zip` 内每镜一张独立 PNG，按镜头顺序从 `shot-00001.png` 开始编号。画面取自切点对应的解码首帧，保留显示尺寸，不带拼图、时码、水印或裁切。需要散图文件夹时再加 `--keep-frames`，额外保留 `frames/`。
- `storyboard.html` 双击即可浏览。点击色彩时间轴定位镜头，切换网格和列表查看时长，在大图下方点选相邻镜头。点击缩略图查看大图，点击画面切换原尺寸与适应窗口，左右键换镜，Esc 关闭。可复制图片或下载当前 PNG。浏览器限制剪贴板时请右键或长按大图复制。
- 交付时将 HTML 和 ZIP 放在同一目录，方便网页下载全部原图。若生成了 `storyboard-assets/`，务必保留在 HTML 旁边，发送时连同该目录一起打包并说明先解压。大图按需加载。不要只发送拼图或只发送缺失资源的 HTML。
- `storyboard.json` 的 `samples[].original` 对应 ZIP 内文件名，`gallery` 给出配套文件。交付前核对镜头数、清单条数和压缩包内 PNG 数量一致。保留 `film.cineviz.json` 供以后复用。长片原图需要较多磁盘空间，请预留打包临时空间。

## 已有 CineViz 项目

```sh
node scripts/run.mjs "/path/to/film.mp4" "/path/to/new-output" \
  --project "/path/to/film.cineviz.json" --format all
```

使用 CineViz 自身的 `parseProject` 与 `reattachFilm` 检查项目结构、文件大小和片源内容标识，复用原切点，不重新推理。文件名相同不足以匹配片源。项目须包含可对应到源帧的镜头边界；只有 EDL 或人工任意时码不满足首帧提取要求。这种用法无需模型权重。

## 对新影片执行 CineCut

本公开包不含模型权重，也不提供权重下载地址。用户已自行合法取得且获准使用匹配版本的两份 ONNX 权重时，可将 `backbone.onnx` 与 `temporal.onnx` 放在独立目录：

```sh
CINECUT_MODEL_DIR="/path/to/your-licensed-weights" \
  node scripts/run.mjs "/path/to/film.mp4" "/path/to/new-output" --format pdf
```

固定模型版本、预处理和 SHA-256 见 [模型说明](references/model-provenance.md)。运行器与浏览器推理器分别检查权重；缺失、损坏或版本不符即失败，不使用规则代替模型。不要承诺任意 ONNX 文件均可使用，也不要自行搜索、下载或公开分发权重。

## 导出设置

```sh
node scripts/run.mjs "/path/to/film.mp4" "/path/to/new-landscape-output" \
  --project "/path/to/film.cineviz.json" \
  --format all --per-page 12 --page-ratio 16:9
```

- `--format`：`html`（逐镜表和原图包）、`png`（命令行默认）、`jpeg`、`pdf`、`all`（同时生成三种分页拼图）。
- `--per-page`：每页 1–60 镜，默认 15。
- `--page-ratio`：`auto`（默认）或正数 `W:H`，范围 1:4 至 4:1，如 `16:9`、`3:4`、`210:297`。
- `CINEVIZ_CHROME`：兼容 Chromium 的完整可执行路径；未指定时使用已安装的 Chrome。

输出目录必须不存在，运行器自行创建并拒绝覆盖。分页拼图默认三列五行、1320×1592 像素；其他设置自动计算网格并扩大画布保证时码可读。源画面完整放入，不裁切或拉伸；页面仅标镜号与起止时码。末页不足时留白。HTML 按每页镜数分页，列数会随屏幕宽度调整。页面比例只影响排版，原图尺寸保持不变。

成果包含所选格式、`storyboard.json` 和可重开的 `film.cineviz.json`。清单记录源帧号、归一化解码时码、原始 PTS、画面尺寸、网格和字体。首帧来自重新逐帧解码后的精确源帧，不用近似跳转、代表帧或固定帧率推算。自动切点仍为待复核候选。

Google Sans 及其许可已随包提供，绘制前等待本地字体加载。运行器阻止页面访问外网，原片保持在原位置。解码、字体或帧号检查失败时不要把不完整输出当成完成。可先运行 `node scripts/verify-runtime.mjs` 检查包内文件完整性。

第三方许可见 `licenses/` 与 `vendor/playwright-core/`；[构建来源](references/runtime-provenance.md) 说明公开包的选择范围。
