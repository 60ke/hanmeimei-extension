$("settings").onclick = () => chrome.runtime.openOptionsPage();
$("book").onclick = () => chrome.tabs.create({ url: "settings.html#book" });
(async () => {
  cfg = await ask("prefs");
  const openAccount = () =>
    chrome.tabs.create({ url: chrome.runtime.getURL("settings.html#account") });
  $("accountLink").onclick = openAccount;
  $("accountLink").hidden = cfg.service !== "chatgpt";
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let state,
    connecting,
    working = false;
  const send = (cmd) =>
    chrome.tabs.sendMessage(
      tab.id,
      { cmd, mode: $("readMode").value },
      { frameId: 0 },
    );
  const restricted =
    tab?.url &&
    (!/^https?:/.test(tab.url) ||
      /^https:\/\/(chromewebstore.google.com|microsoftedge.microsoft.com\/addons)\//.test(
        tab.url,
      ));
  async function connect() {
    if (restricted) throw Error("浏览器限制了此页面，请在普通网页中使用。");
    try {
      const r = await send("status");
      if (r) return r;
    } catch {}
    // Reattach to a tab that predates installation or an extension reload.
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["shared.js", "page.js"],
      });
      return await send("status");
    } catch (e) {
      console.warn("韩梅梅连接失败", e);
      throw Error(
        /permission|cannot access/i.test(e.message)
          ? "请允许韩梅梅访问此网站，然后重试。"
          : "未能连接网页，请点击重试或刷新网页。",
      );
    }
  }
  async function update(cmd) {
    if (working && cmd === "status") return;
    if (cmd !== "status" && working) return;
    if (cmd !== "status") working = true;
    try {
      connecting ??= connect().finally(() => {
        connecting = null;
      });
      const ready = await connecting;
      if (cmd === "status" && working) return;
      const result = cmd === "status" ? ready : await send(cmd);
      if (!result || result.error)
        throw Error(result?.error || "网页未响应，请重试。");
      state = result;
      $("translate").disabled = $("read").disabled = false;
    } catch (e) {
      state = null;
      $("translate").disabled = $("read").disabled = !!restricted;
      $("controls").hidden = true;
      $("translate").textContent = restricted ? "翻译网页" : "重新连接并翻译";
      statusMsg(e.message, true);
      return;
    } finally {
      if (cmd !== "status") working = false;
    }
    $("translate").textContent = state.active ? "显示原文" : "翻译网页";
    $("controls").hidden = !(state.playing || state.waiting);
    $("pause").disabled = state.waiting;
    $("pause").textContent = state.paused ? "继续" : "暂停";
    statusMsg(
      state.failed ||
        state.localProgress ||
        (state.waiting
          ? "正在准备译文…"
          : state.busy
            ? "正在翻译…"
            : state.active && !state.count
              ? "没有需要翻译的段落"
              : ""),
      !!state.failed,
    );
  }
  for (let [id, key] of [
    ["target", "target"],
    ["service", "service"],
    ["readMode", "read"],
  ]) {
    $(id).value = cfg[key];
    $(id).onchange = async () => {
      cfg[key] = $(id).value;
      await ask("setPreference", { key, value: cfg[key] });
      $("accountLink").hidden = cfg.service !== "chatgpt";
      if (key !== "read" && state?.active) await update("status");
      if (
        key === "service" &&
        ((["openai", "claude", "tencent"].includes(cfg.service) &&
          !cfg.profiles[cfg.service].key) ||
          ["chatgpt", "hymt"].includes(cfg.service))
      )
        cfg.service === "chatgpt"
          ? openAccount()
          : chrome.runtime.openOptionsPage();
    };
  }
  for (const id of ["translate", "read", "pause", "stop"])
    $(id).onclick = () => update(id === "translate" ? "toggle" : id);
  initPickers();
  await update("status");
  setInterval(() => {
    if (state && !connecting) update("status");
  }, 900);
})();
