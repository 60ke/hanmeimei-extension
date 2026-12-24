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
      $("bookMsg").textContent = "没有可导出的词条。";
      return;
    }
    const csv = ext === "csv";
    const content = csv
      ? "\uFEFF单词,音标,释义\r\n" +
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
      "韩梅梅生词本-" + new Date().toISOString().slice(0, 10) + "." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $("bookMsg").textContent = "已导出全部 " + words.length + " 条生词。";
  }
  for (const ext of ["csv", "json"]) $(ext).onclick = () => download(ext);
  let owner = "",
    working = false;
  function enabled() {
    $("pushWords").disabled = $("pullWords").disabled = !owner || working;
    $("pushConfig").disabled = $("pullConfig").disabled = !owner || working;
    $("ghConnect").disabled = working;
    $("ghUser").textContent = owner ? "@" + owner : "GitHub";
    $("ghConnect").textContent = owner ? "重新连接" : "连接 GitHub";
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
            "在 GitHub 输入授权码 " + r.device + "，完成后返回此页。";
          chrome.tabs.create({ url: "https://github.com/login/device" });
          return;
        }
        if (r.error) reject(Error(r.error));
        else resolve(r.value);
        port.disconnect();
      });
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        reject(Error("请安装或更新韩梅梅本机助手，并确认已安装 GitHub CLI。"));
      });
      port.postMessage(payload);
    });
  }
  function portable(c) {
    const bad = () => {
      throw Error("设置格式无效，请检查备份版本。");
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
      $("ghMsg").textContent = "正在连接 GitHub…";
      if (action === "ghConnect") {
        owner = "";
        owner = (await helper({ action })).owner;
        $("ghMsg").textContent = "已连接。尚未上传任何内容。";
        return;
      }
      if (!owner) throw Error("请先连接 GitHub。");
      if (action === "ghPushConfig") {
        const settings = portable({
          ...(await ask("prefs")),
          hiddenHosts: await ask("siteList"),
        });
        if (
          !confirm(
            "将已保存的设置和 " +
              settings.hiddenHosts.length +
              " 个禁用网站备份至 " +
              owner +
              "/duidu-vocabulary 私有仓库的 settings.json？首次会建仓，历史版本保留。接口地址、密钥和账号不会上传。",
          )
        )
          return ($("ghMsg").textContent = "已取消");
        const r = await helper({ action, owner, settings });
        if (!r.saved) throw Error("请更新本机助手。");
        $("ghMsg").textContent = "设置已备份到 GitHub。";
      } else if (action === "ghPullConfig") {
        const { profiles, hiddenHosts, ...rest } = portable(
          (await helper({ action, owner })).settings,
        );
        if (
          !confirm(
            "从 @" +
              owner +
              " 恢复设置？服务将切换至「" +
              providers[rest.service] +
              "」，禁用网站列表将替换为 " +
              hiddenHosts.length +
              " 项。本机密钥和接口地址不变。",
          )
        )
          return ($("ghMsg").textContent = "已取消");
        const current = await ask("prefs");
        for (const k of Object.keys(profiles))
          Object.assign(current.profiles[k], profiles[k]);
        await ask("save", { cfg: { ...current, ...rest }, hiddenHosts });
        sessionStorage.duiduRestored = "1";
        location.hash = "settings";
        location.reload();
      } else if (action === "ghPush") {
        const words = await getWords();
        if (!words.length) throw Error("生词本为空，不会覆盖备份。");
        if (
          !confirm(
            "备份全部 " +
              words.length +
              " 条生词到 " +
              owner +
              "/duidu-vocabulary 私有仓库？首次将创建仓库，之后更新 words.json，历史版本保留。",
          )
        ) {
          $("ghMsg").textContent = "已取消";
          return;
        }
        $("ghMsg").textContent = "正在备份…";
        const { count } = await helper({ action, owner, words });
        $("ghMsg").textContent = "已备份 " + count + " 条生词。";
      } else {
        const { words } = await helper({ action, owner });
        if (
          !confirm(
            "合并远端 " + words.length + " 条生词？同名单词保留本地版本。",
          )
        ) {
          $("ghMsg").textContent = "已取消";
          return;
        }
        const count = await ask("mergeWords", { words });
        $("ghMsg").textContent =
          "已恢复 " + count + " 条新词，已有词条未改动。";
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
    $("ghMsg").textContent = "设置已恢复，请核对本机接口和密钥。";
    $("configBackup").scrollIntoView();
  }
  $("ghConnect").onclick = () => perform("ghConnect");
  $("pushWords").onclick = () => perform("ghPush");
  $("pullWords").onclick = () => perform("ghPull");
})();
