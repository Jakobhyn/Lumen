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
    assert.strictEqual(s.mounts[0].target, w.document.getElementById("lumen-friends-dock"));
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

test("toggle closes and opens the column and remembers it", async () => {
    const s = steam();
    const w = main({}, s);
    await w.__lumenFriendsDock.start();
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), true);
    assert.strictEqual(w.__lumenFriendsDock.toggle(), false);
    assert.strictEqual(w.document.documentElement.classList.contains("lumen-dock-on"), false);
    assert.strictEqual(w.document.getElementById("lumen-friends-dock").hidden, true);
    assert.strictEqual(w.localStorage.getItem("lumen-friends-dock"), "closed");
    assert.strictEqual(w.__lumenFriendsDock.toggle(), true);
    assert.ok(w.document.documentElement.classList.contains("lumen-dock-on"));
});

test("a column closed last time stays closed after a restart", async () => {
    const s = steam();
    const w = page("", { url: URL_MAIN });
    w.localStorage.setItem("lumen-friends-dock", "closed");
    Object.defineProperty(w, "opener", { value: s.opener });
    load(w, "js/friends-dock.js");
    await w.__lumenFriendsDock.start();
    assert.strictEqual(w.__lumenFriendsDock.isOpen(), false);
    assert.strictEqual(w.document.documentElement.classList.contains("lumen-dock-on"), false);
});

test("Steam's own Friends button opens and closes the column once it is mounted", async () => {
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
