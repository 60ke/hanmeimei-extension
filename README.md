# <img src="duidu/icons/128.png" width="48" alt=""> 韩梅梅 · 网页翻译 | Hanmeimei

Chrome / Edge 扩展 · 0.1.19 · [韩梅梅桌面版](https://github.com/60ke/hanmeimei)

段落双语对照、划词翻译、英美发音与生词本。图标沿用桌面版黑白人物头像。为兼容旧版，保留 duidu 目录和原有存储标识。

界面跟随浏览器语言自动显示简体中文或英文，翻译目标语言可单独选择。

| 界面 / Interface | 简体中文 | English |
| --- | --- | --- |
| 划词 / Selection | [截图](store/zh-CN/02-word.png) | [Screenshot](store/en/02-word.png) |
| 设置 / Settings | [截图](store/zh-CN/03-settings.png) | [Screenshot](store/en/03-settings.png) |
| 生词本 / Vocabulary | [截图](store/zh-CN/04-book.png) | [Screenshot](store/en/04-book.png) |

## 从旧版更新

如果原先加载的就是当前 duidu 目录，到扩展管理页点击韩梅梅卡片上的重新加载按钮即可。若在其他位置加载，请先用新版 duidu 目录内容覆盖原目录，再重新加载。保留原扩展即可保留设置和生词。浏览器若提示新增权限，请确认允许访问需要翻译的网站。新版使用 activeTab 和 scripting，在打开弹窗时检测并补载缺失的网页脚本。浏览器内部页和扩展商店仍受浏览器限制。

## 开始使用

设置页的开关、选项、语速和服务参数均在修改时自动保存到本机。测试连接和 GitHub 备份仍由你手动发起。

1. 将压缩包完整解压到一个保留的目录。
2. 在 Chrome 地址栏打开 `chrome://extensions`，在 Edge 打开 `edge://extensions`。开启开发者模式，点击「加载已解压的扩展程序」，选择包含 manifest.json 的 **duidu** 文件夹。
3. 将韩梅梅图标固定到工具栏，打开普通网页，点击图标和「翻译网页」。默认使用微软翻译成简体中文，译文带蓝色虚线下划线，鼠标在译文停留约 0.3 秒时高亮对应的原文和译文。原文滚出视口时，空间允许会浮出原文预览。旧版保存的 Google 选择首次升级时切换至微软，其他服务选择保留。再次点击「显示原文」清除译文。
4. 选中英文单词后等待片刻即可看到卡片。英文单词同时显示美式和英式音标，两行喇叭分别使用 Edge TTS 的美式 Jenny 和英式 Sonia。词库未收录时显示“暂无音标”。原文、译文下方各有朗读和复制按钮，点击书签收藏，点空白处或按 Esc 关闭。书本图标打开生词本。关闭「划词自动弹出」会立即保存。此后选中文字只显示韩梅梅图标，点击图标或使用右键菜单才翻译。
5. 「朗读全文」旁可选择原文、译文或双语交替。朗读译文会先翻译网页。再次打开弹窗可暂停、继续或停止。语速和音色在设置中调整。

## 网页悬浮按钮

把鼠标移到网页右侧露出的头像上，停留约 0.2 秒即可展开。点击「翻译网页」开始双语对照。头像右下角出现蓝点后，点击「恢复原文」即可收起译文。按钮会根据网页背景切换明暗样式。

| 状态 | 浅色网页 | 深色网页 |
| :--- | :---: | :---: |
| 闲置贴边 | <img src="docs/images/floating/light-rest.png" width="208" alt="浅色网页 · 闲置贴边"> | <img src="docs/images/floating/dark-rest.png" width="208" alt="深色网页 · 闲置贴边"> |
| 悬停展开 | <img src="docs/images/floating/light-detail.png" width="208" alt="浅色网页 · 悬停展开"> | <img src="docs/images/floating/dark-detail.png" width="208" alt="深色网页 · 悬停展开"> |
| 恢复原文 | <img src="docs/images/floating/light-restore.png" width="208" alt="浅色网页 · 恢复原文"> | <img src="docs/images/floating/dark-restore.png" width="208" alt="深色网页 · 恢复原文"> |

[查看整页截图与隐藏菜单](docs/floating-button.md)

持续悬停约一秒后点击右上角的 ×，或直接右键点击头像，可选择「单次隐藏」「在此网站禁用」或「全局禁用」。隐藏按钮后仍可使用快捷键、右键菜单和工具栏。

## 网页快捷操作

- 默认按 Alt+Q（Mac 为 Option+Q）翻译网页，再按一次恢复原文。在「设置 → 阅读」可查看和修改浏览器实际分配的快捷键。若显示未分配，请点击修改并选择未被占用的组合键。
- GitHub 的 .ipynb 文件请在 Preview 视图使用。韩梅梅翻译 Notebook 的 Markdown 正文，保留代码单元、输出和图片。
- 在网页空白处右键选择「韩梅梅 · 翻译网页 / 恢复原文」。选中文字时，右键仍提供划词翻译。

## 设置同步
在「设置 → GitHub 设置备份」连接 GitHub。与生词本共用本机助手和 GitHub CLI。连接并不会上传数据。
- 点击「备份设置」，确认后写入自己私有仓库 duidu-vocabulary 的 settings.json。每次主动备份更新一次，仓库保留提交历史。若多台设备同时修改，请先确认哪台是最新版本。
- 「恢复设置」会显示目标服务和禁用站点数量，确认后覆盖本机相应设置并重新载入。设置与生词本可分别恢复。
- 包含翻译服务、目标语言、模型名、Azure 区域、语音与语速、划词和悬浮开关以及禁用悬浮按钮的域名。域名可能涉及个人隐私，请保持仓库私有。不会上传密钥、接口地址、账号登录信息、页面内容或模型文件。换机后需要自行核对本机服务地址及凭据。

## 生词本导出与 GitHub 备份

英文单词可分别点击美式、英式音标旁的喇叭。扩展升级、打开生词本和合并 GitHub 旧备份时会自动用本地词库补齐缺失音标，保留原释义和已有音标。未收录的读音显示“暂无音标”。短语保留普通朗读。补齐不会自动上传 GitHub。

- 「导出 CSV」和「导出 JSON」包含全部词条的原文、音标、释义。搜索不会限制导出范围。CSV 采用带 BOM 的 UTF-8 编码，公式开头的文本带保护前缀，JSON 保留原值。
- 「GitHub 备份 → 连接 GitHub」通过本机助手调用 [GitHub CLI](https://cli.github.com/)，优先复用当前 github.com 登录。未登录时按设备码提示在 GitHub 官方页面授权。扩展不要求填写令牌。GitHub CLI 授权范围可能覆盖其他私有仓库，韩梅梅助手仅操作登录账号下的 duidu-vocabulary。若 CLI 不在浏览器可用的 PATH 中，请检查其安装位置。
- 连接不会上传。确认「立即备份」后首次创建专用私有仓库 duidu-vocabulary，后续更新 words.json。请勿将此仓库公开。只保存单词、音标和释义，不保存网页地址、账号凭据或扩展设置。内容未额外加密，旧词条可能留在提交历史。文件上限 800 KB，空词本不覆盖备份。
- 「合并恢复」确认后只增加本地没有的词条，忽略大小写，重复时保留本地版本。多设备使用建议先恢复再备份。
- 若此前复制了旧版本机助手，请同步更新 chatgpt-helper 整个目录，按下方步骤安装。仅导出本地文件不需要助手。

## 服务与隐私

- Google 免密，需要能访问 Google 翻译。Google 和微软的免密网络接口均可能受网络、地区、限流和服务调整影响。服务出错后不会将内容自动转发给其他厂商。
- 在弹窗中选择「Chrome 本地翻译」即可尝试本机翻译。首次使用建议在桌面 Chrome 的扩展设置中选择此服务，点击「准备语言包」。准备时可点击「取消」中止操作。「清除」移除状态提示并释放设置页本地会话，不删除浏览器管理的语言包。语言包下载需要联网，首次访问网站可能需要点击网页悬浮按钮授予用户激活。仅限支持内置翻译的安全上下文。语言包不可用时会提示错误，不会转发到在线服务。语音服务独立设置。
- 微软模式在支持的 Edge 中先尝试内置 Translator，首次使用可能需要下载语言包。不可用时尝试微软在线翻译。已切换至新的免密 translatetext 接口，Chrome 测试通过。也可设置自己的 Azure Translator 密钥及区域。
- MyMemory 为可选的免密服务，匿名用户每天 5,000 字符，适合短文和划词。见 [官方额度说明](https://mymemory.translated.net/doc/usagelimits.php)。
- GitHub 优先翻译 README、评论等正文区域，保留文件名、分支和工具栏原样。
- 「腾讯混元 API」使用腾讯云 [TokenHub OpenAI 兼容接口](https://cloud.tencent.com/document/product/1823/135872)。请填写已开通的模型名称及 API Key，可能计费。它和腾讯浏览器插件的服务独立。
- 「腾讯 Hy-MT2 本地」需要自行运行 [腾讯开源 Hy-MT2](https://github.com/Tencent-Hunyuan/Hy-MT2) 的 OpenAI 兼容推理服务。只接受本机地址，默认 http://127.0.0.1:8080/v1，模型名须与本机服务一致。无需云端密钥，安装包不含模型或推理程序。
- 在设置中选择 OpenAI 兼容或 Claude 兼容，填入含版本号的基础地址、API Key 和模型名。支持 Chat Completions 和 Messages。测试连接只发送 Hello。远程地址必须为 HTTPS，本机支持 localhost 或 127.0.0.1 的 HTTP 地址。请只向可信服务提交密钥。
- 如需 ChatGPT 账户授权，按下方说明安装本机助手。普通翻译和 API Key 模式不需要安装助手。GitHub 备份也复用此助手，但无需登录 ChatGPT。
- 扩展有权访问普通 HTTP/HTTPS 网页，用于监听划词、插入译文和访问用户选择的服务。自动划词默认开启。选择在线翻译时，选中文字会发送给当前翻译服务。在线整页翻译会向该服务发送识别出的网页文本，包括动态新增段落，模型可能按量计费。避免在敏感页面使用。切换服务后请重新翻译。
- 音标查询在本机完成。划词卡片和生词本的美式、英式单词发音均通过本机助手访问微软 Edge TTS，无需安装系统音色。只有点击发音时才会请求该单词的音频，和翻译服务相互独立。扩展后台在内存中缓存最多 64 条发音，不写入生词本或 GitHub。网络失败时提示重试。全文、短语和译文的普通朗读仍使用浏览器 Web Speech，可能使用系统音色或在线语音。
- 生词、设置和自填 API Key 存在浏览器扩展本地存储中，无云同步，API Key 不额外加密。请保护浏览器用户目录。删除扩展会删除其本地生词与设置。
- 当前范围为普通网页主文档。浏览器内部页、扩展商店、内置 PDF、部分复杂嵌套页面不支持。中英文混排和动态布局可能影响段落识别。单次划词最多 6000 字符，词库未收录的词不显示音标。

## Edge TTS 单词发音

新设备先按下节的本机助手安装说明注册助手，另需 Python 3（建议 3.11 或更新版本，含 venv 和 pip）。在 chatgpt-helper 目录运行 `node edge.mjs`，它会创建独立的 .edge-tts 环境并安装 [edge-tts](https://github.com/rany2/edge-tts) 7.4.2。无需 ChatGPT 登录或微软 API 密钥。该第三方客户端依赖微软在线服务，服务变化或限流可能影响播放。若从旧版本升级，请同时更新助手文件。切勿将其他设备的 Python 虚拟环境复制过来。

## 腾讯 Hy 离线
在已有本机助手的设备上，进入 chatgpt-helper/hy 运行 `node setup.mjs` 安装当前平台的 CPU 推理组件。新设备先按下节安装助手。GitHub 和腾讯 Hy 离线均无需 ChatGPT 账号。
打开韩梅梅设置，选择「腾讯 Hy 离线」，点击「准备并测试模型」。首次会下载约 1.13 GB 的 [腾讯 Hy-MT2 1.8B Q4_K_M](https://huggingface.co/tencent/Hy-MT2-1.8B-GGUF)，保存在助手的 hy 目录。下载可取消并续传，校验通过后即可使用。使用前请查看模型页面的许可。安装包不含权重。
翻译由 node-llama-cpp 在本机执行，无需另开服务器，不发送文本到云端。闲置 90 秒后释放模型内存。该模式独立于腾讯官方插件的匿名在线服务，不共享登录态，译文和速度可能不同。若已另行运行本地服务，仍可使用「腾讯 Hy-MT2 本地」填写本机端口。

## 本机助手安装与 ChatGPT 授权

本机助手使用 OpenAI 的 Sign in with ChatGPT DevKit，仅适用于其许可允许的个人非商业用途。需 Node.js 22 或更高版本和 npm。使用 ChatGPT 授权时还需可用的操作系统凭据库和符合条件的 ChatGPT 账号。助手不需要自建网站或远程中转。此版本在 Linux Chrome 验证了跳转至官方授权页和取消登录，未用真实账号完成授权。Windows 和 macOS 未实机验证。

新设备或更新旧版本助手时，在解压后的 chatgpt-helper 文件夹打开终端，依次运行

```sh
npm ci --ignore-scripts
node install.mjs
```

脚本将助手注册到当前用户的浏览器 Native Messaging 配置。安装后不要移动目录。重启浏览器，在韩梅梅设置选择「ChatGPT 授权」，点击「使用 ChatGPT 登录」，在官方页面完成授权。只有获得模型调用许可才可以翻译。模型留空会使用账号返回的第一个可用模型。点击「测试连接」可验证配置。助手通过系统钥匙串保存加密密钥，SDK 在用户目录的 .config/duidu-reader 保存授权资料，令牌不传给网页。

卸载前先在设置退出授权，再到助手目录执行 `node install.mjs --remove`。解除注册不会清除 SDK 的本地注册记录。更换 Node.js 路径后需重新运行安装脚本。

## 源码与致谢

duidu 文件夹为可直接加载的 Manifest V3 源码，无打包步骤。worker.js 处理服务和存储，page.js 处理页面、划词和朗读，shared.js 提供语音与语言工具，popup、settings 和 ui 文件负责界面。

- 本地美式英语音标库来自 [ipa-dict](https://github.com/open-dict-data/ipa-dict) 的 en_US 数据，经 gzip 压缩。原作者 dohliam，基于 Lingliang Zhang 的 [cmudict-ipa](https://github.com/lingz/cmudict-ipa)。见 duidu 下两份 MIT 许可。
- 可选助手的 devkit.mjs 由 [OpenAI 官方 DevKit](https://github.com/openai/sign-in-with-chatgpt-devkit/tree/0a36fefeb913055c8c7a1a29b63d82b96b2e841a) 的 packages/local/src/index.ts 经 esbuild 打包，保留外部依赖。许可及第三方声明在 chatgpt-helper 目录。该组件有非商业使用限制。

- 英式音标采用 ipa-dict 的 en_UK 数据，源自 @leoboiko 的 ipacards。详见 UK-IPA-NOTICE.txt 和 UK-IPA-GPL-3.txt。

## 发布与隐私

[隐私说明](https://60ke.github.io/apps/privacy.html) · [商店文案](store/listing.md) · [审核说明](store/review.md)

扩展统计默认关闭。启用后仅上报固定的产品、界面和操作名，独立保存开关，不随 GitHub 备份恢复。

执行 python3 scripts/package.py 检查代码、图标和词库，输出不带开发 key 的 chrome 包和保留原 ID 的 unpacked 包。直接加载选 unpacked，商店版用户请下载[当前主分支源码](https://github.com/60ke/hanmeimei-extension/archive/refs/heads/main.zip)安装本机助手，0.1.17 标签内的助手仅支持开发版。请勿将 chrome 包用于覆盖本地开发版。

### GitHub 自动发布

1. 发布新版时，更新 `duidu/manifest.json` 中的 `version`，并同步 README 顶部的版本号。
2. 推送到 `main` 后，Actions 运行版本测试和打包检查。若版本号高于所有已发布的正式版本，工作流会在通过检查的提交上创建对应的版本标签，并将两个 ZIP 上传至 [GitHub Releases](https://github.com/60ke/hanmeimei-extension/releases/latest)。
3. 同版本或更低版本的主分支提交只检查和打包，不重复发布。普通分支、PR 和手动运行检查工作流也不会发布。

仍可手动推送与 manifest 版本一致的 `v` 标签。已有标签不会被移动。若打标签后发布中断，可重跑原工作流，或在 Actions 中选择「Publish an existing version tag to GitHub」补发该标签。

### Chrome 商店审核

首次商店条目由开发者后台建立。拿到正式 ID 后按审核说明更新助手与统计来源白名单。为 GitHub Actions 设置仓库变量 CWS_ITEM、CWS_PUBLISHER 和 chrome-web-store 环境的 CWS_CLIENT_ID、CWS_CLIENT_SECRET、CWS_REFRESH_TOKEN 密钥。完成首次商店资料和审核后将仓库变量 CWS_ENABLED 设为 true，后续由检查工作流新发布的版本将自动上传并提交审核，审核通过后自动发布。请勿把 OAuth 密钥写入代码或日志。
