# 从源码构建 CircuitPad

**目标是生成一个可离线使用的 [CircuitPad.html](../output/CircuitPad.html)。** 如果只想使用规划器，下载这个文件并用 Edge 或 Chrome 打开即可。修改源码后，按下面的步骤重新构建。

## 1. 找到项目根目录

在 Windows 文件资源管理器中打开包含 `build.js`、`src` 和 `mod60` 的文件夹，点击地址栏，输入 `powershell` 并回车。后面的命令都在这个窗口中运行。

- **已有仓库**。进入 CircuitPad 根目录。用 `git status` 确认分支，后续命令均以该目录为起点。
- **ZIP 副本**。先完整解压，再进入含 `build.js` 的那一层。解压出的源码可以构建。需要提交和推送时请使用 Git 仓库。
- **换一台电脑**。已安装 Git 且能访问仓库时，可在准备存放项目的父目录执行以下两行。已有仓库可以跳过。

```powershell
git clone https://github.com/YZXC3552/CircuitPad.git
Set-Location -LiteralPath .\CircuitPad
```

安装 [Node.js](https://nodejs.org/en/download)，建议选已验证的 24.x 系列。安装完重新打开 PowerShell，在项目根目录运行检查。

```powershell
Get-Location
Get-Item .\build.js, .\src\index.html, .\mod60\layout.js
node --version
```

应看到三个文件和 Node.js 版本号。本项目的标准构建直接使用 Node.js 内置模块，无需安装 npm 依赖，也无需启动服务器。

## 2. 构建并测试

`build.js` 会覆盖仓库内的 `output/CircuitPad.html` 、`output/Mod60-v2.json` 和 `output/LICENSE`。自己设计的方案请另取文件名，避免同名覆盖。建议先保存浏览器里的草稿。

```powershell
node .\build.js
if ($LASTEXITCODE -ne 0) { throw '构建失败，请检查上面的报错' }

Get-Item .\output\CircuitPad.html, .\output\Mod60-v2.json |
    Select-Object Name, Length, LastWriteTime

node --test
if ($LASTEXITCODE -ne 0) { throw '测试失败，请先修复再发布' }
```

构建成功时脚本通常没有文字输出。列出的两个成品文件应存在且大小大于 0。构建同时复制根目录的 MIT 许可，并将全文写入 HTML 注释。测试结果看 `fail 0`。测试中包含离线交付检查，请先构建再测试。

若只拿到部分源码，请先获取完整仓库或 GitHub 的 Source code 压缩包。完整测试还会读取旧版 JSON 和搭建说明。

## 3. 打开成品并验收

双击 `output\CircuitPad.html`，或在 PowerShell 运行下面的命令。

```powershell
Start-Process -FilePath '.\output\CircuitPad.html'
```

1. 先备份现有草稿，再从左上角方案菜单载入“模 60 计数器”。核对 36 个元件、104 条导线、6 个独立标签。
2. 在元件清单点击 U1，放大后确认有缺口、脚号和金色 1 脚标记。按 `V`，悬停导线查看连接区域与孔数。
3. 导出一份临时 JSON，重新导入并核对元件和导线数量。测试结束后可恢复自己的方案。

## 4. 修改哪些文件

| 要改的内容 | 编辑入口 |
| --- | --- |
| 页面结构、样式、交互 | `src/index.html`、`src/style.css`、`src/app.js` |
| 面包板内连与绘制 | `src/model.js`、`src/draw.js` |
| 元件库、封装、图形 | `src/library.js`、`src/parts.js`、`src/part-art.js` |
| 方案校验、CSV 导出 | `src/project.js` |
| 模 60 电路及其说明 | `mod60/layout.js`、`mod60/guide.js`、`mod60/diagram.js` |

每次改完源码，重复第 2 步并刷新浏览器。`build.js` 会把样式、脚本和模 60 示例嵌入 HTML，同时将示例转换为 v2 JSON。直接编辑成品会在下次构建时丢失。直接打开 `src/index.html` 也不会加载构建时嵌入的示例。

## 5. 可选，重新生成模 60 配套资料

只改网页时跳过本节。若修改了计数器布局，请在仓库根目录依次更新两版方案和搭建说明，避免图纸、清单和内置示例来自不同版本。

```powershell
node .\build.js
if ($LASTEXITCODE -ne 0) { throw '网页构建失败' }
node .\mod60\layout.js
if ($LASTEXITCODE -ne 0) { throw '旧版 JSON 生成失败' }
node .\mod60\guide.js
if ($LASTEXITCODE -ne 0) { throw '搭建说明生成失败' }
node --test
if ($LASTEXITCODE -ne 0) { throw '测试未通过' }
```

`layout.js` 写入 `output/Mod60.json`，`guide.js` 写入 `output/Mod60.md`。若还要更新 `output/Mod60.png`，绘图脚本需要 [@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas)。下面使用本次实测版本。首次安装需要联网，已安装时可跳过第一行。

```powershell
npm.cmd install --no-save --package-lock=false @napi-rs/canvas@0.1.100
node .\mod60\diagram.js
Get-Item .\output\Mod60.png
```

图中文字可能受系统字体影响。`CircuitPad-parts.png` 和 `CircuitPad-preview.png` 是已有预览图，上述脚本不会重绘这两张图。

## 故障速查

| 现象 | 处理 |
| --- | --- |
| 找不到 `node` | 重开 PowerShell，运行 `Get-Command node`，确认 Node.js 已加入 PATH |
| 找不到 `LICENSE` | 在项目根目录恢复许可证文件后重新构建 |
| 找不到 `build.js` | 回到包含 `src`、`mod60` 和 `build.js` 的项目根目录 |
| 测试找不到 `Mod60.json` | 在 `node build.js` 之后运行 `node mod60/layout.js`，再测试 |
| 页面看起来没变 | 核对地址栏是否打开了仓库内层的成品，按 `Ctrl+F5` 刷新 |
| 绘图提示找不到 `@napi-rs/canvas` | 在仓库根目录安装第 5 节的绘图依赖。省略绘图也能生成离线网页 |

[返回项目说明](../README.md) · [下一步，发布 GitHub Release](RELEASE.md)
