const { test } = require("node:test");
const assert = require("node:assert/strict");
const { page, load, tick } = require("./helpers");

// A trimmed stand-in for Steam's chat UIStore, as js/friends-chat.js uses it.
function steam() {
    const calls = [];
    const set = () => ({ tabs: [], get tabCount() { return this.tabs.length; }, ActivateTab(t) { calls.push("activate " + t.GetUniqueID()); } });
    const popups = new Map();
    const d = {
        browser_context: { id: "main" },
        default_tabset: set(),
        single: false,
        IsFriendsListSingleWindow() { return this.single; },
        SetFriendsListSingleWindowMode(v) { this.single = v; },
        GetPopupForTabSet: s => popups.get(s),
        responsive_window_state: { SetActiveView() {} },
    };
    const orig = function (context, id) { calls.push("steam " + id); };
    const u = {
        GetRootChatPerContextData: () => d,
        GetPerContextChatData: c => (c === d.browser_context ? d : {}),
        GetTabSetByUniqueID(data, id) {
            const tab = d.default_tabset.tabs.find(t => t.GetUniqueID() === id);
            return tab ? { tabSet: d.default_tabset, tab } : null;
        },
        CreateNewTabFromUniqueID(s, id) {
            const tab = { GetUniqueID: () => id };
            s.tabs.push(tab);
            return tab;
        },
        ShowAndOrActivateTabByID: orig,
        CloseTab(c, tab) { const t = d.default_tabset.tabs; t.splice(t.indexOf(tab), 1); },
        ConvertDefaultTabSetToPopup() { popups.set(d.default_tabset, {}); calls.push("popout single=" + d.single); },
        SerializePopupState() {},
    };
    return { u, d, calls, popups, orig };
}

async function main({ s = steam(), lang = "english", mounted = true } = {}) {
    const w = page('<div id="lumen-friends-dock"><div class="lumen-dock-tree"></div></div>', { url: "https://steamloopback.host/index.html?LANGUAGE=" + lang });
    w.document.title = "Steam";
    Object.defineProperty(w, "opener", { value: { __lumenFriendsDockMounted: mounted, g_FriendsUIApp: { m_UIStore: s.u } } });
    w.__lumenFriendsChatOptions = { timeout: 50 };
    load(w, "js/friends-chat.js");
    await w.__lumenFriendsChat.ready;
    const q = x => w.document.querySelector(x);
    const classes = w.document.documentElement.classList;
    const open = (id, activate) => s.u.ShowAndOrActivateTabByID(s.d.browser_context, id, activate);
    return { w, s, q, classes, open };
}

test("a chat for the main window opens in the panel, not in a window", async () => {
    const { s, classes, open } = await main();
    open("friend-1");
    assert.equal(s.d.single, true);
    assert.equal(s.d.default_tabset.tabCount, 1);
    assert.deepEqual(s.calls, []);
    assert.ok(classes.contains("lumen-chat-open"));
    assert.ok(!classes.contains("lumen-chat-min"));
});

test("opening the same chat again activates its tab", async () => {
    const { s, open } = await main();
    open("friend-1");
    open("friend-1");
    assert.equal(s.d.default_tabset.tabCount, 1);
    assert.deepEqual(s.calls, ["activate friend-1"]);
});

test("other windows keep Steam's own behaviour", async () => {
    const { s } = await main();
    s.u.ShowAndOrActivateTabByID({ id: "other" }, "friend-1");
    assert.deepEqual(s.calls, ["steam friend-1"]);
    assert.equal(s.d.single, false);
});

test("while a chat window is popped out, new chats go there", async () => {
    const { s, open } = await main();
    s.popups.set(s.d.default_tabset, {});
    open("friend-2");
    assert.deepEqual(s.calls, ["steam friend-2"]);
    assert.equal(s.d.single, false);
});

test("an incoming message opens the panel minimized; opening a chat unfolds it", async () => {
    const { classes, open } = await main();
    open("friend-1", false);
    assert.ok(classes.contains("lumen-chat-min"));
    open("friend-1", true);
    assert.ok(!classes.contains("lumen-chat-min"));
});

test("the minimize button folds the panel and back", async () => {
    const { q, classes, open } = await main();
    open("friend-1");
    q(".lumen-chat-minimize").click();
    assert.ok(classes.contains("lumen-chat-min"));
    q(".lumen-chat-minimize").click();
    assert.ok(!classes.contains("lumen-chat-min"));
});

test("close closes every tab and leaves single-window mode", async () => {
    const { s, q, classes, open } = await main();
    open("friend-1");
    open("friend-2");
    q(".lumen-chat-close").click();
    assert.equal(s.d.default_tabset.tabCount, 0);
    assert.equal(s.d.single, false);
    assert.ok(!classes.contains("lumen-chat-open"));
});

test("closing the last tab in Steam's own tab bar puts the panel away", async () => {
    const { s, q, classes, open } = await main();
    open("friend-1");
    s.d.default_tabset.tabs.length = 0;
    q(".lumen-dock-tree").append(q(".lumen-dock-tree").ownerDocument.createElement("div"));
    await tick(50);
    assert.ok(!classes.contains("lumen-chat-open"));
    assert.equal(s.d.single, false);
});

test("pop out moves the tabs into Steam's chat window and keeps the title", async () => {
    const s = steam();
    const { w, q, classes, open } = await main({ s });
    const convert = s.u.ConvertDefaultTabSetToPopup;
    s.u.ConvertDefaultTabSetToPopup = c => { w.document.title = "Friends List"; convert(c); };
    open("friend-1");
    q(".lumen-chat-popout").click();
    assert.deepEqual(s.calls, ["popout single=false"]);
    assert.equal(w.document.title, "Steam");
    assert.ok(!classes.contains("lumen-chat-open"));
});

test("button labels follow Steam's language", async () => {
    const { q } = await main({ lang: "german" });
    assert.equal(q(".lumen-chat-close").getAttribute("aria-label"), "Chat schließen");
});

test("leaving the window gives Steam its own function back", async () => {
    const { w, s } = await main();
    w.dispatchEvent(new w.Event("pagehide"));
    assert.equal(s.u.ShowAndOrActivateTabByID, s.orig);
});

test("without the column nothing is touched", async () => {
    const { s, q } = await main({ mounted: false });
    assert.equal(s.u.ShowAndOrActivateTabByID, s.orig);
    assert.equal(q(".lumen-chat-controls"), null);
});

test("Steam internals that changed leave chats as they were", async () => {
    const s = steam();
    delete s.u.CreateNewTabFromUniqueID;
    const { q } = await main({ s });
    assert.equal(s.u.ShowAndOrActivateTabByID, s.orig);
    assert.equal(q(".lumen-chat-controls"), null);
});

test("the active tab is marked, and the mark follows a switch", async () => {
    const { w, s, q, open } = await main();
    const set = s.d.default_tabset;
    const tree = q(".lumen-dock-tree");
    open("friend-1");
    open("friend-2");
    const tabs = ["one", "two"].map(name => {
        const tab = w.document.createElement("div");
        tab.className = "ChatTab " + name;
        tree.append(tab);
        return tab;
    });
    set.activeTab = set.tabs[1];
    await tick(50);
    assert.deepEqual(tabs.map(t => t.hasAttribute("data-lumen-active")), [false, true]);
    set.activeTab = set.tabs[0];
    tabs[0].classList.add("switched");   // Steam re-renders by changing classes
    await tick(50);
    assert.deepEqual(tabs.map(t => t.hasAttribute("data-lumen-active")), [true, false]);
});
