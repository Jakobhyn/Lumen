// js/friends-dock-hide.js: with the column on, Steam's own Friends List window closes itself.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

function friendsWindow({ setting = true, mounted = false, timeout = 80, name = "friendslist_uid0" } = {}) {
    const w = page("", { url: "https://steamloopback.host/index.html?LANGUAGE=english", vars: setting ? { "--lumen-dock-w": "320px" } : {} });
    w.name = name;
    const opener = { __lumenFriendsDockMounted: mounted };
    Object.defineProperty(w, "opener", { value: opener });
    let closed = 0;
    w.close = () => { closed++; };
    w.__lumenFriendsDockHideTimeout = timeout;
    load(w, "js/friends-dock-hide.js");
    return { w, opener, closed: () => closed };
}

test("closes the window once the column is mounted", async () => {
    const f = friendsWindow({ mounted: true });
    await tick(30);
    assert.strictEqual(f.closed(), 1);
});

test("waits for the column and closes when it arrives", async () => {
    const f = friendsWindow({ mounted: false, timeout: 500 });
    await tick(30);
    assert.strictEqual(f.closed(), 0);
    f.opener.__lumenFriendsDockMounted = true;
    await tick(400);
    assert.strictEqual(f.closed(), 1);
});

test("stays open if the column never arrives", async () => {
    const f = friendsWindow({ mounted: false, timeout: 60 });
    await tick(200);
    assert.strictEqual(f.closed(), 0);
});

test("stays open when the setting is Window", async () => {
    const f = friendsWindow({ setting: false, mounted: true });
    await tick(30);
    assert.strictEqual(f.closed(), 0);
});

test("leaves the friends list of the in-game overlay alone", async () => {
    // Steam names its windows after the game's overlay process; 0 is the desktop.
    const f = friendsWindow({ mounted: true, name: "friendslist_uid25464" });
    await tick(30);
    assert.strictEqual(f.closed(), 0);
});
