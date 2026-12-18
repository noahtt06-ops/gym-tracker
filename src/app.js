// Start-up, state, tabs, and save-and-rerender.
import { h } from "./dom.js";
import { localDate } from "./rules.js";
import { load, save, requestPersist } from "./storage.js";
import { render as renderProgress } from "./screens/progress.js";
import { render as renderHistory } from "./screens/history.js";
import { render as renderToday } from "./screens/today.js";

const TITLES = { today: "Today", progress: "Progress", history: "History" };

const screenEl = document.getElementById("screen");
const bannersEl = document.getElementById("banners");
const titleEl = document.getElementById("title");
const tabsEl = document.getElementById("tabs");

const state = { data: null, tab: "today", detail: null, message: null, warning: null };
let store = null;

const screens = {
  today: renderToday,
  progress: renderProgress,
  history: renderHistory,
};

const ctx = {
  get data() {
    return state.data;
  },
  get tab() {
    return state.tab;
  },
  get detail() {
    return state.detail;
  },
  get today() {
    return localDate(new Date());
  },
  commit(newData) {
    const result = save(store, newData);
    if (!result.ok) {
      showMessage(result.error);
      return false;
    }
    state.data = newData;
    state.message = null;
    render();
    return true;
  },
  go(tab, detail = null) {
    state.tab = tab;
    state.detail = detail;
    render();
  },
  showMessage,
};

// Banners only: the screen stays as it is, so typed values and open editors survive a failed save.
function showMessage(text) {
  state.message = text;
  renderBanners();
}

function banner(kind, text, onDismiss) {
  return h(
    "div",
    { class: `banner ${kind}`, role: kind === "error" ? "alert" : "status" },
    h("span", {}, text),
    h("button", { type: "button", class: "banner-close", "aria-label": "Dismiss", onclick: onDismiss }, "×"),
  );
}

function renderBanners() {
  bannersEl.replaceChildren(
    ...[
      state.warning &&
        banner("warning", state.warning, () => {
          state.warning = null;
          renderBanners();
        }),
      state.message &&
        banner("error", state.message, () => {
          state.message = null;
          renderBanners();
        }),
    ].filter(Boolean),
  );
}

function render() {
  titleEl.textContent = TITLES[state.tab];
  for (const button of tabsEl.querySelectorAll("button")) {
    const active = button.dataset.tab === state.tab;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  renderBanners();
  screenEl.replaceChildren(screens[state.tab](ctx));
}

function start() {
  try {
    store = window.localStorage;
    const loaded = load(store, new Date());
    state.data = loaded.data;
    state.warning = loaded.warning;
  } catch {
    screenEl.replaceChildren(
      h(
        "section",
        { class: "placeholder" },
        h("h2", {}, "Storage unavailable"),
        h(
          "p",
          {},
          "This browser is blocking local storage, so nothing can be saved or loaded. Allow site data for this page (or leave private browsing) and reload.",
        ),
      ),
    );
    return;
  }
  tabsEl.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tab]");
    if (button) ctx.go(button.dataset.tab);
  });
  requestPersist();
  render();
}

start();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
