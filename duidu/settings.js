// Send each edit before the page can close. The worker orders and merges writes.
function persist(key, value, profile) {
  ask("setPreference", { key, value, profile }).catch(() => {
    statusMsg("自动保存失败，请重新修改此项。", true);
  });
}
async function shortcut() {
  const command = (await chrome.commands.getAll()).find(
    (c) => c.name === "toggle-page",
  );
  $("shortcut").textContent = (command?.shortcut || "未分配") + "  ·  修改";
}
$("shortcut").onclick = () =>
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
window.addEventListener("focus", shortcut);
shortcut();
const sp = speaker(),
  fields = ["url", "key", "region", "model"];
function voices() {
  for (const l of ["en", "zh"]) {
    const select = $(l + "Voice"),
      choice = select.value || cfg[l + "Voice"];
    select.replaceChildren(new Option("自动选择", ""));
    for (const v of (globalThis.speechSynthesis?.getVoices() || []).filter(
      (v) => v.lang.startsWith(l),
    ))
      select.add(new Option(v.name, v.name));
    if (choice && [...select.options].some((o) => o.value === choice))
      select.value = choice;
  }
}
function profile() {
  const k = cfg.service;
  $("auth").hidden = k !== "chatgpt";
  for (const id of fields) {
    const input = $(id);
    input.parentNode.hidden = !{
      url: ["openai", "claude", "hymt"],
      key: ["openai", "claude", "microsoft", "tencent"],
      region: ["microsoft"],
      model: ["chatgpt", "openai", "claude", "tencent", "hymt"],
    }[id].includes(k);
    input.value = cfg.profiles[k]?.[id] || "";
  }
  $("model").placeholder = k === "chatgpt" ? "留空自动选择" : "填写模型名称";
  $("tip").textContent = {
    hyoffline:
      "免登录、免密钥。使用本机助手运行 Hy-MT2 1.8B，首次准备需从 Hugging Face 下载约 1.13 GB，之后可离线使用。",
    hymt: "需要本机运行 Hy-MT2 的 OpenAI 兼容服务。填写本机地址和实际模型名，不需要云端密钥。",
    tencent:
      "使用腾讯云 TokenHub 的 API Key 和已开通的模型名称。费用取决于腾讯云账户，非免密服务。",
    google: "免密使用，网络或服务限流可能影响翻译。",
    chrome:
      "在桌面版 Chrome 中本地翻译。首次使用请准备中英语言包，需要联网下载。网页文本不会转发给在线翻译服务。",
    memory:
      "免密使用，每天 5,000 字符。适合单词和短文，文字将发送至 MyMemory。",
    microsoft:
      "默认免密使用。优先尝试 Edge 内置翻译，再尝试微软在线服务。也可填写 Azure Translator 密钥。",
    chatgpt: "登录使用官方授权页，调用模型会消耗账号额度。",
    openai: "填写以 /v1 结尾的基础地址，或完整的 /chat/completions 地址。",
    claude: "填写以 /v1 结尾的基础地址，或完整的 /messages 地址。",
  }[k];
  $("test").textContent =
    k === "chrome"
      ? "准备语言包"
      : k === "hyoffline"
        ? "准备并测试模型"
        : "测试连接";
  if (k === "chatgpt") account("status");
}
let authEpoch = 0;
async function account(action) {
  const id = ++authEpoch;
  $("cancelAuth").hidden = action !== "login";
  $("helperGuide").hidden = true;
  $("account").className = "";
  $("login").textContent =
    action === "login" ? "正在连接 ChatGPT…" : "使用 ChatGPT 登录 ↗";
  $("login").disabled = true;
  $("account").textContent =
    action === "login" ? "请在浏览器中完成授权…" : "正在读取授权状态…";
  try {
    const a = await ask("native", { action });
    if (id !== authEpoch) return;
    $("account").textContent = a.sharing
      ? "已登录，模型调用已授权"
      : a.status === "connected"
        ? "已登录，请授权使用模型"
        : "未登录";
    $("login").hidden = a.sharing;
    $("logout").hidden = a.status !== "connected";
  } catch (e) {
    if (id !== authEpoch) return;
    $("account").textContent = e.message;
    $("account").className = "auth-error";
    $("helperGuide").hidden = !/助手/.test(e.message);
    $("login").hidden = false;
  } finally {
    if (id === authEpoch) {
      $("login").disabled = false;
      $("login").textContent = "使用 ChatGPT 登录 ↗";
      $("cancelAuth").hidden = true;
    }
  }
}
$("cancelAuth").onclick = async () => {
  await ask("native", { action: "cancel" });
  account("status");
};
$("login").onclick = () => account("login");
$("logout").onclick = () => account("logout");
async function words() {
  const items = (await chrome.storage.local.get("words")).words || [],
    list = $("list");
  $("count").textContent = items.length;
  list.replaceChildren();
  for (const w of items) {
    if (
      !(w.text + " " + w.translation)
        .toLowerCase()
        .includes($("search").value.toLowerCase())
    )
      continue;
    const row = document.createElement("div");
    row.className = "word";
    const top = document.createElement("div");
    row.append(top);
    const name = document.createElement("strong");
    name.textContent = w.text;
    top.append(name);
    function button(parent, shape, title, action) {
      const btn = document.createElement("button");
      btn.className = "icon";
      btn.title = title;
      btn.setAttribute("aria-label", title + " · " + w.text);
      btn.innerHTML = graphic(shape);
      btn.onclick = action;
      parent.append(btn);
    }
    function play(accent, btn) {
      $("bookMsg").textContent = "";
      sp.play([w.text], cfg, accent, btn);
    }
    if (/^[a-z'-]{1,60}$/i.test(w.text.trim())) {
      const { us, gb } = parseIpa(w.ipa);
      const accents = document.createElement("div");
      accents.className = "book-accents";
      for (const [label, value, accent] of [
        ["美", us, "en-US"],
        ["英", gb, "en-GB"],
      ]) {
        const group = document.createElement("span"),
          badge = document.createElement("small");
        badge.textContent = label;
        group.append(badge, document.createTextNode(value || "暂无音标"));
        button(group, "sound", label + "式发音", (e) =>
          play(accent, e.currentTarget),
        );
        accents.append(group);
      }
      row.append(accents);
    } else button(top, "sound", "朗读", () => play());
    button(top, "mark", "移出生词本", () =>
      ask("saveWord", { word: w, add: false }),
    );
    const desc = document.createElement("div");
    desc.textContent = w.translation;
    row.append(desc);
    list.append(row);
  }
  $("empty").hidden = !!list.children.length;
  $("empty").textContent = items.length
    ? "没有匹配的词条"
    : "点击划词卡片上的书签，收藏第一个单词。";
}
function route() {
  const book = location.hash === "#book";
  $("words").hidden = !book;
  $("prefs").hidden = book;
  $("book").classList.toggle("on", book);
  $("settings").classList.toggle("on", !book);
  $(book ? "bookSlot" : "configSlot").append($("backup"));
  $("backup").hidden =
    book && $("git").getAttribute("aria-expanded") !== "true";
  $("configHint").hidden = $("configActions").hidden = book;
  $("pushWords").parentElement.hidden = $("backup").querySelector(
    "small",
  ).hidden = !book;
  if (book) {
    words();
    ask("upgradeBook").catch(() => {
      $("bookMsg").textContent = "音标补齐失败，请重新打开生词本重试。";
    });
  }
}
$("book").onclick = () => (location.hash = "book");
$("settings").onclick = () => (location.hash = "settings");
$("search").oninput = words;
onhashchange = route;
async function sites() {
  const hosts = await ask("siteList");
  $("siteBox").hidden = !hosts.length;
  $("siteCount").textContent = hosts.length;
  $("siteList").replaceChildren();
  for (const host of hosts) {
    const row = document.createElement("div"),
      text = document.createElement("span"),
      restore = document.createElement("button");
    row.className = "row";
    text.textContent = host;
    restore.textContent = "恢复";
    restore.onclick = () => ask("restoreSite", { host });
    row.append(text, restore);
    $("siteList").append(row);
  }
}
chrome.storage.onChanged.addListener((c) => {
  if (c.hiddenHosts) sites();
  if (cfg && c.prefs && c.prefs.newValue?.auto !== c.prefs.oldValue?.auto) {
    cfg.auto = c.prefs.newValue?.auto ?? true;
    $("auto").checked = cfg.auto;
  }
  if (
    c.prefs &&
    cfg &&
    c.prefs.newValue.floating !== c.prefs.oldValue?.floating
  ) {
    cfg.floating = c.prefs.newValue.floating;
    $("floating").checked = cfg.floating;
  }
  if (c.words) words();
});
window.addEventListener("duidu-speech-error", (e) => {
  $("bookMsg").textContent = e.detail?.edge || "朗读失败，请检查系统语音。";
});
(async () => {
  cfg = await ask("prefs");
  if (location.hash === "#account") cfg.service = "chatgpt";
  sites();
  voices();
  if (globalThis.speechSynthesis) speechSynthesis.onvoiceschanged = voices;
  for (const id of [
    "auto",
    "floating",
    "voice",
    "read",
    "rate",
    "service",
    "enVoice",
    "zhVoice",
  ]) {
    const input = $(id),
      prop = input.type === "checkbox" ? "checked" : "value";
    input[prop] = cfg[id];
    input.oninput = () => {
      cfg[id] = id === "rate" ? input.valueAsNumber : input[prop];
      statusMsg("");
      persist(id, cfg[id]);
      if (id === "service") {
        cancelPreparation(false);
        profile();
      }
      $("speed").textContent = Number(cfg.rate).toFixed(1) + "×";
    };
  }
  $("speed").textContent = Number(cfg.rate).toFixed(1) + "×";
  for (const id of fields)
    $(id).oninput = () => {
      const value = $(id).value.trim();
      cfg.profiles[cfg.service][id] = value;
      persist(id, value, cfg.service);
      statusMsg("");
    };
  profile();
  initPickers();
  route();
  if (location.hash === "#account")
    $("auth").scrollIntoView({ block: "center" });
  function prepareHy(signal) {
    return new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative("local.duidu.chat");
      signal.addEventListener(
        "abort",
        () => {
          port.disconnect();
          reject(Error("已取消"));
        },
        { once: true },
      );
      port.onMessage.addListener((r) => {
        if (r.progress !== undefined) {
          statusMsg("正在下载腾讯 Hy 模型 · " + r.progress + "%");
          return;
        }
        if (r.error) reject(Error(r.error));
        else resolve(r.value);
        port.disconnect();
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        reject(Error("请安装或更新韩梅梅本机助手。"));
      });
      port.postMessage({ action: "hyPrepare" });
    });
  }
  let preparation;
  function cancelPreparation(announce = true) {
    if (!preparation) return;
    preparation.abort();
    preparation = null;
    cancelLocal();
    $("test").disabled = false;
    $("cancelTest").hidden = true;
    statusMsg(announce ? "已取消准备" : "");
  }
  $("cancelTest").onclick = () => cancelPreparation();
  $("clearTest").onclick = () => {
    statusMsg("");
    cancelLocal();
  };
  $("test").onclick = async () => {
    const testCfg = { ...cfg, target: "zh-CN" },
      local = cfg.service === "chrome";
    const hy = cfg.service === "hyoffline";
    const controller = local || hy ? new AbortController() : null;
    preparation = controller;
    $("test").disabled = true;
    $("cancelTest").hidden = !controller;
    statusMsg(local ? "正在准备 Chrome 语言包…" : "正在测试…");
    let msg,
      problem = false;
    try {
      if (hy) {
        statusMsg("正在检查腾讯 Hy 模型…");
        await prepareHy(controller.signal);
        if (controller.signal.aborted) return;
        $("cancelTest").hidden = true;
        statusMsg("模型已就绪，正在测试翻译…");
        msg =
          "腾讯 Hy 离线 · Hello → " +
          (await ask("test", { cfg: testCfg, text: "Hello" }));
      } else if (local) {
        const result = await chromeLocal(
          "Hello",
          testCfg,
          false,
          (t) => {
            if (preparation === controller) statusMsg(t);
          },
          controller.signal,
        );
        msg = "本地翻译已就绪 · Hello → " + result;
      } else {
        const result =
          (await localMicrosoft("Hello", testCfg, false)) ||
          (await ask("test", { cfg: testCfg, text: "Hello" }));
        msg = "连接成功 · " + result;
      }
    } catch (e) {
      msg = e.message;
      problem = true;
    } finally {
      if (!controller?.signal.aborted) {
        preparation = null;
        $("test").disabled = false;
        $("cancelTest").hidden = true;
        statusMsg(cfg.service === testCfg.service ? msg : "", problem);
      }
    }
  };
})();
