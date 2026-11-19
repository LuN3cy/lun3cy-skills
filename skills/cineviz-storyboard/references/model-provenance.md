# CineCut 模型来源与兼容性

本 Skill 的模型接口对应 CineViz 本机研究版本 `bytenn-compat-research-20261106`。历史兼容权重由本机已安装的剪映 11.7.0 资产转换而来，并非自训模型；公开再分发许可尚未建立。本仓库不含这些权重，不托管、不链接原始权重，也不将执行库许可证当作模型许可证。

新影片的 CineCut 分析仅限用户自行合法取得且获准使用的兼容权重。`CINECUT_MODEL_DIR` 指向独立目录，内含以下两个文件；公开包中的固定清单决定版本、预处理与阈值，不采用外部目录中的任意清单。

| 文件 | 固定 SHA-256 |
| --- | --- |
| `backbone.onnx` | `9e073a8c6011586b3eb97534f094f0a593bc32b268a6f5ef414f76be10e02fc5` |
| `temporal.onnx` | `e542b93b166a9ba6cfe9405affd63c4b87f74f8d78d2f1b377ba9ed50682c1a3` |

输入 96×96、BGR、`x/127.5-1`，时序窗口 7，阈值 0.35。运行器将固定哈希写入自身校验逻辑，推理器再次对读取到的字节校验 SHA-256。目录仅通过 localhost 提供这两个指定文件，不公开托管该目录。

已有 `cineviz.film.v1` 项目可使用 `--project`，经原片内容核对后直接提取源帧，不加载或需要权重。该方式不更改模型来源记录，也不将候选切点表述为人工真值。

`licenses/ONNXRuntime-LICENSE`、`licenses/MP4Box-LICENSE`、`vendor/playwright-core/LICENSE` 与 `licenses/GoogleSans-OFL.txt` 仅覆盖各自执行库或字体。
