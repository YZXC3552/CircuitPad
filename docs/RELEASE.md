# 为 CircuitPad 发布 GitHub Release

这份指南以 [YZXC3552/CircuitPad](https://github.com/YZXC3552/CircuitPad) 的 `main` 分支为例。用 PowerShell 准备文件，再在 GitHub 网页完成发布。网页流程无需安装 GitHub CLI。

**先选版本，再选提交，最后上传成品。** Git 提交记录文件内容，标签给某次提交取一个固定名字，Release 把标签、更新说明和下载附件放在一起。私有仓库的 Release 只对有仓库读取权限的人可见，管理发布需要写入权限。详见 [GitHub 对 Release 和访问权限的说明](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)。

## 第一步　确定要发哪个版本

打开[已有版本](https://github.com/YZXC3552/CircuitPad/releases)和[标签](https://github.com/YZXC3552/CircuitPad/tags)，先确认名称没有被占用。下表是本项目可以采用的命名示例。

| 情况 | 示例标签 | 网页选项 |
| --- | --- | --- |
| 首个稳定版 | `v1.0.0` | 正式版 |
| 修复显示或操作问题 | `v1.0.1` | 正式版 |
| 新增兼容现有方案的功能 | `v1.1.0` | 正式版 |
| 想先请协作者试用 | `v1.1.0-beta.1` | 勾选预发布 |

`Mod60-v2.json` 中的 v2 表示方案文件格式。它与软件的 Release 版本号分别管理。下文复现首版 v1.0.0 的流程。下一版请换用未占用的标签，同步更新 `src/index.html` 中的 version 元数据和 `CHANGELOG.md`，然后重新构建。

## 第二步　准备并核对发布提交

在含 `.git` 和 `build.js` 的仓库根目录打开 PowerShell。使用解压的源码可以构建，但以下 Git 操作要在有历史记录的仓库里进行。

```powershell
git status --short --branch
git remote get-url origin
git log -1 --oneline
```

确认分支为 `main`，远程地址对应 `YZXC3552/CircuitPad`。切换分支或覆盖生成文件前，先保存自己的修改。

- **发布已经推送的版本**。如果网页和示例已经构建、测试、提交，且该提交就是要发布的版本，直接核对下面的提交号。只写在本机的新文档不会自动进入该版本。
- **发布修改后的版本**。先按[源码构建指南](BUILD.md)重新构建并测试。如果改了计数器布局，记得更新配套图纸和说明。运行 `git status --short` 查看变动，只暂存打算发布的文件。

例如，仅提交这两份指南时可以运行以下命令。若改动了程序，还应逐项加入对应源码、测试和生成文件。已有提交且没有新改动时跳过这段。

```powershell
git add -- docs/BUILD.md docs/RELEASE.md
git diff --cached --stat
git diff --cached --check
```

确认暂存内容正确后再提交并推送。按实际改动修改提交说明。

```powershell
git commit -m "Document the CircuitPad build and release process"
git push origin main
```

记录当前提交，并与 GitHub 的 [main 分支提交记录](https://github.com/YZXC3552/CircuitPad/commits/main/)核对。

```powershell
$commit = git rev-parse HEAD
$commit
git ls-remote origin refs/heads/main
```

两处长提交号应一致。如果查询失败或提交号不同，先核对账号、分支和推送结果。网页里点开最新提交可以查看完整编号。保持这个 PowerShell 窗口打开，下一步会用到 `$commit`。

## 第三步　打包给使用者下载的文件

建议提供下列两个主要附件，另附示例 JSON、高清图和校验清单，方便单独下载。

| 附件 | 内容和用途 |
| --- | --- |
| `CircuitPad.html` | 单文件规划器，下载后用浏览器打开 |
| `CircuitPad-v1.0.0-offline.zip` | 规划器、MIT 许可、两版模 60 JSON、搭建说明及高清图，解压后说明里的相对链接仍然有效 |

GitHub 会随标签自动提供源码 ZIP 和 tar.gz，详见[官方源码归档说明](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)。每次发布请从目标提交重新打包。

在同一窗口运行下列命令。文件取自 **`$commit` 指定的 Git 提交**。未提交的本地改动不会被打入。生成目录位于仓库外的 `release-版本号` 文件夹中，已有同名目录时会停止，以免覆盖旧包。

```powershell
$version = 'v1.0.0'
if (-not $commit) { throw '请先执行第二步，确认提交号' }
$dest = Join-Path (Split-Path -Parent (Get-Location).Path) "release-$version"
if (Test-Path -LiteralPath $dest) { throw '发布目录已存在，请先核对版本及原文件' }
New-Item -ItemType Directory -Path $dest -ErrorAction Stop | Out-Null
$zip = Join-Path $dest "CircuitPad-$version-offline.zip"

git -c core.autocrlf=false archive --format=zip --prefix="CircuitPad-$version/" --output="$zip" "$($commit):output" CircuitPad.html LICENSE Mod60-v2.json Mod60.json Mod60.md Mod60.png
if ($LASTEXITCODE -ne 0) { throw 'ZIP 打包失败，请检查目标提交中的 output 目录' }

Expand-Archive -LiteralPath $zip -DestinationPath $dest -ErrorAction Stop
$html = Join-Path $dest "CircuitPad-$version\CircuitPad.html"
$assets = @($html, $zip, (Join-Path $dest "CircuitPad-$version\Mod60-v2.json"), (Join-Path $dest "CircuitPad-$version\Mod60.png"))
Get-Item -LiteralPath $assets | Select-Object FullName, Length
Get-FileHash -LiteralPath $assets -Algorithm SHA256 |
    ForEach-Object { $_.Hash.ToLowerInvariant() + '  ' + (Split-Path -Leaf $_.Path) } |
    Set-Content -Encoding ascii -LiteralPath (Join-Path $dest 'SHA256SUMS.txt')
```

发布目录与仓库目录同级。先打开解压目录中的网页，测试元件放置、模 60 示例和 JSON 导入导出。校验清单按下载附件名记录 SHA-256。

## 第四步　在 GitHub 网页保存草稿

1. 登录有写入权限的账号，打开 [新建 Release](https://github.com/YZXC3552/CircuitPad/releases/new)。也可以在仓库首页进入 **Releases**，选择 **Draft a new release**。
2. 在 **Choose a tag** 输入上面的版本号，例如 `v1.0.0`，选择创建新标签。若选择已有标签，先确认标签指向步骤二的提交。
3. 新标签的 **Target** 选择 `main`。若有其他人同时提交，请在发布前再次核对分支的最新提交。如果已经变化，可以按下方“固定到指定提交”操作。
4. 在 **Release title** 填入 `CircuitPad v1.0.0 · UIB-68 面包板布局规划器`。说明可以使用下方模板。后续版本可先选上一个标签，再用 **Generate release notes** 生成初稿并校对。
5. 在附件区域拖入第三步的 HTML、ZIP、Mod60-v2.json、Mod60.png 和 SHA256SUMS.txt。等五个附件全部上传后检查文件名。
6. 试用版勾选 **This is a pre-release**。稳定版可选 **Set as latest release**。先点 **Save draft** 保存草稿，回到 Releases 列表查看。

如果仓库启用了不可变发布，请在草稿阶段备齐所有附件。参见 [GitHub 官方发布操作指南](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。

### 可直接修改的发布说明

```markdown
## CircuitPad v1.0.0

适用于 UIB-68 面包板的离线布局规划器。

### 功能
- 放置窄体、宽体 DIP 芯片及数码管、电阻、电容、LED、二极管。
- 支持水平和垂直布线、孔位标签、连通区域和跨孔数查看。
- 内置模 60 计数器示例，支持 JSON、PNG 和 CSV 导出。

### 下载和使用
- 只用规划器，下载 CircuitPad.html，用 Edge 或 Chrome 打开。
- 需要示例和搭建图，下载 CircuitPad-v1.0.0-offline.zip，完整解压后打开 CircuitPad.html。

### 兼容性
- 可导入 v1 和 v2 方案，导出格式为 v2。升级前建议先导出本地草稿。
- 仅用于布局和连接规划，不进行电路仿真。
```

## 第五步　正式发布并复核

1. 打开草稿，最后核对仓库、标签、目标提交、附件和预发布选项。
2. **确定要发布时才点击 Publish release**。保存草稿可以留到以后继续。
3. 打开[发布列表](https://github.com/YZXC3552/CircuitPad/releases)，确认版本已发布，点击标签核对提交。展开 **Assets**，确认自传的五个附件都在。
4. 下载附件到一个新目录。使用 `Get-FileHash -LiteralPath '下载文件的实际路径'` 比对 SHA-256。解压并打开网页，确认内置模 60 方案能载入。若发布后发现程序错误，建议修复后使用新的补丁版本号。

## 遇到问题时

**固定到指定提交。** 仅当 `main` 在打包后发生变化，又希望发布刚才打包的提交时使用。先确认标签在远程和本地都未被占用。以下命令会在远程创建标签，请在确定版本号后执行。然后在网页选择这个已有标签。

```powershell
git tag -a $version $commit -m "CircuitPad $version"
if ($LASTEXITCODE -ne 0) { throw '标签创建失败，请检查是否重名' }
git push origin "refs/tags/$version"
```

**网页出现 404 或没有发布按钮。** 确认登录的账号能访问仓库，且有写入权限。Git、GitHub 网页与插件的登录状态可以不同。仓库仍为私有时，接收者也需要仓库读取权限。

**Git 连接超时。** 先确认浏览器能打开项目页，再检查本机网络和代理。认证错误需要检查登录账号和凭据。

**推送需要重新认证。** 使用 Git 的登录提示完成授权。若已安装 GitHub CLI，也可按 [gh auth login](https://cli.github.com/manual/gh_auth_login) 登录，再按 [gh auth setup-git](https://cli.github.com/manual/gh_auth_setup-git) 配置 Git 使用该凭据。不要把访问令牌写入项目、发布说明或仓库 URL。
