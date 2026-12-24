# 首次上传与审核

在 Chrome Web Store Developer Dashboard 选择 New item，上传 hanmeimei-chrome-0.1.17.zip。不要上传资料包、源码或 unpacked 包。记录商店分配的 ID，在提交前将它加入助手 origins.mjs 及统计 Worker 的 STORE_ID，并重新发布助手。保留开发版标识。

## 单一用途

在用户正在阅读的网页中提供双语翻译、选词释义、发音和生词复习。

## 权限说明

- storage 保存本机偏好、翻译服务设置、生词、禁用网站和统计选择。
- activeTab 允许用户主动操作时访问当前标签页，定位待翻译内容。
- scripting 在安装或升级后为已打开的网页补载扩展包内的阅读脚本，修复失效的页面连接。
- contextMenus 提供翻译网页和翻译选中内容两个命令。
- nativeMessaging 仅用于可选本机助手，支持 Edge TTS 单词发音、GitHub 私有备份、ChatGPT 授权和离线模型。
- HTTP 和 HTTPS 网站访问用于任意站点的划词、双语排版、悬浮按钮、GitHub Notebook 子页面、翻译服务以及用户自行配置的本地或在线接口。联网统计只有用户启用后才发送固定事件名。
- 无远程执行代码。扩展脚本和音标数据均随包分发。外部服务响应作为数据使用，本机助手独立安装。

## 数据披露核对

按实际功能披露网站内容（待翻译文字、选中内容）、用户活动（可选功能计数）、身份验证信息（用户配置的 API 凭据和可选账号授权）。本机按域名保存悬浮按钮禁用列表，GitHub 备份可包含域名、收藏的文本和设置。根据后台关于网站历史、账号信息的具体定义核对勾选。用户自选在线服务接收翻译文本，语音服务接收朗读文本，不作广告、画像或出售。请由发布者核对商店声明后提交。

## Reviewer instructions

No account, API key or companion is needed for basic translation. Open an English article such as https://example.com/ and click the floating portrait or press Alt+Q to toggle bilingual text. Select “domain” to open a card. Save it with the bookmark, then open the vocabulary book from the extension popup. Under Settings disable automatic popups, select again, and click the small portrait. Optional analytics are off by default. Only explicit opt-in enables fixed action counters. No selected text is included in analytics. Optional US/UK word audio, GitHub backup, native offline inference and ChatGPT login require the separately installed helper documented in the repository. No reviewer credentials are required.
