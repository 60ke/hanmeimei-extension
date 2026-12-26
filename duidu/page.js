(() => {
  const notebook =
    location.hostname === "notebooks.githubusercontent.com" &&
    location.pathname === "/view/ipynb";
  const nestedNotebook = notebook && window !== top;
  if ((window !== top && !nestedNotebook) || globalThis.duiduReady) return;
  let remoteActive = false,
    remoteCurrent = false;
  function preview() {
    return (
      location.hostname === "github.com" &&
      document.querySelector(
        'iframe[src^="https://notebooks.githubusercontent.com/view/ipynb"]',
      )
    );
  }
  async function forward(cmd, options = {}) {
    try {
      const state = await ask("notebook", {
        cmd,
        mode: options.mode,
        text: options.text,
      });
      remoteActive = state.active;
      remoteCurrent = state.current > 0;
      syncDock();
      return state;
    } catch (error) {
      remoteActive = remoteCurrent = false;
      syncDock();
      notice(error.message);
      return { error: error.message };
    }
  }
  const owner = chrome.runtime.id;
  const lifetime = new AbortController();
  const live = () => !lifetime.signal.aborted && chrome.runtime?.id === owner;
  // Reloaded isolated worlds share the document but not JS globals.
  document.dispatchEvent(new Event("duidu-reconnect"));
  document
    .querySelectorAll(
      'duidu-line[translate="no"][lang], duidu-ui[data-duidu-owner="' +
        owner +
        '"],duidu-dock[data-duidu-owner="' +
        owner +
        '"]',
    )
    .forEach((n) => n.remove());
  function listen(target, type, handler, options = {}) {
    target.addEventListener(type, handler, {
      ...(options === true ? { capture: true } : options),
      signal: lifetime.signal,
    });
  }
  let cfg = defaults,
    active = false,
    epoch = 0,
    entries = new Map(),
    current = 0,
    failed = "",
    busy = 0,
    delay,
    card,
    selTimer,
    readId = 0,
    waiting = false;
  const speech = speaker(),
    skip =
      "script,style,textarea,select,input,button,nav,footer,pre,code,svg,canvas,noscript,[contenteditable]:not([contenteditable=false]),[aria-hidden=true],[hidden],duidu-ui,duidu-line";
  const load = async () => (cfg = await ask("prefs"));
  load()
    .then(syncDock)
    .catch(() => {});
  const el = (tag, text, parent) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    parent?.append(n);
    return n;
  };
  let dock,
    hideTimer,
    hiddenOnce = false,
    localProgress = "";
  function metric(action) {
    ask("metric", { action }).catch(() => {});
  }
  function brandIcon() {
    const icon = document.createElement("img");
    icon.src = chrome.runtime.getURL("icons/128.png");
    icon.alt = "";
    icon.draggable = false;
    return icon;
  }
  function syncDock() {
    if (!live()) return;
    if (nestedNotebook) {
      ask("notebookState", { active, current: current > 0 }).catch(() => {});
      return;
    }
    if (!dock)
      document
        .querySelectorAll(
          'duidu-dock[data-duidu-owner="' + chrome.runtime.id + '"]',
        )
        .forEach((node) => node.remove());
    if (!cfg.floating || hiddenOnce || cfg.siteDisabled) {
      dock?.closeMenu();
      clearTimeout(hideTimer);
      dock?.host.remove();
      dock = null;
      return;
    }
    if (!dock?.host.isConnected) {
      const host = el("duidu-dock");
      host.dataset.duiduOwner = chrome.runtime.id;
      host.style.cssText =
        "all:initial!important;position:fixed!important;right:0!important;top:55%!important;transform:translateY(-50%)!important;width:54px!important;height:54px!important;pointer-events:none!important;z-index:2147483646!important;overflow:visible!important";
      const root = host.attachShadow({ mode: "closed" });
      el(
        "style",
        `
        :host{--surface:#fff;--ink:#22252b;--line:#151f321c;--key:#f1f3f6;--muted:#58616f;--shadow:0 3px 12px #1118271a,0 1px 3px #1118270a}
        :host([data-dark]){--surface:#282b31;--ink:#f4f5f7;--line:#ffffff26;--key:#383c44;--muted:#dddfe5;--shadow:0 3px 14px #0005}
        button{box-sizing:border-box;appearance:none;cursor:pointer;pointer-events:auto;touch-action:manipulation;color:var(--ink);font:normal 13px/1.4 system-ui,sans-serif;border:1px solid var(--line);background:var(--surface);box-shadow:var(--shadow);padding:0}
        button:focus-visible{outline:2px solid #549bff;outline-offset:2px}
        .toggle{position:absolute;right:6px;top:9px;display:flex;align-items:center;gap:9px;height:36px;padding:0 5px 0 13px;width:max-content;max-width:calc(100vw - 12px);white-space:nowrap;border-radius:18px;transition:opacity .16s,transform .18s;direction:ltr}
        .toggle::before{content:"";position:absolute;left:100%;width:7px;top:0;bottom:0}
        .toggle.fold{transform:translateX(18px);padding:0;height:24px;top:15px;border:0;opacity:.45;background:transparent;box-shadow:none}
        .toggle.fold span,.toggle.fold kbd,kbd:empty{display:none}
        span{overflow:hidden;text-overflow:ellipsis;font-weight:500}
        kbd{font:500 11px/17px system-ui,sans-serif;padding:0 5px;border-radius:5px;background:var(--key);color:var(--muted);border:1px solid var(--line)}
        img{display:block;width:24px;height:24px}
        .toggle[aria-pressed=true]:not(.fold)::after{content:"";position:absolute;right:4px;bottom:4px;width:6px;height:6px;border-radius:50%;background:#398aff;border:1.5px solid var(--surface)}
        .dismiss{position:absolute;right:4px;top:-8px;width:17px;height:17px;border-radius:50%;font:14px/14px Arial,sans-serif;color:var(--muted);opacity:0;pointer-events:none;transition:opacity .14s}
        .dismiss.ready,.dismiss:focus-visible,.dismiss[aria-expanded=true]{opacity:1;pointer-events:auto}
        .dismiss:hover,.hide-menu button:hover,.hide-menu button:focus-visible{background:var(--key);color:var(--ink)}
        .hide-menu{position:absolute;right:8px;bottom:66px;pointer-events:auto;background:var(--surface);border:1px solid var(--line);border-radius:12px;width:166px;padding:5px;box-shadow:var(--shadow);box-sizing:border-box;max-height:calc(55vh - 44px);overflow:auto}
        .hide-menu button{width:100%;height:33px;display:block;text-align:left;background:transparent;border:0;border-radius:7px;box-shadow:none;padding:0 11px}
        @media(prefers-reduced-motion:reduce){button.toggle,button.dismiss{transition:none}}
        @media print{button,.hide-menu{display:none}}
      `,
        root,
      );
      const button = el("button", "", root);
      button.type = "button";
      button.className = "toggle fold";
      const tip = el("span", "", button);
      const key = el("kbd", "", button);
      button.append(brandIcon());
      let hoverTimer, dismissTimer;
      function theme() {
        // Sample the page beside the dock, including sites with their own theme.
        const underneath = document.elementsFromPoint(
          Math.max(0, document.documentElement.clientWidth - 24),
          innerHeight * 0.55,
        );
        let dark = matchMedia("(prefers-color-scheme: dark)").matches;
        for (const node of underneath) {
          if (node === host) continue;
          const style = getComputedStyle(node);
          const rgb = style.backgroundColor.match(/[\d.]+/g)?.map(Number);
          if (rgb && (rgb[3] ?? 1) > 0.5) {
            dark = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 < 140;
            break;
          }
          if (style.colorScheme === "light" || style.colorScheme === "dark")
            dark = style.colorScheme === "dark";
        }
        host.toggleAttribute("data-dark", dark);
      }
      const show = () => {
        clearTimeout(hoverTimer);
        clearTimeout(hideTimer);
        if (!host.isConnected) return;
        theme();
        if (button.classList.contains("fold")) {
          ask("dockShortcut")
            .then((value) => {
              key.textContent = value;
            })
            .catch(() => {
              key.textContent = "";
            });
          button.classList.remove("fold");
        }
        if (!dismiss.classList.contains("ready")) {
          clearTimeout(dismissTimer);
          dismissTimer = setTimeout(() => dismiss.classList.add("ready"), 850);
        }
      };
      const fold = (ms = 320) => {
        clearTimeout(hoverTimer);
        clearTimeout(dismissTimer);
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          if (!menu.hidden || root.querySelector(":focus-visible")) return;
          button.classList.add("fold");
          dismiss.classList.remove("ready");
        }, ms);
      };
      button.onpointerenter = () => {
        clearTimeout(hideTimer);
        if (button.classList.contains("fold"))
          hoverTimer = setTimeout(show, 200);
        else show();
      };
      button.onpointerleave = () => fold();
      button.onfocus = show;
      button.onblur = () => fold();
      button.onclick = (e) => {
        if (!e.isTrusted) return;
        e.stopPropagation();
        show();
        metric("dock");
        if (preview()) forward("toggle");
        else toggle();
        if (!button.matches(":hover")) fold();
      };
      const dismiss = el("button", "×", root);
      dismiss.className = "dismiss";
      dismiss.type = "button";
      dismiss.title = hmmText("hideFloatingButton");
      dismiss.setAttribute("aria-label", dismiss.title);
      dismiss.setAttribute("aria-expanded", "false");
      const menu = el("div", "", root);
      menu.className = "hide-menu";
      menu.hidden = true;
      menu.setAttribute("role", "group");
      menu.setAttribute("aria-label", hmmText("floatingButtonVisibility"));
      function outside(e) {
        if (e.target !== host) closeMenu();
      }
      function escape(e) {
        if (e.key === "Escape") {
          closeMenu();
          button.focus({ preventScroll: true });
        }
      }
      function closeMenu() {
        menu.hidden = true;
        dismiss.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", escape, true);
        document.removeEventListener("focusin", outside, true);
        fold();
      }
      for (const [scope, label] of [
        ["once", hmmText("hideUntilReload")],
        ["site", hmmText("hideOnThisSite")],
        ["global", hmmText("hideEverywhere")],
      ]) {
        const option = el("button", label, menu);
        option.type = "button";
        option.onclick = async (e) => {
          metric("hide");
          if (!e.isTrusted) return;
          e.stopPropagation();
          closeMenu();
          if (scope === "once") {
            hiddenOnce = true;
            syncDock();
            return;
          }
          try {
            await ask("hideDock", { scope });
            await load();
            syncDock();
          } catch (err) {
            notice(err.message);
          }
        };
      }
      dismiss.onpointerenter = show;
      dismiss.onfocus = show;
      dismiss.onpointerleave = () => fold();
      dismiss.onblur = () => fold();
      dismiss.onclick = (e) => {
        metric("dismiss");
        e.stopPropagation();
        if (!menu.hidden) {
          closeMenu();
          return;
        }
        show();
        menu.hidden = false;
        dismiss.setAttribute("aria-expanded", "true");
        listen(document, "pointerdown", outside, true);
        listen(document, "focusin", outside, true);
        listen(document, "keydown", escape, true);
        if (!e.detail) menu.firstChild.focus({ preventScroll: true });
      };
      button.oncontextmenu = (e) => {
        e.preventDefault();
        dismiss.click();
      };
      document.documentElement.append(host);
      dock = { host, button, tip, closeMenu };
    }
    const inFrame = preview();
    const enabled = inFrame ? remoteActive : active,
      translated = inFrame ? remoteCurrent : current > 0;
    dock.tip.textContent = enabled
      ? translated
        ? hmmText("showOriginal")
        : hmmText("translatingClickToCancel")
      : hmmText("translatePage");
    dock.button.setAttribute(
      "aria-label",
      hmmText("hanmeimeiLabel") + " " + dock.tip.textContent,
    );
    dock.button.setAttribute("aria-pressed", String(enabled && translated));
  }

  function overlay() {
    const host = el("duidu-ui");
    host.dataset.duiduOwner = owner;
    document.documentElement.append(host);
    host.style.cssText =
      "all:initial;position:fixed!important;z-index:2147483647!important;left:12px;top:12px";
    const root = host.attachShadow({ mode: "closed" });
    el(
      "style",
      `*{box-sizing:border-box}section{font:15px/1.55 system-ui,sans-serif;color:#192b26;background:white;border:1px solid #dfe6e1;border-radius:15px;box-shadow:0 6px 28px #15261e25;padding:15px 17px;width:min(328px,94vw);overflow:auto;max-height:50vh;overflow-wrap:anywhere}header,aside{display:flex;gap:8px;align-items:center}strong{font-size:20px;flex:1;min-width:0}aside{color:#60716b;margin:3px 0}article{margin-top:7px}button{font:inherit;cursor:pointer;flex:none;color:#00664b;padding:5px;border:none;background:none;display:grid;place-items:center;border-radius:7px}button:hover{background:#ebf7f1}button:disabled{opacity:.4}svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}`,
      root,
    );
    return { host, box: el("section", "", root) };
  }
  function notice(t) {
    if (lifetime.signal.aborted) return;
    const { host, box } = overlay();
    box.textContent = t;
    host.style.top = "auto";
    host.style.bottom = "18px";
    setTimeout(() => host.remove(), 4400);
  }
  listen(window, "duidu-speech-error", (e) => {
    notice(e.detail?.edge || hmmText("playbackFailedCheckYourSystemVoices"));
  });
  let selectionId = 0,
    reposition;
  function close() {
    ++selectionId;
    clearTimeout(selTimer);
    reposition = null;
    card?.remove();
    card = null;
  }
  function positionCard(host, box, rect, width) {
    if (card !== host) return;
    const v = window.visualViewport,
      left = (v?.offsetLeft || 0) + 8,
      top = (v?.offsetTop || 0) + 8;
    const w = Math.max(
      1,
      Math.min(v?.width || innerWidth, document.documentElement.clientWidth) -
        16,
    );
    const h = Math.max(1, (v?.height || innerHeight) - 16);
    box.style.width = Math.min(w, width) + "px";
    box.style.setProperty(
      "--source-limit",
      Math.max(44, Math.min(165, h * 0.26)) + "px",
    );
    const above = rect.top - top - 8,
      below = top + h - rect.bottom - 8;
    const available = Math.max(above, below);
    box.style.maxHeight =
      Math.min(h, Math.max(220, h * 0.75), available >= 200 ? available : h) +
      "px";
    const height = host.offsetHeight;
    const y =
      below >= height
        ? rect.bottom + 8
        : above >= height
          ? rect.top - height - 8
          : below >= above
            ? top + h - height
            : top;
    host.style.left =
      Math.max(
        left,
        Math.min(
          left + w - host.offsetWidth,
          rect.left + (rect.width - host.offsetWidth) / 2,
        ),
      ) + "px";
    host.style.top = Math.max(top, Math.min(top + h - height, y)) + "px";
  }
  function actions(parent, text, label) {
    const row = el("aside", "", parent);
    icon(row, hmmText("readAloud") + " " + label, sound, () => say([text]));
    copyAction(row, text, label);
    return row;
  }
  function copyAction(row, text, label) {
    const copy = icon(
      row,
      hmmText("copy") + " " + label,
      "M9 9H20V21H9Z M15 6V3H4V15H6",
      async () => {
        try {
          await navigator.clipboard.writeText(text);
          const path = copy.querySelector("path"),
            old = path.getAttribute("d");
          copy.disabled = true;
          path.setAttribute("d", "M4 12L10 18L20 6");
          setTimeout(() => {
            path.setAttribute("d", old);
            copy.disabled = false;
          }, 1100);
        } catch {
          notice(hmmText("copyFailedSelectTheTextAnd"));
        }
      },
    );
  }
  function icon(parent, title, d, fn) {
    const b = el("button", "", parent);
    b.title = title;
    b.setAttribute("aria-label", title);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      p = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    p.setAttribute("d", d);
    svg.append(p);
    b.append(svg);
    b.onclick = (e) => {
      metric(
        title.includes(hmmText("copy"))
          ? "copy"
          : title.includes(hmmText("vocabularyLabel"))
            ? "favorite"
            : title === hmmText("close")
              ? "close"
              : title.includes(hmmText("pronunciation"))
                ? "pronounce"
                : "play",
      );
      return fn(e);
    };
    return b;
  }
  const sound = "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18";
  async function translatePage(text, lookup) {
    if (cfg.service === "chrome") {
      const token = epoch;
      try {
        return await chromeLocal(text, cfg, lookup, (msg) => {
          if (token === epoch) localProgress = msg;
        });
      } finally {
        if (token === epoch) localProgress = "";
      }
    }
    return (
      (await localMicrosoft(text, cfg, lookup)) ||
      ask("translate", { text, lookup, expected: cfg.service })
    );
  }
  function selectionButton(text, range, x, y) {
    close();
    const { host, box } = overlay();
    card = host;
    host.dataset.duiduSelection = "button";
    box.style.cssText =
      "padding:0;border:0;background:none;width:26px;height:26px;overflow:visible;box-shadow:none";
    el(
      "style",
      `
      button{appearance:none;background:transparent;border:0;border-radius:23%;width:26px;height:26px;padding:0;box-shadow:none;transition:transform .12s}
      button:hover,button:focus-visible{background:transparent;transform:scale(1.09)}button:focus-visible{outline:2px solid #007353}
      button img{display:block;width:100%;height:100%;filter:drop-shadow(0 1px 3px #12382c35)}
      @media print{button{display:none}}
    `,
      box,
    );
    const button = el("button", "", box);
    button.type = "button";
    button.title = hmmText("hanmeimeiTranslateSelection");
    button.setAttribute("aria-label", button.title);
    button.append(brandIcon());
    const rects = Array.from(range.getClientRects()).filter(
      (r) => r.width && r.height,
    );
    const anchor =
      rects.find(
        (r) =>
          y >= r.top - 2 &&
          y <= r.bottom + 2 &&
          x >= r.left - 3 &&
          x <= r.right + 3,
      ) ||
      rects.at(-1) ||
      range.getBoundingClientRect();
    const edge =
      getSelection()?.direction === "backward" ? anchor.left : anchor.right;
    host.style.left = Math.max(4, Math.min(innerWidth - 30, edge - 10)) + "px";
    host.style.top =
      Math.max(
        4,
        Math.min(
          innerHeight - 30,
          anchor.bottom + 31 <= innerHeight
            ? anchor.bottom + 4
            : anchor.top - 30,
        ),
      ) + "px";
    button.onmousedown = (e) => e.preventDefault();
    button.addEventListener("click", () => metric("select"));
    button.onclick = (e) => {
      e.stopPropagation();
      if (e.isTrusted && card === host)
        lookup(text, range.getBoundingClientRect());
    };
  }
  async function lookup(given, anchor) {
    if (!live()) return;
    let sel = getSelection(),
      text = (given || sel.toString()).trim();
    if (
      !text ||
      text.length > 6000 ||
      sel.anchorNode?.parentElement?.closest(
        "input,textarea,[contenteditable=true]",
      )
    )
      return;
    let r =
      anchor ??
      (sel.rangeCount
        ? sel.getRangeAt(0).getBoundingClientRect()
        : { top: 60, bottom: 60, left: innerWidth / 2, width: 0 });
    close();
    const { host, box } = overlay();
    card = host;
    host.dataset.duiduSelection = "card";
    const range =
      sel.rangeCount && !sel.isCollapsed
        ? sel.getRangeAt(0).cloneRange()
        : null;
    const short = /^[a-z'-]{1,60}$/i.test(text);
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", hmmText("hanmeimeiSelection"));
    el(
      "style",
      `
      section{padding:0;overscroll-behavior:contain;border:1px solid #183f3014;box-shadow:0 6px 30px #102e2526,0 1px 4px #102e250a;color:#182a27;text-align:left}
      header{position:sticky;top:0;background:white;z-index:1;padding:6px 9px 6px 15px;gap:4px;border-bottom:1px solid #edf2ef;font-size:12px}
      header>img{width:17px;height:17px;flex:none;margin-right:3px}
      header>span{flex:1;min-width:0;font-weight:500}
      button{width:26px;height:26px;padding:4px;color:#63756e}
      button:hover,button:focus-visible{color:#00664b;background:#e5f5ed}
      button svg{width:16px;height:16px;stroke-width:1.65}
      div{padding:12px 16px 10px}
      .source{background:linear-gradient(#f2f9f6,#fbfdfc);padding-bottom:8px}
      article{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:1.5}
      .source article{font-size:14px;line-height:1.55;max-height:var(--source-limit);overflow:auto;overscroll-behavior:contain}
      .source.word article{font-size:20px;font-weight:650;line-height:1.35}
      aside{margin:3px 0 0 -5px;gap:0;font-size:13px;line-height:1.4}
      aside span:not(:empty){margin:0 5px;color:#566962;min-width:0}
      .word-title{display:flex;align-items:center;gap:6px}
      .word-title article{min-width:0}
      .accents{display:grid;grid-template-columns:auto minmax(0,auto) 26px;justify-content:start;align-items:center;gap:1px 8px;margin:5px 0 0;color:#425952;font-size:14px}
      .accents span:not(:empty){margin:0;color:inherit}
      .accents small{color:#00664b;background:#e0f2e9;border-radius:4px;padding:1px 4px;font:500 11px/16px system-ui}
      .accents button{color:#007654}
      button[aria-busy=true]{background:#d8f2e7;cursor:progress;opacity:.6}
      .pending{font-size:14px;color:#6e7f77}
      .error{font-size:14px;color:#9d442d}
    `,
      box,
    );
    metric("lookup");
    const head = el("header", "", box);
    head.append(brandIcon());
    el(
      "span",
      lang(text) === "en"
        ? hmmText("translateToChinese")
        : hmmText("translateToEnglish"),
      head,
    );
    const widthFor = (t) =>
      Math.min(560, Math.max(280, Math.ceil(t.length * 4.5 + 135)));
    let width = widthFor(text);
    const layout = () => {
      const rect = range?.getBoundingClientRect();
      positionCard(host, box, rect?.height ? rect : r, width);
    };
    reposition = layout;
    let word = { text },
      saved = false;
    const save = icon(
      head,
      hmmText("saveToVocabulary"),
      "M6 3H18V21L12 17L6 21Z",
      async () => {
        save.disabled = true;
        try {
          saved = await ask("saveWord", { word, add: !saved });
          mark();
        } catch (e) {
          notice(e.message);
        } finally {
          save.disabled = false;
        }
      },
    );
    save.disabled = true;
    function mark() {
      save.querySelector("svg").style.fill = saved ? "currentColor" : "none";
      save.title = saved
        ? hmmText("removeFromVocabulary")
        : hmmText("saveToVocabulary");
      save.setAttribute("aria-label", save.title);
    }
    icon(head, hmmText("close"), "M6 6L18 18M18 6L6 18", close);
    const source = el("div", "", box);
    source.className = short ? "source word" : "source";
    const wordIpa = [];
    if (short) {
      const title = el("header", "", source);
      title.className = "word-title";
      title.style.cssText =
        "position:static;background:none;padding:0;border:0";
      el("article", text, title);
      copyAction(title, text, hmmText("original"));
      const accents = el("aside", "", source);
      accents.className = "accents";
      for (const [label, accent] of [
        [hmmText("us"), "en-US"],
        [hmmText("uk"), "en-GB"],
      ]) {
        el("small", label, accents);
        wordIpa.push(el("span", "…", accents));
        icon(accents, label + hmmText("pronunciationLabel"), sound, (e) =>
          say([text], accent, e.currentTarget),
        );
      }
    } else {
      el("article", text, source);
      actions(source, text, hmmText("original"));
    }
    const translated = el("div", "", box);
    const result = el("article", hmmText("translating"), translated);
    result.className = "pending";
    result.setAttribute("aria-live", "polite");
    layout();
    const phonetic = short
      ? ask("ipa", { text })
          .catch(() => ({}))
          .then(({ us, gb }) => {
            word.ipa = [us && "美 " + us, gb && "英 " + gb]
              .filter(Boolean)
              .join("  ");
            wordIpa[0].textContent = us || hmmText("noIpaAvailable");
            wordIpa[1].textContent = gb || hmmText("noIpaAvailable");
            layout();
          })
      : Promise.resolve();
    try {
      const [translation, old] = await Promise.all([
        translatePage(text, true),
        ask("word", { text }),
      ]);
      word.translation = translation;
      result.textContent = translation;
      saved = !!old;
      mark();
      await phonetic;
      save.disabled = false;
      result.className = "";
      width = Math.max(width, widthFor(translation));
      actions(translated, translation, hmmText("translation"));
    } catch (e) {
      result.className = "error";
      result.textContent = e.message;
    }
    layout();
  }
  listen(
    document,
    "pointerdown",
    (e) => {
      clearTimeout(selTimer);
      if (e.target !== card) close();
    },
    true,
  );
  listen(
    document,
    "mouseup",
    (e) => {
      if (
        !e.isTrusted ||
        e.button ||
        e.target === card ||
        e.target === dock?.host ||
        !live() ||
        e.target.closest?.("input,textarea,[contenteditable=true]")
      )
        return;
      clearTimeout(selTimer);
      const id = ++selectionId;
      selTimer = setTimeout(async () => {
        const sel = getSelection();
        if (
          !live() ||
          !sel?.rangeCount ||
          sel.isCollapsed ||
          id !== selectionId
        )
          return;
        const text = sel.toString().trim(),
          range = sel.getRangeAt(0).cloneRange();
        if (
          !text ||
          text.length > 6000 ||
          [sel.anchorNode, sel.focusNode].some((n) =>
            n?.parentElement?.closest(
              "input,textarea,[contenteditable]:not([contenteditable=false]),duidu-ui,duidu-dock",
            ),
          )
        )
          return;
        // Recheck after suspension, reload or a missed settings broadcast. Never send selected text for this check.
        const prefs = await ask("prefs").catch(() => null);
        if (
          !live() ||
          id !== selectionId ||
          getSelection()?.toString().trim() !== text
        )
          return;
        if (prefs?.auto === true) lookup(text);
        else selectionButton(text, range, e.clientX, e.clientY);
      }, 130);
    },
    true,
  );
  listen(document, "keydown", (e) => {
    if (e.key === "Escape") close();
  });
  listen(
    window,
    "scroll",
    (ev) => {
      if (ev.target !== card) close();
    },
    { passive: true, capture: true },
  );
  const resizeCard = () => {
    if (reposition) reposition();
    else close();
  };
  listen(window, "resize", resizeCard);
  if (window.visualViewport)
    listen(window.visualViewport, "resize", resizeCard);
  listen(document, "selectionchange", () => {
    if (
      card?.dataset.duiduSelection === "button" &&
      getSelection()?.isCollapsed
    )
      close();
  });
  const github = /^(github\.com|gist\.github\.com)$/.test(location.hostname);
  const prose = "p,h1,h2,h3,h4,h5,h6,li,dd,dt,blockquote,figcaption,summary";
  const excluded =
    skip +
    ",[translate=no],.notranslate,[inert],form,dialog,menu,aside nav,kbd,samp,time,relative-time,details-menu,[role=toolbar],[role=menu],[role=tablist],[role=navigation],[role=button],[role=dialog],[role=tree],[role=grid],.sr-only,.visually-hidden,.badge,.Label,.topic-tag,.octicon,.anchor,duidu-dock";
  function paragraphs() {
    const groups = new Map();
    // Restrict GitHub to authored text. Repository chrome shares the same
    // flex rows as filenames, counters and menus, and must never grow.
    const roots = notebook
      ? document.querySelectorAll(".jp-RenderedMarkdown,.text_cell_render")
      : github
        ? document.querySelectorAll(
            '.markdown-body,.markdown-title,.js-issue-title,[data-testid="issue-title"],.repository-content .BorderGrid-cell > p,.BorderGrid-cell > p.f4',
          )
        : [document.body];
    const seen = new Set();
    for (const root of roots) {
      if (!root || [...seen].some((a) => a.contains(root))) continue;
      seen.add(root);
      const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
        {
          acceptNode(n) {
            if (n.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
            if (
              n.matches("code,kbd") &&
              n.closest("p,li,dd,th,td") &&
              !n.closest("pre")
            )
              return NodeFilter.FILTER_SKIP;
            if (
              n.matches(excluded) ||
              n.matches(
                "header:not(article header),[role=banner],.btn,.social-count,.js-navigation-item,.file-navigation,.navigation,.breadcrumb",
              )
            )
              return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_SKIP;
          },
        },
      );
      for (let n; (n = walker.nextNode());) {
        const parent = n.parentElement;
        if (
          !parent ||
          !n.data ||
          parent.closest("duidu-line,duidu-ui") ||
          parent.isContentEditable
        )
          continue;
        let p = parent;
        while (
          p !== root &&
          !p.matches(prose) &&
          ["inline", "contents", "inline-block"].includes(
            getComputedStyle(p).display,
          )
        )
          p = p.parentElement;
        if (
          p === document.body ||
          p.matches("a,button,span,code,table,tr,thead,tbody,ul,ol,dl") ||
          p.closest(
            "pre,nav,footer,form,[hidden],[aria-hidden=true],[translate=no]",
          )
        )
          continue;
        if (
          !github &&
          p.closest("table") &&
          !p.closest("article,.markdown-body")
        )
          continue;
        const cs = getComputedStyle(p);
        if (
          /flex|grid|inline|none/.test(cs.display) ||
          cs.visibility !== "visible" ||
          cs.whiteSpace === "nowrap" ||
          !p.getClientRects().length ||
          !parent.getClientRects().length ||
          getComputedStyle(parent).visibility !== "visible"
        )
          continue;
        if (!groups.has(p)) groups.set(p, []);
        groups.get(p).push(n.data);
      }
    }
    return [...groups]
      .map(([p, parts]) => [p, parts.join("").replace(/\s+/g, " ").trim()])
      .filter(([p, text]) => {
        if (
          !/[a-z\u3400-\u9fff]/i.test(text) ||
          /^(https?:\/\/|www\.|[\w.-]+@[\w.-]+\.)/i.test(text)
        )
          return false;
        const width = p.getBoundingClientRect().width;
        if (width < 96 || (p.closest("td,th") && width < 150)) return false;
        if (
          p.querySelector(":scope > code:only-child")?.textContent.trim() ===
          text
        )
          return false;
        if (
          p.matches("li") &&
          p.querySelector(":scope > a:only-child") &&
          text.length < 40 &&
          !p.closest(".markdown-body,article")
        )
          return false;
        if (
          p.matches(prose) ||
          p.matches(
            '.markdown-title,.js-issue-title,[data-testid="issue-title"]',
          )
        )
          return true;
        if (p.closest("td,th")) return text.length >= 26;
        return text.length >= 24 && /\s|[。！？]/.test(text);
      });
  }
  let comparison, compareDelay;
  function dismissCompare() {
    clearTimeout(compareDelay);
    if (comparison) {
      const { line, host, source, oldColor, priority } = comparison;
      line.style.removeProperty("background-color");
      if (
        source &&
        source.style.getPropertyValue("background-color") ===
          comparison.highlight
      ) {
        if (oldColor)
          source.style.setProperty("background-color", oldColor, priority);
        else source.style.removeProperty("background-color");
      }
      host?.remove();
      comparison = null;
    }
  }
  listen(window, "scroll", dismissCompare, {
    passive: true,
    capture: true,
  });
  listen(document, "keydown", (ev) => {
    if (ev.key === "Escape") dismissCompare();
  });
  function compare(e) {
    const line = e.line;
    line.addEventListener("pointerenter", (evt) => {
      if (evt.pointerType === "touch") return;
      dismissCompare();
      compareDelay = setTimeout(() => {
        if (!line.isConnected || !active || card) return;
        const source = line.parentElement,
          r = line.getBoundingClientRect();
        comparison = {
          line,
          source,
          oldColor: source.style.getPropertyValue("background-color"),
          priority: source.style.getPropertyPriority("background-color"),
        };
        line.style.setProperty(
          "background-color",
          "rgba(88,148,246,.10)",
          "important",
        );
        if (
          source.getBoundingClientRect().top >= 0 &&
          !source.querySelector(":scope > :is(ul,ol,blockquote,table,div,p)")
        ) {
          source.style.setProperty(
            "background-color",
            "rgba(88,148,246,.075)",
            "important",
          );
          comparison.highlight =
            source.style.getPropertyValue("background-color");
          return;
        }
        const { host, box } = overlay();
        comparison.host = host;
        host.style.pointerEvents = "none";
        box.style.cssText =
          "width:min(480px,88vw);max-height:36vh;background:#fff;color:#24354c;font-size:14px;line-height:1.6;padding:12px 16px;overflow:hidden;border-radius:11px";
        box.textContent = e.text;
        const h = host.offsetHeight;
        const y = r.top > h + 12 ? r.top - h - 9 : r.bottom + 9;
        if (y + h > innerHeight - 6) {
          host.remove();
          return;
        }
        host.style.top = y + "px";
        host.style.left =
          Math.max(6, Math.min(innerWidth - host.offsetWidth - 8, r.left)) +
          "px";
      }, 300);
    });
    line.addEventListener("pointerleave", dismissCompare);
    line.addEventListener("pointerdown", dismissCompare);
  }
  function scan() {
    if (!active || !live()) return;
    const groups = new Map(paragraphs());
    for (const [p, e] of entries)
      if (groups.get(p) !== e.text || (!e.error && !e.line.isConnected)) {
        e.line.remove();
        if (comparison?.line === e.line) dismissCompare();
        entries.delete(p);
      }
    for (const [p, text] of groups) {
      if (entries.has(p) || lang(text) === cfg.target) continue;
      const line = el("duidu-line");
      line.setAttribute("translate", "no");
      line.lang = cfg.target;
      line.style.cssText = "display:none!important";
      const nested = p.querySelector(
        ":scope > :is(ul,ol,pre,blockquote,table,div,p)",
      );
      p.insertBefore(line, nested);
      const firstCode =
        notebook && p.matches("li")
          ? p.querySelector(":scope > code:first-child")?.textContent
          : "";
      const prefix =
        firstCode && text.startsWith(firstCode + " ") ? firstCode + " " : "";
      entries.set(p, { text, line, prefix });
    }
    current = [...entries.values()].filter((e) => e.line.textContent).length;
    if (!entries.size) {
      reset(hmmText("noTranslatableParagraphsFound"));
      return;
    }
    pump(epoch);
  }
  function pump(id) {
    if (id !== epoch) return;
    const todo = [...entries.values()].filter((e) => !e.started);
    if (!busy && !current && (failed || !todo.length)) {
      reset(failed || hmmText("noTranslatableParagraphsFound"));
      return;
    }
    while (
      todo.length &&
      busy <
        (["chatgpt", "chrome", "hymt", "hyoffline"].includes(cfg.service)
          ? 1
          : 4)
    ) {
      const e = todo.shift();
      e.started = true;
      busy++;
      (async () => {
        try {
          let list = [];
          for (const text of e.text
            .slice(e.prefix.length)
            .match(/[\s\S]{1,5000}/gu)) {
            if (epoch !== id || !e.line.isConnected) return;
            list.push(await translatePage(text, false));
          }
          e.translation = e.prefix + list.join(" ");
          if (id !== epoch || !e.line.isConnected) return;
          if (e.translation.trim() !== e.text.trim()) {
            const heading = e.line.parentElement.matches("h1,h2,h3,h4,h5,h6");
            e.line.textContent = e.translation;
            if (++current === 1) syncDock();
            compare(e);
            e.line.style.cssText =
              "display:block!important;box-sizing:border-box!important;text-decoration:underline dashed #75a4f6 1px!important;text-underline-offset:.24em!important;text-decoration-skip-ink:none!important;max-width:100%!important;min-width:0!important;color:inherit!important;font-family:inherit!important;letter-spacing:normal!important;white-space:normal!important;overflow-wrap:anywhere!important;text-align:inherit!important;line-height:1.6!important;" +
              (heading
                ? "margin:.16em 0 0!important;font-weight:550!important;font-size:.88em!important;opacity:.84!important"
                : "margin:.32em 0 .45em!important;font-weight:400!important;font-size:.96em!important;opacity:.8!important");
          }
        } catch (err) {
          if (id === epoch) {
            e.error = true;
            e.line.remove();
            if (!failed) notice(err.message);
            failed = err.message;
          }
        } finally {
          if (id === epoch) {
            busy--;
            pump(id);
          }
        }
      })();
    }
  }
  const observer = new MutationObserver((ms) => {
    if (
      ms.some(
        (m) =>
          (!m.target.closest?.("duidu-line") &&
            [...m.addedNodes, ...m.removedNodes].some(
              (n) => !["DUIDU-LINE", "DUIDU-UI"].includes(n.nodeName),
            )) ||
          m.type === "characterData",
      )
    ) {
      clearTimeout(delay);
      delay = setTimeout(scan, 420);
    }
  });
  function stop() {
    readId++;
    waiting = false;
    speech.stop();
  }
  function say(parts, accent, button) {
    stop();
    speech.play(parts, cfg, accent, button);
  }
  function toggle() {
    metric(active ? "restore" : "translate");
    if (!live()) {
      notice(hmmText("hanmeimeiWasUpdatedRefreshThisPage"));
      return;
    }
    if (active) {
      reset();
      return;
    }
    active = true;
    failed = "";
    syncDock();
    scan();
    if (active)
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
      });
  }
  function reset(error = "") {
    if (error && !failed) notice(error);
    clearTimeout(delay);
    dismissCompare();
    stop();
    epoch++;
    observer.disconnect();
    busy = current = 0;
    failed = error;
    localProgress = "";
    for (const e of entries.values()) e.line.remove();
    entries.clear();
    active = false;
    syncDock();
  }
  async function read(mode) {
    if (mode !== "source" && !active) {
      toggle();
      if (!active) return;
    }
    stop();
    let id = readId;
    waiting = true;
    const rows = paragraphs(),
      parts = [];
    for (const [p, text] of rows) {
      const e = entries.get(p);
      if (mode !== "source" && e) {
        while (
          !e.translation &&
          !e.error &&
          e.line.isConnected &&
          id === readId
        )
          await new Promise((r) => setTimeout(r, 120));
        if (id !== readId) return;
        if (!e.translation) continue;
        if (mode === "both") parts.push(text);
        parts.push(e.translation);
      } else parts.push(text);
    }
    waiting = false;
    if (parts.length) say(parts);
    else notice(failed || hmmText("noReadableTextFound"));
  }
  listen(document, "duidu-reconnect", () => {
    if (live()) return;
    lifetime.abort();
    reset();
    clearTimeout(selTimer);
    dock?.closeMenu();
    clearTimeout(hideTimer);
    dock?.host.remove();
    close();
    cancelLocal();
  });
  chrome.runtime.onMessage.addListener((m, s, reply) => {
    if (m.cmd === "notebookState") {
      if (preview()) {
        remoteActive = m.active;
        remoteCurrent = m.current;
        syncDock();
      }
      reply(true);
      return;
    }
    if (m.notebook && !nestedNotebook) return false;
    if (nestedNotebook && !m.notebook && m.cmd !== "config") return false;
    if (
      m.notebook &&
      ["toggle", "read"].includes(m.cmd) &&
      !document.querySelector(".jp-RenderedMarkdown,.text_cell_render")
    ) {
      reply({ notebook: true, loading: true });
      return;
    }
    if (!m.notebook && m.cmd !== "config" && preview()) {
      forward(m.cmd, m).then(reply);
      return true;
    }
    try {
      if (m.cmd === "toggle") toggle();
      if (m.cmd === "config") {
        let old = cfg;
        load()
          .then(() => {
            syncDock();
            if (cfg.auto !== old.auto) close();
            if (
              active &&
              (old.service !== cfg.service || old.target !== cfg.target)
            )
              toggle();
          })
          .catch(() => {});
      }
      if (m.cmd === "lookup") lookup(m.text);
      if (m.cmd === "read") read(m.mode);
      if (m.cmd === "stop") stop();
      if (m.cmd === "pause") speech.toggle();
      reply({
        notebook: nestedNotebook,
        current,
        active,
        waiting,
        ...speech.status(),
        failed,
        busy,
        count: entries.size,
        localProgress,
      });
    } catch (error) {
      reply({ error: error.message });
    }
  });
  if (github)
    listen(
      document,
      "load",
      (e) => {
        if (e.target.tagName === "IFRAME" && e.target === preview()) {
          remoteActive = remoteCurrent = false;
          syncDock();
        }
      },
      true,
    );
  globalThis.duiduReady = true;
})();
