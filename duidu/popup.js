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
    if (restricted) throw Error(hmmText("thisPageIsRestrictedOpenA"));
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
      console.warn(hmmText("couldNotConnectToHanmeimei"), e);
      throw Error(
        /permission|cannot access/i.test(e.message)
          ? hmmText("allowHanmeimeiAccessToThisSite")
          : hmmText("couldNotConnectRetryOrRefresh"),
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
        throw Error(result?.error || hmmText("pageNotRespondingTryAgain"));
      state = result;
      $("translate").disabled = $("read").disabled = false;
    } catch (e) {
      state = null;
      $("translate").disabled = $("read").disabled = !!restricted;
      $("controls").hidden = true;
      $("translate").textContent = restricted
        ? hmmText("translatePage")
        : hmmText("reconnectAndTranslate");
      statusMsg(e.message, true);
      return;
    } finally {
      if (cmd !== "status") working = false;
    }
    $("translate").textContent = state.active
      ? hmmText("showOriginalLabel")
      : hmmText("translatePage");
    $("controls").hidden = !(state.playing || state.waiting);
    $("pause").disabled = state.waiting;
    $("pause").textContent = state.paused
      ? hmmText("resume")
      : hmmText("pause");
    statusMsg(
      state.failed ||
        state.localProgress ||
        (state.waiting
          ? hmmText("preparingTranslation")
          : state.busy
            ? hmmText("translatingLabel")
            : state.active && !state.count
              ? hmmText("noTranslatableParagraphsFound")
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
