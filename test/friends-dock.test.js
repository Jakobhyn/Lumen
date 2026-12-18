// js/friends-dock.js: Steam's friends list in a column on the right of the main window.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const URL_MAIN = "https://steamloopback.host/index.html?LANGUAGE=english";

// A Steam whose webpack has one module with the friends mount function and a decoy.
function steam({ ready = true, withMount = true } = {}) {
    const mounts = [];
    const hooks = {};
    function mountFriends(friends, chats, target) { mounts.push({ friends, chats, target }); if (hooks.onMount) hooks.onMount(); const s = "elTarget"; return s; }
    const modules = {
        1: function other() { return "nothing here"; },
        2: function friendsModule() { return "PopupFriendsListDimensions elTarget"; },
    };
    const exportsById = {
        1: {},
        2: {
            Window: class { render() {} },                 // has a render: not the mount function
            twoArgs(a, b) { return "elTarget" + a + b; },   // wrong length
            wE: mountFriends,
        },
    };
    const req = id => exportsById[id];
    req.m = withMount ? modules : { 1: modules[1] };
    const app = { m_bReadyToRender: ready, m_FriendStore: { name: "friends" }, m_ChatStore: { name: "chats" } };
    return {
        mounts,
        hooks,
        opener: {
            webpackChunksteamui: { push: ([, , cb]) => cb(req) },
            g_FriendsUIApp: app,
        },
    };
}

function main(options, { opener } = steam(options)) {
    const w = page("", { url: URL_MAIN });
    w.document.title = "Steam";
    Object.defineProperty(w, "opener", { value: opener });
    if (options && options.timeout) w.__lumenFriendsDockOptions = { timeout: options.timeout };
    load(w, "js/friends-dock.js");
    return w;
}

test("findMount picks the three-argument export that mentions elTarget", () => {
    const { opener, mounts } = steam();
    const w = main({}, { opener });
    let req;
    opener.webpackChunksteamui.push([[1], {}, r => { req = r; }]);
    const found = w.__lumenFriendsDock.findMount(req);
    assert.strictEqual(typeof found, "function");
    found("a", "b", "c");
    assert.strictEqual(mounts.length, 1);
});

test("findMount returns null when Steam has no such module", () => {
    const { opener } = steam({ withMount: false });
    const w = main({}, { opener });
    let req;
    opener.webpackChunksteamui.push([[1], {}, r => { req = r; }]);
    assert.strictEqual(w.__lumenFriendsDock.findMount(req), null);
});

test("start mounts Steam's tree with both stores into one Lumen div and turns the dock on", async () => {
    const s = steam();
    const w = main({}, s);
    assert.strictEqual(await w.__lumenFriendsDock.start(), true);
    assert.strictEqual(s.mounts.length, 1);
    assert.deepStrictEqual(s.mounts[0].friends, { name: "friends" });
    assert.deepStrictEqual(s.mounts[0].chats, { name: "chats" });
    assert.strictEqual(s.mounts[0].target, w.document.querySelector("#lumen-friends-dock > .lumen-dock-tree"));
    assert.ok(w.document.documentElement.classList.contains("lumen-dock-on"));
});

test("starting twice leaves one dock and one mount", async () => {
    const s = steam();
    const w = main({}, s);
    await w.__lumenFriendsDock.start();
    await w.__lumenFriendsDock.start();
    assert.strictEqual(w.document.querySelectorAll("#lumen-friends-dock").length, 1);
    assert.strictEqual(s.mounts.length, 1);
});

test("without Steam's module the page is left alone", async () => {
    const w = main({ withMount: false });
    assert.strictEqual(await w.__lumenFriendsDock.start(), false);
    assert.strictEqual(w.document.getElementById("lumen-friends-dock"), null);
    assert.strictEqual(w.document.documentElement.classList.contains("lumen-dock-on"), false);
});

test("without a Steam context at all nothing throws", async () => {
    const w = page("", { url: URL_MAIN });
    load(w, "js/friends-dock.js");
    assert.strictEqual(await w.__lumenFriendsDock.start(), false);
});

test("stores that never get ready end in false after the timeout", async () => {
    const w = main({ ready: false, timeout: 60 });
    assert.strictEqual(await w.__lumenFriendsDock.start(), false);
    assert.strictEqual(w.document.getElementById("lumen-friends-dock"), null);
});

test("the window keeps its title, also when Steam renames it later", async () => {
    const s = steam();
    const w = main({}, s);
    await w.__lumenFriendsDock.start();
    w.document.title = "Friends List";
    await tick(30);
    assert.strictEqual(w.document.title, "Steam");
});

test("the mount that renames the title is undone right away", async () => {
    const s = steam();
    const w = main({}, s);
    s.hooks.onMount = () => { w.document.title = "Friends List"; };
    await w.__lumenFriendsDock.start();
    await tick(20);
    assert.strictEqual(w.document.title, "Steam");
});

test("toggle folds the column to the pictures and back, and remembers it", async () => {
    const s = steam();
    const w = main({}, s);
    await w.__lumenFriendsDock.start();
    const html = w.document.documentElement;
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), true);
    assert.strictEqual(html.classList.contains("lumen-dock-collapsed"), false);
    assert.strictEqual(w.__lumenFriendsDock.toggle(), false);
    assert.ok(html.classList.contains("lumen-dock-collapsed"));
    assert.ok(html.classList.contains("lumen-dock-on"), "the column stays, only narrower");
    assert.strictEqual(w.document.getElementById("lumen-friends-dock").hidden, false);
    assert.strictEqual(w.localStorage.getItem("lumen-friends-dock"), "collapsed");
    assert.strictEqual(w.__lumenFriendsDock.toggle(), true);
    assert.strictEqual(html.classList.contains("lumen-dock-collapsed"), false);
});

test("the fold button says what it does, in Steam's language", async () => {
    const w = main({});
    await w.__lumenFriendsDock.start();
    const button = w.document.querySelector("#lumen-friends-dock > .lumen-dock-toggle");
    assert.strictEqual(button.getAttribute("aria-expanded"), "true");
    assert.strictEqual(button.getAttribute("aria-label"), "Fold friends");
    button.click();
    assert.strictEqual(button.getAttribute("aria-expanded"), "false");
    assert.strictEqual(button.getAttribute("aria-label"), "Unfold friends");
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), false);
});

test("in German the fold button speaks German", async () => {
    const s = steam();
    const w = page("", { url: "https://steamloopback.host/index.html?LANGUAGE=german" });
    Object.defineProperty(w, "opener", { value: s.opener });
    load(w, "js/friends-dock.js");
    await w.__lumenFriendsDock.start();
    assert.strictEqual(w.document.querySelector(".lumen-dock-toggle").getAttribute("aria-label"), "Freunde einklappen");
});

test("a column folded last time stays folded after a restart", async () => {
    const s = steam();
    const w = page("", { url: URL_MAIN });
    w.localStorage.setItem("lumen-friends-dock", "collapsed");
    Object.defineProperty(w, "opener", { value: s.opener });
    load(w, "js/friends-dock.js");
    await w.__lumenFriendsDock.start();
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), false);
    assert.ok(w.document.documentElement.classList.contains("lumen-dock-collapsed"));
});

test("Steam's own Friends button folds and unfolds the column once it is mounted", async () => {
    const s = steam();
    const w = main({}, s);
    w.document.body.insertAdjacentHTML("beforeend", '<div class="BottomBar"><div class="FriendsButton"></div></div>');
    let reached = false;
    w.document.querySelector(".BottomBar").addEventListener("click", () => { reached = true; });
    await w.__lumenFriendsDock.start();
    w.document.querySelector(".FriendsButton").click();
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), false);
    assert.strictEqual(reached, false, "Steam's own handler is not reached");
});

test("before the column is mounted Steam's Friends button is left alone", () => {
    const w = main({ withMount: false });
    w.document.body.insertAdjacentHTML("beforeend", '<div class="BottomBar"><div class="FriendsButton"></div></div>');
    let reached = false;
    w.document.querySelector(".BottomBar").addEventListener("click", () => { reached = true; });
    w.document.querySelector(".FriendsButton").click();
    assert.strictEqual(reached, true);
});

test("a mount that throws leaves nothing behind, not even a title guard", async () => {
    const s = steam();
    const w = main({}, s);
    s.hooks.onMount = () => { w.document.title = "Friends List"; throw new Error("Steam changed"); };
    assert.strictEqual(await w.__lumenFriendsDock.start(), false);
    assert.strictEqual(w.document.getElementById("lumen-friends-dock"), null);
    assert.strictEqual(w.document.documentElement.classList.contains("lumen-dock-on"), false);
    assert.strictEqual(w.document.title, "Steam");
    w.document.title = "Other";
    await tick(20);
    assert.strictEqual(w.document.title, "Other", "no observer is left behind");
});

test("toggle does nothing while there is no column", () => {
    const w = main({ withMount: false });
    assert.strictEqual(w.__lumenFriendsDock.toggle(), true);
    assert.strictEqual(w.localStorage.getItem("lumen-friends-dock"), null);
});

test("the folded column's group labels come in Steam's language", async () => {
    const en = main({});
    await en.__lumenFriendsDock.start();
    const host = en.document.getElementById("lumen-friends-dock");
    assert.strictEqual(host.style.getPropertyValue("--lumen-dock-l-playing"), '"Playing"');
    assert.strictEqual(host.style.getPropertyValue("--lumen-dock-l-online"), '"Online"');
    assert.strictEqual(host.style.getPropertyValue("--lumen-dock-l-offline"), '"Offline"');
    const s = steam();
    const de = page("", { url: "https://steamloopback.host/index.html?LANGUAGE=german" });
    Object.defineProperty(de, "opener", { value: s.opener });
    load(de, "js/friends-dock.js");
    await de.__lumenFriendsDock.start();
    assert.strictEqual(de.document.getElementById("lumen-friends-dock").style.getPropertyValue("--lumen-dock-l-playing"), '"Spielt"');
});

test("the mount tells Steam's shared context that the column is there", async () => {
    const s = steam();
    const w = main({}, s);
    assert.notStrictEqual(s.opener.__lumenFriendsDockMounted, true);
    await w.__lumenFriendsDock.start();
    assert.strictEqual(s.opener.__lumenFriendsDockMounted, true);
});

test("folding and unfolding marks the window as moving for a moment, the first show does not", async () => {
    const w = main({});
    await w.__lumenFriendsDock.start();
    const html = w.document.documentElement;
    assert.strictEqual(html.classList.contains("lumen-dock-moving"), false);
    w.__lumenFriendsDock.toggle();
    assert.ok(html.classList.contains("lumen-dock-moving"));
    await tick(400);
    assert.strictEqual(html.classList.contains("lumen-dock-moving"), false);
});

// Newer Steam builds ship native ES modules instead of webpack: the chunk is found among the
// resources the shared context loaded, and imported inside that context.
function esmSteam({ withMount = true } = {}) {
    const mounts = [];
    function mountFriends(friends, chats, target) { mounts.push({ friends, chats, target }); const s = "elTarget"; return s; }
    const chunks = {
        "https://steamloopback.host/chunk~aaa.js?contenthash=1": "export const x = 1;",
        "https://steamloopback.host/chunk~bbb.js?contenthash=2": withMount ? "PopupFriendsListDimensions elTarget" : "nothing",
    };
    const names = [...Object.keys(chunks), "https://steamloopback.host/css/chunk~c.css?contenthash=3"];
    const opener = {
        g_FriendsUIApp: { m_bReadyToRender: true, m_FriendStore: { name: "friends" }, m_ChatStore: { name: "chats" } },
        performance: { getEntriesByType: () => names.map(name => ({ name })) },
        eval: () => async url => (url.includes("bbb") ? { Window: class { render() {} }, other() {}, mountFriends } : {}),
    };
    return { mounts, opener, chunks };
}

function esmMain(options) {
    const s = esmSteam(options);
    const w = page("", { url: URL_MAIN });
    w.document.title = "Steam";
    Object.defineProperty(w, "opener", { value: s.opener });
    w.fetch = async url => ({ text: async () => s.chunks[url] || "" });
    load(w, "js/friends-dock.js");
    return { w, s };
}

test("without webpack the mount is found in the ES module chunk and mounted", async () => {
    const { w, s } = esmMain();
    assert.strictEqual(await w.__lumenFriendsDock.start(), true);
    assert.strictEqual(s.mounts.length, 1);
    assert.strictEqual(s.mounts[0].target, w.document.querySelector("#lumen-friends-dock > .lumen-dock-tree"));
});

test("without webpack and without the chunk nothing is added", async () => {
    const { w } = esmMain({ withMount: false });
    assert.strictEqual(await w.__lumenFriendsDock.start(), false);
    assert.strictEqual(w.document.getElementById("lumen-friends-dock"), null);
});

// jsdom lays nothing out: the window and the list's row get their widths here.
function library(w) {
    w.document.body.insertAdjacentHTML("beforeend", '<div id="row"><div class="LeftListSizableContainer" style="width: 17%;"></div></div>');
    const row = w.document.getElementById("row");
    let width = 2219;
    Object.defineProperty(row, "clientWidth", { get: () => width });
    Object.defineProperty(w, "innerWidth", { value: 2343, configurable: true });
    return { list: row.firstChild, resize: v => { width = v; }, held: () => row.firstChild.style.getPropertyValue("--lumen-list-w") };
}

test("the game list keeps its width while the column folds and unfolds", async () => {
    const w = main({});
    await w.__lumenFriendsDock.start();
    const lib = library(w);
    await tick(60);
    assert.strictEqual(lib.held(), "calc((100vw - 124px) * 0.17)");
    assert.ok(lib.list.hasAttribute("data-lumen-list-w"));
    lib.resize(1959);
    w.__lumenFriendsDock.toggle();
    await tick(60);
    assert.strictEqual(lib.held(), "calc((100vw - 124px) * 0.17)", "the same width as before the fold");
});

test("a width the user drags to is taken over as it lies under the pointer", async () => {
    const w = main({});
    await w.__lumenFriendsDock.start();
    const lib = library(w);
    await tick(60);
    lib.resize(1959);
    lib.list.style.width = "22%";
    await tick(60);
    assert.strictEqual(lib.held(), "calc((100vw - 384px) * 0.22)");
});

test("the held width is remembered across a restart", async () => {
    const s = steam();
    const w = main({}, s);
    w.localStorage.setItem("lumen-list-width", JSON.stringify({ pct: 17, offset: 124 }));
    await w.__lumenFriendsDock.start();
    const lib = library(w);
    lib.resize(1959);
    await tick(60);
    assert.strictEqual(lib.held(), "calc((100vw - 124px) * 0.17)");
});
