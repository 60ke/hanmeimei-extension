(() => {
  if (globalThis.duiduShared) return;
  const defaults = {
    service: "microsoft",
    target: "zh-CN",
    auto: true,
    floating: true,
    read: "translated",
    rate: 1,
    voice: "edge",
    enVoice: "",
    zhVoice: "",
    profiles: {
      hymt: { url: "http://127.0.0.1:8080/v1", model: "hy-mt2" },
      tencent: {
        url: "https://tokenhub.tencentmaas.com/v1",
        model: "",
        key: "",
      },
      openai: { url: "https://api.openai.com/v1", model: "gpt-4o-mini" },
      claude: { url: "https://api.anthropic.com/v1", model: "" },
      microsoft: { region: "" },
      chatgpt: { model: "" },
    },
  };
  const providers = {
    microsoft: "微软翻译",
    chrome: "Chrome 本地翻译",
    google: "Google",
    memory: "MyMemory",
    hyoffline: "腾讯 Hy 离线",
    tencent: "腾讯混元 API",
    hymt: "腾讯 Hy-MT2 本地",
    chatgpt: "ChatGPT 授权",
    openai: "OpenAI 兼容",
    claude: "Claude 兼容",
  };
  const lang = (t) => (/[\u3400-\u9fff]/.test(t) ? "zh-CN" : "en");
  async function ask(type, data = {}) {
    let r;
    try {
      r = await chrome.runtime.sendMessage({ type, ...data });
    } catch (error) {
      if (
        !chrome.runtime?.id ||
        /extension context invalidated/i.test(error.message)
      )
        throw Error("韩梅梅已更新，请刷新此页后重试。");
      throw error;
    }
    if (!r || r.error) throw Error(r?.error || "扩展已更新，请刷新网页");
    return r.value;
  }
  function speaker() {
    let gen = 0,
      playing = false,
      paused = false;
    const synth = globalThis.speechSynthesis;
    let context,
      source,
      online = false,
      loading;
    function finish() {
      loading?.removeAttribute("aria-busy");
      loading = null;
      source = null;
      playing = paused = online = false;
    }
    function stop() {
      gen++;
      if (online) {
        source?.stop();
        finish();
      } else if (playing && synth) {
        synth.cancel();
        synth.resume();
      }
      playing = paused = false;
    }
    async function play(parts, config, accent, button) {
      stop();
      let id = gen;
      playing = true;
      if (accent) {
        online = true;
        loading = button;
        loading?.setAttribute("aria-busy", "true");
        try {
          context ??= new AudioContext();
          const [encoded] = await Promise.all([
            ask("wordAudio", { text: parts[0].trim(), accent }),
            context.resume(),
          ]);
          if (id !== gen) return;
          const buffer = await context.decodeAudioData(
            Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer,
          );
          if (id !== gen) return;
          loading?.removeAttribute("aria-busy");
          source = context.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = Number(config.rate) || 1;
          source.connect(context.destination);
          source.onended = () => {
            if (id === gen) finish();
          };
          source.start();
        } catch (e) {
          if (id !== gen) return;
          finish();
          window.dispatchEvent(
            new CustomEvent("duidu-speech-error", {
              detail: { edge: e.message || "Edge TTS 播放失败，请重试。" },
            }),
          );
        }
        return;
      }
      if (!synth) {
        finish();
        window.dispatchEvent(new Event("duidu-speech-error"));
        return;
      }
      if (!synth.getVoices().length)
        await new Promise((r) => setTimeout(r, 240));
      const queue = parts
        .flatMap(
          (t) =>
            t.match(/[^。！？.!?\n]{1,180}[。！？.!?]?|[。！？.!?]/g) || [],
        )
        .filter((t) => t.trim());
      function next() {
        if (id !== gen) return;
        if (!queue.length) {
          playing = false;
          return;
        }
        const text = queue.shift(),
          u = new SpeechSynthesisUtterance(text),
          l = lang(text);
        const voices = synth
          .getVoices()
          .filter((v) => v.lang.toLowerCase().startsWith(l.slice(0, 2)));
        u.lang = l === "en" ? "en-US" : l;
        u.rate = Number(config.rate);
        u.voice =
          voices.find(
            (v) => v.name === config[l === "en" ? "enVoice" : "zhVoice"],
          ) ||
          (config.voice === "edge" &&
            voices.find((v) => /Microsoft.*(Online|Natural)/i.test(v.name))) ||
          voices.find((v) => v.lang === u.lang) ||
          voices[0] ||
          null;
        u.onend = next;
        u.onerror = () => {
          if (gen === id) {
            playing = false;
            window.dispatchEvent(new Event("duidu-speech-error"));
          }
        };
        synth.speak(u);
      }
      next();
    }
    return {
      play,
      stop,
      status: () => ({ playing, paused }),
      toggle() {
        if (!playing) return;
        paused = !paused;
        if (online) {
          if (paused) context.suspend();
          else context.resume();
          return;
        }
        paused ? synth.pause() : synth.resume();
      },
    };
  }
  const localModels = new Map();
  async function localMicrosoft(text, c, lookup) {
    if (
      c.service !== "microsoft" ||
      c.profiles?.microsoft?.key ||
      c.azure ||
      !navigator.userAgent.includes("Edg/") ||
      !globalThis.Translator
    )
      return;
    const source = lang(text),
      target =
        lookup && source === c.target
          ? source === "en"
            ? "zh-CN"
            : "en"
          : c.target;
    if (source === target) return text;
    try {
      const opts = {
        sourceLanguage: source.slice(0, 2),
        targetLanguage: target.slice(0, 2),
      };
      if (!localModels.has(source)) {
        if ((await Translator.availability(opts)) === "unavailable") return;
        localModels.set(source, Translator.create(opts));
      }
      return await (await localModels.get(source)).translate(text);
    } catch {
      localModels.delete(source);
    }
  }

  // Release idle translators, since the browser limits concurrent sessions.
  const idleTimers = new Map();
  function releaseLocal(key) {
    clearTimeout(idleTimers.get(key));
    idleTimers.delete(key);
    const cached = localModels.get(key);
    localModels.delete(key);
    cached?.then((t) => t.destroy?.()).catch(() => {});
  }
  if (typeof window !== "undefined")
    window.addEventListener("pagehide", () => {
      for (const key of localModels.keys())
        if (key.startsWith("chrome:")) releaseLocal(key);
    });
  // In Chrome mode, both the model and its text stay in the document context.
  // Never delegate a failed local translation to a network provider.
  async function chromeLocal(
    text,
    c,
    lookup = false,
    progress = () => {},
    signal,
  ) {
    if (!globalThis.isSecureContext) throw Error("本地翻译需要 HTTPS 网页。");
    if (!globalThis.Translator || /Edg\//.test(navigator.userAgent))
      throw Error("请在支持内置翻译的桌面版 Chrome 中使用此功能。");
    const sourceLanguage = lang(text).slice(0, 2);
    let targetLanguage = c.target.slice(0, 2);
    if (lookup && targetLanguage === sourceLanguage)
      targetLanguage = sourceLanguage === "en" ? "zh" : "en";
    if (sourceLanguage === targetLanguage) return text;
    const key = "chrome:" + sourceLanguage + "-" + targetLanguage;
    clearTimeout(idleTimers.get(key));
    if (!localModels.has(key)) {
      const opts = { sourceLanguage, targetLanguage };
      const prepare = async () => {
        const status = await Translator.availability(opts);
        signal?.throwIfAborted();
        if (status === "unavailable")
          throw Error(
            "Chrome 当前无法使用此语言对，请检查浏览器版本、策略和磁盘空间。",
          );
        if (status !== "available") progress("正在准备 Chrome 语言包…");
        const controller = new AbortController();
        let timeout;
        const reset = () => {
          clearTimeout(timeout);
          timeout = setTimeout(() => controller.abort(), 60000);
        };
        reset();
        try {
          return await Translator.create({
            signal: signal
              ? AbortSignal.any([controller.signal, signal])
              : controller.signal,
            ...opts,
            monitor(m) {
              m.addEventListener("downloadprogress", (e) => {
                reset();
                progress(
                  "正在下载 Chrome 语言包 · " +
                    Math.round(e.loaded * 100) +
                    "%",
                );
              });
            },
          });
        } finally {
          clearTimeout(timeout);
        }
      };
      localModels.set(key, prepare());
    }
    try {
      const pending = localModels.get(key);
      const session = await pending;
      signal?.throwIfAborted();
      const parts = text.match(/[\s\S]{1,1000}(?:\s|$)|[\s\S]{1,1000}/gu) || [];
      const result = [];
      for (const part of parts)
        result.push(await session.translate(part, signal ? { signal } : {}));
      idleTimers.set(
        key,
        setTimeout(() => releaseLocal(key), 90000),
      );
      return result.join(" ");
    } catch (e) {
      if (!signal?.aborted) releaseLocal(key);
      if (e.name === "AbortError")
        throw Error(
          "语言包下载长时间无进度，请检查 Chrome 组件更新和网络后重试。",
        );
      if (e.name === "NotAllowedError")
        throw Error(
          "请在设置中点击「准备语言包」，或直接点击网页悬浮按钮以启用本地翻译。",
        );
      if (e.name === "NotSupportedError" || e.name === "OperationError")
        throw Error(
          "Chrome 本地引擎或语言包暂不可用。请关闭其他本地翻译标签页，检查组件更新后重试。",
        );
      throw e;
    }
  }

  // Older books stored only an unlabelled US transcription.
  function parseIpa(value = "") {
    const ipa = String(value || "").trim();
    const parts = ipa.split(/\s+(?=[美英]\s)/);
    let us = "",
      gb = "";
    for (const part of parts) {
      if (/^英\s/.test(part)) gb = part.slice(1).trim();
      else us = part.replace(/^美\s+/, "");
    }
    return { us, gb };
  }
  Object.assign(globalThis, {
    parseIpa,
    cancelLocal() {
      for (const key of localModels.keys())
        if (key.startsWith("chrome:")) releaseLocal(key);
    },
    chromeLocal,
    defaults,
    providers,
    lang,
    ask,
    speaker,
    localMicrosoft,
    duiduShared: true,
  });
})();
