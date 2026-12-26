(() => {
  const getWords = async () =>
    ((await chrome.storage.local.get("words")).words || []).map(
      ({ text, ipa, translation }) => ({
        text,
        ipa: ipa || "",
        translation: translation || "",
      }),
    );
  const csvCell = (v) =>
    '"' +
    String(v)
      .replace(/^(?=\s*[=+@\-]|[\t\r\n])/, "'")
      .replaceAll('"', '""') +
    '"';
  async function download(ext) {
    const words = await getWords();
    if (!words.length) {
      $("bookMsg").textContent = hmmText("noWordsToExport");
      return;
    }
    const csv = ext === "csv";
    const content = csv
      ? "\uFEFF" +
        hmmText("wordPhoneticsDefinition") +
        "\r\n" +
        words
          .map((w) => [w.text, w.ipa, w.translation].map(csvCell).join(","))
          .join("\r\n")
      : JSON.stringify({ format: "duidu-words-v1", words }, null, 2);
    const url = URL.createObjectURL(
      new Blob([content], {
        type: csv ? "text/csv;charset=utf-8" : "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      hmmText("hanmeimeiVocabulary") +
      new Date().toISOString().slice(0, 10) +
      "." +
      ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $("bookMsg").textContent =
      hmmText("exported") + " " + words.length + " " + hmmText("words");
  }
  for (const ext of ["csv", "json"]) $(ext).onclick = () => download(ext);
  let owner = "",
    working = false;
  function enabled() {
    $("pushWords").disabled = $("pullWords").disabled = !owner || working;
    $("pushConfig").disabled = $("pullConfig").disabled = !owner || working;
    $("ghConnect").disabled = working;
    $("ghUser").textContent = owner ? "@" + owner : "GitHub";
    $("ghConnect").textContent = owner
      ? hmmText("reconnect")
      : hmmText("connectGithub");
  }
  $("git").onclick = () => {
    $("backup").hidden = !$("backup").hidden;
    $("git").setAttribute("aria-expanded", String(!$("backup").hidden));
  };
  function helper(payload) {
    return new Promise((resolve, reject) => {
      const port = chrome.runtime.connectNative("local.duidu.chat");
      port.onMessage.addListener((r) => {
        if (r.device) {
          $("ghMsg").textContent =
            hmmText("enterTheCodeOnGithub") +
            " " +
            r.device +
            " " +
            hmmText("andReturnHereWhenFinished");
          chrome.tabs.create({ url: "https://github.com/login/device" });
          return;
        }
        if (r.error) reject(Error(r.error));
        else resolve(r.value);
        port.disconnect();
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        reject(Error(hmmText("installOrUpdateTheHanmeimeiHelper")));
      });
      port.postMessage(payload);
    });
  }
  function portable(c) {
    const bad = () => {
      throw Error(hmmText("invalidSettingsCheckTheBackupVersion"));
    };
    if (
      !c ||
      !Object.hasOwn(providers, c.service) ||
      typeof c.service !== "string" ||
      !["en", "zh-CN"].includes(c.target) ||
      !["system", "edge"].includes(c.voice) ||
      !["source", "translated", "both"].includes(c.read) ||
      typeof c.auto !== "boolean" ||
      typeof c.floating !== "boolean" ||
      !["number", "string"].includes(typeof c.rate) ||
      !(+c.rate >= 0.5 && +c.rate <= 2)
    )
      bad();
    const str = (v) => (typeof v === "string" && v.length <= 512 ? v : bad());
    const { service, target, auto, floating, read, voice } = c;
    const profiles = {};
    for (const name of [
      "chatgpt",
      "hymt",
      "openai",
      "claude",
      "tencent",
      "microsoft",
    ]) {
      const field = name === "microsoft" ? "region" : "model";
      profiles[name] = { [field]: str(c.profiles?.[name]?.[field]) };
    }
    if (
      !Array.isArray(c.hiddenHosts) ||
      !c.hiddenHosts.every(
        (h) =>
          typeof h === "string" &&
          h.length <= 255 &&
          /^[a-z0-9.:[\]_-]+$/i.test(h),
      )
    )
      bad();
    return {
      service,
      target,
      auto,
      floating,
      read,
      voice,
      rate: +c.rate,
      enVoice: str(c.enVoice),
      zhVoice: str(c.zhVoice),
      profiles,
      hiddenHosts: c.hiddenHosts,
    };
  }
  async function perform(action) {
    if (working) return;
    working = true;
    enabled();
    try {
      $("ghMsg").textContent = hmmText("connectingToGithub");
      if (action === "ghConnect") {
        owner = "";
        owner = (await helper({ action })).owner;
        $("ghMsg").textContent = hmmText("connectedNothingHasBeenUploaded");
        return;
      }
      if (!owner) throw Error(hmmText("connectGithubFirst"));
      if (action === "ghPushConfig") {
        const settings = portable({
          ...(await ask("prefs")),
          hiddenHosts: await ask("siteList"),
        });
        if (
          !confirm(
            hmmText("backUpSavedPreferencesAnd") +
              " " +
              settings.hiddenHosts.length +
              " " +
              hmmText("disabledSitesTo") +
              " " +
              owner +
              hmmText("duiduVocabularyPrivateInSettingsJson"),
          )
        )
          return ($("ghMsg").textContent = hmmText("canceled"));
        const r = await helper({ action, owner, settings });
        if (!r.saved) throw Error(hmmText("updateTheNativeHelper"));
        $("ghMsg").textContent = hmmText("settingsBackedUpToGithub");
      } else if (action === "ghPullConfig") {
        const { profiles, hiddenHosts, ...rest } = portable(
          (await helper({ action, owner })).settings,
        );
        if (
          !confirm(
            hmmText("restoreFrom") +
              owner +
              " " +
              hmmText("switchTo") +
              " " +
              providers[rest.service] +
              " " +
              hmmText("andReplaceTheDisabledListWith") +
              " " +
              hiddenHosts.length +
              " " +
              hmmText("sitesLocalKeysAndEndpointsWill"),
          )
        )
          return ($("ghMsg").textContent = hmmText("canceled"));
        const current = await ask("prefs");
        for (const k of Object.keys(profiles))
          Object.assign(current.profiles[k], profiles[k]);
        await ask("save", { cfg: { ...current, ...rest }, hiddenHosts });
        sessionStorage.duiduRestored = "1";
        location.hash = "settings";
        location.reload();
      } else if (action === "ghPush") {
        const words = await getWords();
        if (!words.length)
          throw Error(hmmText("yourVocabularyIsEmptyTheBackup"));
        if (
          !confirm(
            hmmText("backUp") +
              " " +
              words.length +
              " " +
              hmmText("wordsTo") +
              " " +
              owner +
              hmmText("duiduVocabularyPrivateThisCreatesThe"),
          )
        ) {
          $("ghMsg").textContent = hmmText("canceled");
          return;
        }
        $("ghMsg").textContent = hmmText("backingUp");
        const { count } = await helper({ action, owner, words });
        $("ghMsg").textContent =
          hmmText("backedUp") + " " + count + " " + hmmText("words");
      } else {
        const { words } = await helper({ action, owner });
        if (
          !confirm(
            hmmText("merge") +
              " " +
              words.length +
              " " +
              hmmText("remoteWordsExistingLocalEntriesTake"),
          )
        ) {
          $("ghMsg").textContent = hmmText("canceled");
          return;
        }
        const count = await ask("mergeWords", { words });
        $("ghMsg").textContent =
          hmmText("restored") +
          " " +
          count +
          " " +
          hmmText("newWordsExistingEntriesAreUnchanged");
      }
    } catch (e) {
      $("ghMsg").textContent = e.message;
    } finally {
      working = false;
      enabled();
    }
  }
  $("pushConfig").onclick = () => perform("ghPushConfig");
  $("pullConfig").onclick = () => perform("ghPullConfig");
  if (sessionStorage.duiduRestored) {
    delete sessionStorage.duiduRestored;
    $("configBackup").open = true;
    $("ghMsg").textContent = hmmText("settingsRestoredCheckYourLocalEndpoints");
    $("configBackup").scrollIntoView();
  }
  $("ghConnect").onclick = () => perform("ghConnect");
  $("pushWords").onclick = () => perform("ghPush");
  $("pullWords").onclick = () => perform("ghPull");
})();
