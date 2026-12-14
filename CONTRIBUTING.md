# 参与 CircuitPad 开发

遇到孔位、脚号或连通性问题时，请在 [Issues](https://github.com/YZXC3552/CircuitPad/issues) 中提供浏览器、软件版本、最短复现步骤、期望结果和实际结果。用具体孔号描述，例如 `L1-C21` 到 `L1-C42`。附图或 JSON 前请删除私人信息。

## 提交改动

1. 从最新 `main` 建立分支。没有仓库写权限时可以通过 Fork 提交 Pull Request。
2. 按[构建指南](docs/BUILD.md)检查环境。先在 `tests/` 加入能复现问题的用例，再修改源码。
3. 运行 `node build.js` 和 `node --test`。检查 `git diff`，把源码和对应的生成文件一起提交。修改示例时，请同步更新旧版测试样本和图纸。
4. 在 Pull Request 中写明解决的问题和验证结果。涉及交互时请附截图，涉及文件格式时请用 v1 和 v2 示例各验证一次。

## 修改前先定位

| 功能 | 主要文件 | 建议复查 |
| --- | --- | --- |
| 孔位和内连 | `src/model.js` | 两侧独立、五孔夹、电源轨中点断开、跨空隙测距 |
| 元件 | `src/library.js`、`src/parts.js`、`src/part-art.js` | 放置、翻转、占位和 CSV 脚号一致 |
| 画布和界面 | `src/draw.js`、`src/app.js`、`src/style.css` | 缩放、悬停、拖动、撤销、窄屏布局 |
| 导入导出 | `src/project.js`、`src/parts.js` | 旧文件兼容、非法输入拒绝、无损往返 |

不要提交个人草稿、令牌、私有备份或缺少再分发授权的素材。若发现涉及敏感数据的问题，请先向维护者私下报告，避免在公开 Issue 中放入凭据。
