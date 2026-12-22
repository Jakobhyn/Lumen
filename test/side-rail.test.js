// js/side-rail.js: the navigation rail on the left edge (Navigation: Left rail).
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const HTML = `
<div class="OuterFrame">
  <div class="TopBar">
    <div class="SuperNavMenu"><div class="MenuButton">Store</div></div>
    <div class="SuperNavMenu Selected"><div class="MenuButton">Library</div></div>
    <div class="SuperNavMenu"><div class="MenuButton">Community</div></div>
    <div class="SuperNavMenu"><div class="MenuButton">Yona</div></div>
    <div class="AccountMenu"><img class="avatar" src="https://avatars.example/a.jpg"></div>
  </div>
  <div class="ContentFrame"></div>
  <div class="BottomBarContainer"><div class="FriendsButton"></div></div>
</div>`;

function client(rail = "on", lang = "english") {
    const w = page(HTML, { url: `https://steamloopback.host/index.html?LANGUAGE=${lang}`, vars: rail ? { "--lumen-rail": rail, "--lumen-header": "compact" } : {} });
    const calls = [];
    Object.defineProperty(w, "opener", {
        value: {
            SteamUIStore: { Navigate: p => calls.push(["nav", p]) },
            SteamClient: { URL: { ExecuteSteamURL: u => calls.push(["url", u]) } },
        },
    });
    return { w, calls };
}

const btn = (w, key) => w.document.querySelector(`.lumen-rail__btn[data-key="${key}"]`);

test("builds the rail with Steam's tab labels and marks the active tab", async () => {
    const { w } = client();
    load(w, "js/side-rail.js");
    await tick(30);
    const rail = w.document.querySelector(".OuterFrame > .lumen-rail");
    assert.ok(rail);
    assert.strictEqual(rail.querySelectorAll(".lumen-rail__btn").length, 10);
    assert.strictEqual(btn(w, "store").title, "Store");
    assert.ok(btn(w, "library").classList.contains("is-active"));
    assert.ok(!btn(w, "store").classList.contains("is-active"));
    assert.strictEqual(btn(w, "profile").querySelector("img").src, "https://avatars.example/a.jpg");
});

test("tab buttons click Steam's tabs; the others navigate or open Steam's windows", async () => {
    const { w, calls } = client();
    let clicked = "";
    w.document.querySelectorAll(".SuperNavMenu .MenuButton").forEach(b => b.addEventListener("click", () => { clicked = b.textContent; }));
    let friends = false;
    w.document.querySelector(".FriendsButton").addEventListener("click", () => { friends = true; });
    load(w, "js/side-rail.js");
    await tick(30);
    btn(w, "community").click();
    assert.strictEqual(clicked, "Community");
    btn(w, "downloads").click();
    btn(w, "settings").click();
    btn(w, "friends").click();
    assert.deepStrictEqual(calls, [["nav", "/library/downloads"], ["url", "steam://open/settings"]]);
    assert.ok(friends);
});

test("German labels for the bottom buttons", async () => {
    const { w } = client("on", "german");
    load(w, "js/side-rail.js");
    await tick(30);
    assert.strictEqual(btn(w, "settings").title, "Einstellungen");
    assert.strictEqual(btn(w, "friends").getAttribute("aria-label"), "Freunde & Chat");
});

test("no rail while the setting is off", async () => {
    const { w } = client(null);
    load(w, "js/side-rail.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-rail"), null);
});

test("rebuilds the rail when Steam re-renders the frame", async () => {
    const { w } = client();
    load(w, "js/side-rail.js");
    await tick(30);
    w.document.querySelector(".lumen-rail").remove();
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-rail").length, 1);
});

test("stays off with the Classic header", async () => {
    const w = page(HTML, { url: "https://steamloopback.host/index.html?LANGUAGE=english", vars: { "--lumen-rail": "on" } });
    load(w, "js/side-rail.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-rail"), null);
    assert.ok(!w.document.documentElement.classList.contains("lumen-rail-on"));
});

test("Start opens the start page and the other buttons leave it", async () => {
    const { w } = client();
    const log = [];
    w.LumenStart = { toggle: () => log.push("toggle"), close: () => log.push("close") };
    w.LumenSettings = { close: () => log.push("settings-close") };
    load(w, "js/side-rail.js");
    await tick(30);
    assert.strictEqual(btn(w, "start").title, "Start");
    btn(w, "start").click();
    btn(w, "downloads").click();
    assert.deepStrictEqual(log, ["settings-close", "toggle", "close", "settings-close"]);
});

test("Downloads leaves the Lumen settings page, which would cover it", async () => {
    const { w, calls } = client();
    load(w, "js/lumen-settings.js");
    load(w, "js/side-rail.js");
    await tick(30);
    btn(w, "lumen").click();
    assert.ok(w.document.querySelector(".lumen-settings"));
    btn(w, "downloads").click();
    assert.strictEqual(w.document.querySelector(".lumen-settings"), null);
    assert.deepStrictEqual(calls, [["nav", "/library/downloads"]]);
});

// Steam keeps the downloads page in the DOM behind a store page and only hides
// its container.
test("Downloads is marked active only while its page is in front", async () => {
    const { w } = client();
    w.document.querySelector(".ContentFrame").innerHTML = '<div class="LocalContentContainer"><div class="DownloadsPage"></div></div>';
    load(w, "js/side-rail.js");
    await tick(30);
    const active = () => [...w.document.querySelectorAll(".lumen-rail__btn.is-active")].map(b => b.dataset.key);
    assert.deepStrictEqual(active(), ["downloads"]);

    const [store, library] = w.document.querySelectorAll(".SuperNavMenu");
    const local = w.document.querySelector(".LocalContentContainer");
    library.classList.remove("Selected");
    store.classList.add("Selected");
    await tick(30);
    // The container may be hidden after the tab changed, with no other change.
    local.style.display = "none";
    await tick(30);
    assert.deepStrictEqual(active(), ["store"]);

    local.style.display = "";
    await tick(30);
    assert.deepStrictEqual(active(), ["downloads"]);
});

test("while the start page is open, only Start is marked active", async () => {
    const { w } = client();
    load(w, "js/side-rail.js");
    await tick(30);
    const page = w.document.createElement("div");
    page.className = "lumen-start";
    w.document.body.append(page);
    await tick(30);
    assert.ok(btn(w, "start").classList.contains("is-active"));
    assert.ok(!btn(w, "library").classList.contains("is-active"));
});

test("with the friends dock mounted the Friends button opens and closes the dock, not Steam's window", async () => {
    const { w } = client();
    let friends = false;
    let toggled = 0;
    w.document.querySelector(".FriendsButton").addEventListener("click", () => { friends = true; });
    w.document.body.insertAdjacentHTML("beforeend", '<div id="lumen-friends-dock"></div>');
    w.__lumenFriendsDock = { toggle: () => { toggled++; return true; } };
    load(w, "js/side-rail.js");
    await tick(30);
    btn(w, "friends").click();
    assert.strictEqual(toggled, 1);
    assert.strictEqual(friends, false);
});

test("Add a Game forwards the rail pointer position and centres keyboard clicks after resize", () => {
    const { w } = client();
    const bar = w.document.querySelector(".BottomBarContainer");
    bar.innerHTML = '<div class="BottomBar"><button class="AddGameButton"></button></div>';
    const clicks = [];
    bar.addEventListener("click", e => clicks.push([e.clientX, e.clientY, e.screenX, e.screenY]));
    load(w, "js/side-rail.js");
    const plus = btn(w, "add");
    let top = 865;
    plus.getBoundingClientRect = () => ({ left: 9, top, width: 44, height: 44 });
    plus.dispatchEvent(new w.MouseEvent("click", {
        detail: 1, clientX: 32, clientY: 885, screenX: 50, screenY: 985,
    }));
    top = 600;
    plus.click();
    assert.deepStrictEqual(clicks, [[32, 885, 50, 985], [31, 622, 31, 622]]);
    assert.strictEqual(bar.querySelector("button").style.top, "600px");
});
