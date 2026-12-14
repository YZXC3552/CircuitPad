# CircuitPad

**在插第一根线之前，先把电路布局画好。** CircuitPad 是为 UIB-68 双面包板设计的离线布局工具。放置芯片、标出引脚、规划直线布线，再带着孔位图和逐线清单去实验台搭建。

[下载单文件 HTML](https://github.com/YZXC3552/CircuitPad/releases/latest/download/CircuitPad.html) · [最新发布与离线包](https://github.com/YZXC3552/CircuitPad/releases/latest) · [操作手册](docs/USAGE.md) · [MIT](LICENSE)

<a href="output/CircuitPad-parts.png"><img src="output/CircuitPad-parts.png" alt="模 60 计数器的左板布局，含双数码管、六片 DIP 芯片与彩色直线布线" width="670"></a>

*模 60 计数器的左板布局。点击图片查看大图，或下载 [v2 方案](output/Mod60-v2.json) 继续编辑。*

## 第一次使用

1. 下载 `CircuitPad.html`，用近期版本的 Edge 或 Chrome 打开。无需安装软件、启动服务或登录账号。
2. 点击左上角方案名，选择「载入模 60 计数器」。也可从「新建空白方案」开始。
3. 在元件清单中点 `U1`，放大查看金色 1 脚标记。按 `V`，悬停导线查看端点、间隔孔数和连通区域。
4. 按 `Ctrl+S` 保存 JSON。浏览器只保留当前草稿，换设备、更换 HTML 文件或加载其他方案前，先把自己的方案导出。

## 在板上操作

| 快捷键 | 用途 | 操作 |
| --- | --- | --- |
| `P` | 元件库 | 选择封装和型号。DIP 点击最左列即可跨槽，两脚元件依次点两个孔 |
| `R` / `Esc` | 放置方向 | 旋转 180° / 结束放置 |
| `C` | 连接 | 设置颜色和线名，再点同行或同列的两个孔 |
| `T` | 标注 | 给电源、时钟、复位或测试点添加孔位标签 |
| `V` | 浏览 | 查看板内金属夹和导线组成的连通区域 |
| `0` | 全板 | 滚轮缩放、拖动空白处平移，按 0 复位视图 |
| `Ctrl+Z` / `Ctrl+Y` | 历史 | 撤销 / 重做 |

支持 4–40 偶数脚的窄体和宽体 DIP、一位七段数码管、电阻、电容、LED 及二极管。预设包含 74LS163、74LS20、74LS00 和 CD4511。可自定义位号、型号、引脚名，支持移动、复制和占位检查。

**搭建边界**　模型含 4,640 孔。左右两板独立，每排电源轨在本板中点断开。导线只走水平或竖直直线，交叉处不导通。软件不模拟芯片逻辑、元件电流或数码管输出。按实物核对排距、引脚和电源分段后再搭建。

## 文件与示例

| 需要什么 | 选用文件 |
| --- | --- |
| 离线运行 | [CircuitPad.html](output/CircuitPad.html) |
| 继续编辑 | [模 60 v2 方案](output/Mod60-v2.json)，也可导入[旧版文件](output/Mod60.json) |
| 对照实物 | [搭建说明](output/Mod60.md) · [高清孔位图](output/Mod60.png) |
| 自制清单 | 从应用导出 PNG 全板图、CSV 逐线与逐脚清单 |

## 本地开发

在含 `build.js` 的仓库根目录运行。标准构建使用 Node.js 内置模块，已在 Node.js 24 上验证。

```sh
node build.js
node --test
```

网页源码在 `src/`，计数器示例在 `mod60/`，测试在 `tests/`。修改源码后重新生成 `output/` 成品。只有重绘示例图纸时才需要额外的 Canvas 依赖。

[源码构建](docs/BUILD.md) · [参与开发](CONTRIBUTING.md) · [发布指南](docs/RELEASE.md) · [更新日志](CHANGELOG.md)

## 开发与许可

- **项目发起人和维护者**　[YZXC3552](https://github.com/YZXC3552)，负责实物需求、设计取舍与版本发布。
- **AI 共同开发者**　OpenAI Codex，参与布局算法、元件绘制、示例电路、测试和文档编写。

项目采用 [MIT 许可证](LICENSE)。再分发软件时请保留版权和许可声明。UIB-68 型号和器件名称用于说明兼容性。本项目独立开发，与设备及芯片厂商无隶属关系。
