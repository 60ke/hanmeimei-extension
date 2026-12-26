// Send each edit before the page can close. The worker orders and merges writes.
function persist(key, value, profile) {
  ask("setPreference", { key, value, profile }).catch(() => {
    statusMsg(hmmText("couldNotSaveTryChangingThis"), true);
  });
}
async function shortcut() {
  const command = (await chrome.commands.getAll()).find(
    (c) => c.name === "toggle-page",
  );
  $("shortcut").textContent =
    (command?.shortcut || hmmText("unassigned")) + " " + hmmText("edit");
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
    select.replaceChildren(new Option(hmmText("automatic"), ""));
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
  $("model").placeholder =
    k === "chatgpt"
      ? hmmText("leaveBlankForAutomaticSelection")
      : hmmText("enterTheModelName");
  $("tip").textContent = {
    hyoffline: hmmText("noLoginOrKeyNeededThe"),
    hymt: hmmText("runAnOpenaiCompatibleHyMt2"),
    tencent: hmmText("enterATencentCloudTokenhubApi"),
    google: hmmText("noKeyNeededNetworkConditionsAnd"),
    chrome: hmmText("translateLocallyInDesktopChromeDownload"),
    memory: hmmText("noKeyNeededUpTo5"),
    microsoft: hmmText("noKeyRequiredByDefaultTries"),
    chatgpt: hmmText("signInOnTheOfficialAuthorization"),
    openai: hmmText("enterABaseUrlEndingIn"),
    claude: hmmText("enterABaseUrlEndingInLabel"),
  }[k];
  $("test").textContent =
    k === "chrome"
      ? hmmText("prepareLanguagePacks")
      : k === "hyoffline"
        ? hmmText("setUpAndTestModel")
        : hmmText("testConnection");
  if (k === "chatgpt") account("status");
}
let authEpoch = 0;
async function account(action) {
  const id = ++authEpoch;
  $("cancelAuth").hidden = action !== "login";
  $("helperGuide").hidden = true;
  $("account").className = "";
  $("login").textContent =
    action === "login"
      ? hmmText("connectingToChatgpt")
      : hmmText("signInWithChatgptLabel");
  $("login").disabled = true;
  $("account").textContent =
    action === "login"
      ? hmmText("completeSignInInYourBrowser")
      : hmmText("checkingAuthorization");
  try {
    const a = await ask("native", { action });
    if (id !== authEpoch) return;
    $("account").textContent = a.sharing
      ? hmmText("signedInWithModelAccess")
      : a.status === "connected"
        ? hmmText("signedInAuthorizeModelAccess")
        : hmmText("signedOut");
    $("login").hidden = a.sharing;
    $("logout").hidden = a.status !== "connected";
  } catch (e) {
    if (id !== authEpoch) return;
    $("account").textContent = e.message;
    $("account").className = "auth-error";
    $("helperGuide").hidden = !/助手|helper/i.test(e.message);
    $("login").hidden = false;
  } finally {
    if (id === authEpoch) {
      $("login").disabled = false;
      $("login").textContent = hmmText("signInWithChatgptLabel");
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
        [hmmText("us"), us, "en-US"],
        [hmmText("uk"), gb, "en-GB"],
      ]) {
        const group = document.createElement("span"),
          badge = document.createElement("small");
        badge.textContent = label;
        group.append(
          badge,
          document.createTextNode(value || hmmText("noIpaAvailable")),
        );
        button(group, "sound", label + hmmText("pronunciationLabel"), (e) =>
          play(accent, e.currentTarget),
        );
        accents.append(group);
      }
      row.append(accents);
    } else button(top, "sound", hmmText("speech"), () => play());
    button(top, "mark", hmmText("removeFromVocabulary"), () =>
      ask("saveWord", { word: w, add: false }),
    );
    const desc = document.createElement("div");
    desc.textContent = w.translation;
    row.append(desc);
    list.append(row);
  }
  $("empty").hidden = !!list.children.length;
  $("empty").textContent = items.length
    ? hmmText("noMatchingWords")
    : hmmText("useTheBookmarkOnASelection");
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
      $("bookMsg").textContent = hmmText(
        "couldNotUpdatePhoneticsReopenVocabulary",
      );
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
    restore.textContent = hmmText("restore");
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
  $("bookMsg").textContent =
    e.detail?.edge || hmmText("playbackFailedCheckYourSystemVoicesLabel");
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
          reject(Error(hmmText("canceled")));
        },
        { once: true },
      );
      port.onMessage.addListener((r) => {
        if (r.progress !== undefined) {
          statusMsg(hmmText("downloadingTencentHy") + " " + r.progress + "%");
          return;
        }
        if (r.error) reject(Error(r.error));
        else resolve(r.value);
        port.disconnect();
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        reject(Error(hmmText("installOrUpdateTheHanmeimeiNative")));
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
    statusMsg(announce ? hmmText("setupCanceled") : "");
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
    statusMsg(
      local ? hmmText("preparingChromeLanguagePacks") : hmmText("testing"),
    );
    let msg,
      problem = false;
    try {
      if (hy) {
        statusMsg(hmmText("checkingTencentHy"));
        await prepareHy(controller.signal);
        if (controller.signal.aborted) return;
        $("cancelTest").hidden = true;
        statusMsg(hmmText("modelReadyTestingTranslation"));
        msg =
          hmmText("tencentHyOfflineHello") +
          " " +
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
        msg = hmmText("localTranslationReadyHello") + " " + result;
      } else {
        const result =
          (await localMicrosoft("Hello", testCfg, false)) ||
          (await ask("test", { cfg: testCfg, text: "Hello" }));
        msg = hmmText("connected") + " " + result;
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
