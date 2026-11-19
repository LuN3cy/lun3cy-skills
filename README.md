# LuN3cy Skills

LuN3cy 的个人 Agent Skill 库。每个 Skill 放在 `skills/` 下，可单独安装到当前项目。

## 安装一键解析分镜

在项目目录运行以下命令，按提示选择使用的 Agent。需要 Node.js 22.20 或更新版本。

```sh
npx skills add LuN3cy/lun3cy-skills --skill cineviz-storyboard
```

给 Agent 的一句话：

> 请从 GitHub 的 LuN3cy/lun3cy-skills 安装 cineviz-storyboard，用它分析这部影片，按每页 12 镜、16:9 导出 PDF。

## CineViz 一键解析分镜

从每个镜头取首帧，白底分镜表仅标镜号与起止时间。可选择 PNG、JPEG 或 PDF、每页 1–60 镜及自定义页面比例。需要本机 Chrome 或兼容 Chromium。

- **已有 CineViz 项目**：提供原片与匹配的镜头项目 JSON，直接导出分镜表。
- **只有原片**：自动切镜需要你有权使用的兼容 CineCut 模型。在本机设置 `CINECUT_MODEL_DIR` 后运行。公开安装包仅包含运行程序和字体。

[查看用法、参数和输入要求](skills/cineviz-storyboard/SKILL.md)
