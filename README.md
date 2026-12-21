# LuN3cy Skills

LuN3cy 的个人 Agent Skill 库。每个 Skill 放在 `skills/` 下，可单独安装到当前项目。

## CineViz 一键全量拉片

在项目目录运行，选择使用的 Agent。

```sh
npx skills add LuN3cy/lun3cy-skills --skill cineviz-research
```

提供影片或已有 CineViz 项目，按随包的 `assets/plan.json` 分析 17 条预设轨道和 33 个图表，交付可回导的项目、图表数据及 HTML、PDF 报告。分镜取帧需要原片。[查看运行环境和使用步骤](skills/cineviz-research/SKILL.md)

## 安装一键解析分镜

在项目目录运行以下命令，按提示选择使用的 Agent。需要 Node.js 22.20 或更新版本。

```sh
npx skills add LuN3cy/lun3cy-skills --skill cineviz-storyboard
```

给 Agent 的一句话：

> 请从 GitHub 的 LuN3cy/lun3cy-skills 安装 cineviz-storyboard，用它分析这部影片，按每页 12 镜、16:9 导出 PDF。

## CineViz 一键解析分镜

从每个镜头取首帧，白底分镜表仅标镜号与起止时间。每次都交付原尺寸首帧 PNG 压缩包和可离线查看、复制、下载原图的 HTML 逐镜表。可额外生成 PNG、JPEG 或 PDF 拼图，每页 1–60 镜，支持自定义页面比例。需要本机 Chrome 或兼容 Chromium。

- **已有 CineViz 项目**：提供原片与匹配的镜头项目 JSON，直接导出分镜表。
- **只有原片**：自动切镜需要你有权使用的兼容 CineCut 模型。在本机设置 `CINECUT_MODEL_DIR` 后运行。公开安装包仅包含运行程序和字体。

[查看用法、参数和输入要求](skills/cineviz-storyboard/SKILL.md)

## lun3cy design 网站设计 Skill

在目标项目目录运行，按提示选择你使用的 Agent：

```sh
npx skills add LuN3cy/lun3cy-skills --skill lun3cy-portfolio
```

包含首页、文章、经历、联系四个页面，以及作品筛选、详情预览和可选音乐播放器。用 `content.json` 替换示例内容，用 `customize.css` 调整主题。

[查看 Skill 与使用说明](skills/lun3cy-portfolio/SKILL.md) · [查看模板预览](https://lun3cy.top/template-preview/)
