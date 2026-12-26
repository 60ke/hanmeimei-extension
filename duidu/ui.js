// Localize the static extension templates before creating custom pickers.
// Never substitute strings in web pages, translations, or user-entered text.
document.documentElement.lang = hmmText("uiLanguage");
const localized = (s) => s.replace(/__MSG_(\w+)__/g, (_, key) => hmmText(key));
const nodes = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
while (nodes.nextNode()) {
  const node = nodes.currentNode;
  if (node.data.includes("__MSG_")) node.data = localized(node.data);
}
for (const node of document.querySelectorAll(
  "[title],[aria-label],[placeholder]",
)) {
  for (const name of ["title", "aria-label", "placeholder"]) {
    if (node.hasAttribute(name))
      node.setAttribute(name, localized(node.getAttribute(name)));
  }
}
const $ = (id) => document.getElementById(id);
const paths = {
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  gear: "M9 3L10 1H14L15 4L18 5L21 5L23 9L20 12L22 16L20 19L16 19L14 22H10L8 19L4 19L2 16L4 12L1 9L3 5L7 5Z M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
  sound: "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
  mark: "M6 3H18V21L12 17L6 21Z",
};
function graphic(key) {
  return '<svg viewBox="0 0 24 24"><path d="' + paths[key] + '"/></svg>';
}
for (const b of document.querySelectorAll("[data-icon]"))
  b.insertAdjacentHTML("afterbegin", graphic(b.dataset.icon));
for (const [k, v] of Object.entries(providers))
  $("service").add(new Option(v, k));
let cfg;
function statusMsg(t, error = false) {
  $("msg").textContent = t;
  if ($("clearTest")) $("clearTest").hidden = !t || !$("cancelTest").hidden;
  $("msg").className = error ? "error" : "";
}
window.onunhandledrejection = (e) => statusMsg(e.reason.message, true);

// Keep the underlying form fields for persistence, with a keyboard-accessible listbox UI.
function initPickers() {
  let closeCurrent = () => {};
  const popup = document.body.classList.contains("pop");
  for (const field of document.querySelectorAll("select")) {
    const parent = field.parentElement;
    const label =
      field.getAttribute("aria-label") || parent.firstChild.textContent.trim();
    const holder = document.createElement("div"),
      trigger = document.createElement("button"),
      menu = document.createElement("div");
    holder.className = "picker";
    trigger.type = "button";
    trigger.className = "picker-trigger";
    trigger.id = field.id + "-trigger";
    trigger.innerHTML =
      '<span></span><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    menu.className = "picker-list";
    menu.hidden = true;
    menu.id = field.id + "-list";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", label);
    trigger.setAttribute("aria-controls", menu.id);
    field.hidden = true;
    field.after(holder);
    holder.append(trigger);
    if (parent.tagName === "LABEL") parent.htmlFor = trigger.id;
    if (popup) parent.after(menu);
    else document.body.append(menu);
    function sync() {
      const value = field.selectedOptions[0]?.text || hmmText("select");
      trigger.firstChild.textContent = value;
      trigger.setAttribute(
        "aria-label",
        label + (document.documentElement.lang === "en" ? ", " : "，") + value,
      );
      trigger.title = value;
    }
    field.addEventListener("change", sync);
    new MutationObserver(sync).observe(field, { childList: true });
    sync();
    function close() {
      if (menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      window.removeEventListener("resize", close);
    }
    function outside(e) {
      if (!menu.contains(e.target) && !trigger.contains(e.target)) close();
    }
    function open() {
      closeCurrent();
      closeCurrent = close;
      menu.replaceChildren();
      for (const opt of field.options) {
        const item = document.createElement("button");
        item.type = "button";
        item.tabIndex = -1;
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", String(opt.selected));
        item.disabled = opt.disabled;
        item.innerHTML =
          '<span></span><svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>';
        item.firstChild.textContent = opt.text;
        item.title = opt.text;
        item.onclick = () => {
          close();
          trigger.focus({ preventScroll: true });
          if (field.value === opt.value) return;
          field.value = opt.value;
          sync();
          for (const name of ["input", "change"])
            field.dispatchEvent(new Event(name, { bubbles: true }));
        };
        menu.append(item);
      }
      menu.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      if (!popup) {
        const r = trigger.getBoundingClientRect(),
          above =
            innerHeight - r.bottom < Math.min(menu.scrollHeight, 260) + 18 &&
            r.top > innerHeight - r.bottom;
        Object.assign(menu.style, {
          left: r.left + "px",
          width: r.width + "px",
          top: above ? "auto" : r.bottom + 5 + "px",
          bottom: above ? innerHeight - r.top + 5 + "px" : "auto",
          maxHeight:
            Math.max(
              50,
              Math.min(270, (above ? r.top : innerHeight - r.bottom) - 16),
            ) + "px",
        });
        menu.style.position = "absolute";
        menu.style.top =
          window.scrollY +
          (above ? r.top - menu.offsetHeight - 5 : r.bottom + 5) +
          "px";
        menu.style.bottom = "auto";
        window.addEventListener("resize", close);
      }
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("focusin", outside, true);
      const selected =
        menu.querySelector("[aria-selected=true]") || menu.firstChild;
      selected?.focus({ preventScroll: true });
      if (selected) menu.scrollTop = selected.offsetTop - 50;
    }
    trigger.onclick = () => (menu.hidden ? open() : close());
    trigger.onkeydown = (e) => {
      if (["ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        open();
      }
    };
    menu.onkeydown = (e) => {
      const items = [...menu.children],
        i = items.indexOf(document.activeElement);
      if (["Escape", "Tab"].includes(e.key)) {
        close();
        trigger.focus({ preventScroll: true });
        e.stopPropagation();
        if (e.key === "Escape") e.preventDefault();
        return;
      }
      const next = {
        ArrowUp: Math.max(0, i - 1),
        ArrowDown: Math.min(i + 1, items.length - 1),
        Home: 0,
        End: items.length - 1,
      }[e.key];
      if (next !== undefined) {
        e.preventDefault();
        items[next].focus();
      }
    };
  }
}

// Only extension UI events. Never read form values, URLs or selected text.
(() => {
  const usage = document.getElementById("usage");
  if (usage) {
    usage.disabled = true;
    chrome.storage.local.get("usageConsent").then(({ usageConsent }) => {
      usage.checked = usageConsent === true;
      usage.disabled = false;
    });
    usage.onchange = async () => {
      usage.disabled = true;
      try {
        await chrome.storage.local.set({ usageConsent: usage.checked });
      } catch {
        usage.checked = !usage.checked;
        alert(hmmText("couldNotSaveUsagePreferencesTry"));
      } finally {
        usage.disabled = false;
      }
    };
    chrome.storage.onChanged.addListener((c) => {
      if (c.usageConsent) usage.checked = c.usageConsent.newValue === true;
    });
  }
  const send = (action) =>
    chrome.runtime.sendMessage({ type: "metric", action }).catch(() => {});
  send("view");
  document.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b || !e.isTrusted) return;
      if (b.id && !b.id.endsWith("-trigger")) send(b.id);
      else if (b.closest("#list"))
        send(b.title.includes(hmmText("remove")) ? "remove" : "play");
      else if (b.closest("#siteList")) send("restore");
    },
    true,
  );
  document.addEventListener("change", (e) => {
    const id = e.target.id;
    if (
      [
        "auto",
        "floating",
        "voice",
        "read",
        "rate",
        "service",
        "target",
        "readMode",
        "enVoice",
        "zhVoice",
        "search",
      ].includes(id)
    )
      send(id);
  });
})();
