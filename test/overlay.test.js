const test = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

// The parts of Steam's overlay window the script reads, with readable names.
const OVERLAY = `
<div class="Wrapper">
  <div class="TopSection">
    <div class="TimeStats">
      <div><div class="CurrentTime">12:54</div><div></div></div>
      <div>Tue, December 22, 2026</div>
      <div>86 minutes - this session</div>
      <button class="ExitGameBtn">Exit game</button>
    </div>
    <div class="TopSectionMiddle ShowGameLogo"></div>
    <div class="TopSectionRightSide"><div class="BackToGame"><button class="BackToGameBtn"></button></div></div>
  </div>
  <div><div class="ToolbarContainer LocationBottom"><div class="Toolbar"><div><button class="ToolbarButton Achievements"></button></div><div><button class="ToolbarButton Notes"></button></div><div><button class="ToolbarButton"></button></div></div></div></div>
</div>`;

const COLOR = { accent: "#e08040", ink: "#111111" };

// A window of the overlay as Steam's popup manager lists it.
function floating(name, html = "") {
    const w = page(html);
    w.name = name;
    return w;
}

function overlay({ language = "english", minutes = 86, forever = 30048, playtime, popups = [], shown = new Set(), mode = "game", html = OVERLAY, instance } = {}) {
    const w = page(html, { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });
    const start = Math.floor(Date.now() / 1000) - minutes * 60 - 5;
    const asked = [];
    const manager = {
        created: new Set(),
        GetPopups: () => popups.map(p => ({ window: p })).values(),
        AddPopupCreatedCallback(fn) { this.created.add(fn); return { Unregister: () => this.created.delete(fn) }; },
    };
    Object.defineProperty(w, "opener", { value: {
        SteamUIStore: { WindowStore: { GetWindowInstanceFromWindow: win => win === w ? (instance === undefined ? {
            params: { appid: 292030, browserInfo: { m_unPID: 77 } },
            DesktopOverlay: { time_session_start: start, playtime_forever: 1, BWindowVisible: name => shown.has(name) },
        } : instance) : null } },
        g_PopupManager: manager,
        SteamClient: { Apps: { GetPlaytime: playtime || (id => { asked.push(id); return Promise.resolve({ nPlaytimeForever: forever, rtLastTimePlayed: start }); }) } },
    } });
    w.LumenGameColor = {
        enabled: () => mode === "game",
        forApp: id => Promise.resolve(id === 292030 ? COLOR : null),
        applied: [],
        apply(c) { this.applied.push(c); },
    };
    load(w, "js/overlay.js");
    return { w, asked, manager, popups, text: () => [...w.document.querySelectorAll(".lumen-overlay-stat")].map(e => [...e.children].map(c => c.textContent)) };
}

test("overlay: session and play time stand next to Steam's clock", async () => {
    const { w, asked, text } = overlay();
    await tick(60);
    assert.deepEqual(text(), [["This session", "1 h 26 min"], ["Play time", "500.8 h"]]);
    assert.deepEqual(asked, [292030]);
    assert.equal(w.document.querySelector(".TimeStats > div").dataset.lumenLabel, "Time");
    assert.ok(w.document.querySelector(".TopSection").hasAttribute("data-lumen-overlay"));
});

test("overlay: German labels and numbers, short times in minutes", async () => {
    const long = overlay({ language: "german" });
    const short = overlay({ language: "german", minutes: 0, forever: 45 });
    await tick(60);
    assert.deepEqual(long.text(), [["Diese Sitzung", "1 Std. 26 Min."], ["Spielzeit", "500,8 Std."]]);
    assert.equal(long.w.document.querySelector(".TimeStats > div").dataset.lumenLabel, "Uhrzeit");
    assert.deepEqual(short.text().map(s => s[1]), ["0 Min.", "45 Min."]);
});

test("overlay: Steam's own session line stays when there is no data", async () => {
    const none = overlay({ instance: null });
    await tick(60);
    assert.equal(none.text().length, 0);
    assert.ok(!none.w.document.querySelector(".TopSection").hasAttribute("data-lumen-overlay"));
});

test("overlay: a failing play time call falls back to what Steam already knows", async () => {
    const { text } = overlay({ playtime: () => Promise.reject(new Error("busy")) });
    await tick(60);
    assert.deepEqual(text(), [["This session", "1 h 26 min"], ["Play time", "1 min"]]);
});

test("overlay: comes back once when Steam rebuilds the top area", async () => {
    const { w, text } = overlay();
    await tick(60);
    const wrapper = w.document.querySelector(".Wrapper");
    wrapper.remove();
    await tick(40);
    w.document.body.insertAdjacentHTML("beforeend", OVERLAY);
    await tick(80);
    assert.equal(text().length, 2);
    assert.equal(w.document.querySelector(".TimeStats > div").dataset.lumenLabel, "Time");
});

test("overlay: its own changes do not wake it again", async () => {
    const { w } = overlay();
    await tick(80);
    let changes = 0;
    new w.MutationObserver(list => { changes += list.length; }).observe(w.document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    w.document.querySelector(".ToolbarButton").classList.add("Toggled");
    await tick(120);
    assert.equal(changes, 1);
});

test("overlay: the Game accent colors the bar and the floating windows", async () => {
    const popup = floating("Achievements_1_uid77");
    const { w } = overlay({ popups: [popup] });
    await tick(60);
    assert.deepEqual(w.LumenGameColor.applied.at(-1), COLOR);
    assert.equal(popup.document.documentElement.style.getPropertyValue("--lumen-accent-preset"), "#e08040");
    assert.equal(popup.document.documentElement.style.getPropertyValue("--lumen-on-accent"), "#111111");
});

test("overlay: another accent is left alone, closed windows do no harm", async () => {
    const popup = floating("Achievements_1_uid77");
    const fixed = overlay({ popups: [popup], mode: "" });
    const broken = overlay({ popups: [{ name: "Notes_1_uid77", get document() { throw new Error("closed"); } }, null] });
    await tick(60);
    assert.equal(popup.document.documentElement.style.getPropertyValue("--lumen-accent-preset"), "");
    assert.equal(fixed.w.LumenGameColor.applied.length, 0);
    assert.equal(broken.text().length, 2);
});

test("overlay: the button of an open window is marked, until it closes", async () => {
    const shown = new Set(["Achievements"]);
    const { w } = overlay({ shown });
    await tick(60);
    const pressed = () => [...w.document.querySelectorAll(".ToolbarButton")].map(b => b.getAttribute("aria-pressed"));
    assert.deepEqual(pressed(), ["true", null, null]);
    shown.clear();
    shown.add("Notes");
    w.document.querySelector(".ToolbarButton").classList.add("x");   // Steam changes the button's class
    await tick(60);
    assert.deepEqual(pressed(), [null, "true", null]);
});

test("overlay: marks the windows of its own game, also those that open later", async () => {
    const mine = floating("friendslist_uid77");
    const desktop = floating("friendslist_uid0");
    const other = floating("Achievements_1_uid177");
    const o = overlay({ popups: [mine, desktop, other], mode: "" });
    const marked = w => w.document.documentElement.hasAttribute("data-lumen-overlay-window");
    await tick(60);
    assert.deepEqual([mine, desktop, other, o.w].map(marked), [true, false, false, false]);
    const chat = floating("chat_ChatWindow_1_uid77");
    o.popups.push(chat);
    o.manager.created.forEach(fn => fn());
    await tick(30);
    assert.ok(marked(chat));
});

test("overlay: lets go of Steam's popup manager when the game ends", async () => {
    const o = overlay();
    await tick(60);
    assert.equal(o.manager.created.size, 1);
    o.w.dispatchEvent(new o.w.Event("pagehide"));
    assert.equal(o.manager.created.size, 0);
});
