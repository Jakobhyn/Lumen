// js/control-names.js on trimmed copies of the game page's icon buttons and
// Steam's bottom bar (as the floating bottom bar shows it).
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const playBar = `
<div class="AppDetailsMain"><div class="RightControls"><div class="AppButtonsContainer">
  <div class="MenuButtonContainer"><div class="MenuButton Focusable" aria-label="Manage" tabindex="0" role="button"><svg class="SVGIcon_Settings"></svg></div></div>
  <div class="MenuButton Focusable" tabindex="0" role="button"><div class="DotDotDot"><svg class="InfoIcon"></svg></div></div>
  <div class="MenuButton FavoriteButton Focusable" tabindex="0" role="button"><svg></svg></div>
</div></div></div>`;

const bottomBar = `
<div class="BottomBar">
  <div class="AddGameButton"><div class="Icon"><svg></svg></div><div class="Text">Add a Game</div></div>
  <div class="DownloadStatus"><div class="DownloadStatusContent"><div class="Icon"><svg></svg></div><div class="Queue">Manage Downloads</div></div></div>
  <div class="FriendsButton"><div class="Text">Friends &amp; Chat</div><div class="Icon"><svg></svg></div></div>
</div>`;

function client(language = "english") {
    const w = page(playBar + bottomBar, { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });
    load(w, "js/control-names.js");
    return w;
}

const windowButtons = w => [...w.document.querySelectorAll(".BottomBar .AddGameButton, .BottomBar .DownloadStatus > div, .BottomBar .FriendsButton")];

test("window buttons are reachable by Tab", async () => {
    const w = client();
    await tick(30);
    for (const b of windowButtons(w)) {
        assert.strictEqual(b.tabIndex, 0);
        assert.strictEqual(b.getAttribute("role"), "button");
    }
});

test("Enter and Space press a window button", async () => {
    const w = client();
    await tick(30);
    const add = w.document.querySelector(".BottomBar .AddGameButton");
    let clicks = 0;
    add.addEventListener("click", () => clicks++);
    add.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    add.dispatchEvent(new w.KeyboardEvent("keydown", { key: " ", bubbles: true }));
    add.dispatchEvent(new w.KeyboardEvent("keydown", { key: "a", bubbles: true }));
    assert.strictEqual(clicks, 2);
});

test("window buttons are named by their own text", async () => {
    const w = client();
    await tick(30);
    assert.deepStrictEqual(windowButtons(w).map(b => [b.getAttribute("aria-label"), b.title]), [
        ["Add a Game", "Add a Game"],
        ["Manage Downloads", "Manage Downloads"],
        ["Friends & Chat", "Friends & Chat"],
    ]);
});

test("play bar icons get a name in Steam's language", async () => {
    const w = client("german");
    await tick(30);
    const heart = w.document.querySelector(".FavoriteButton");
    const info = w.document.querySelector(".InfoIcon").closest(".MenuButton");
    assert.strictEqual(heart.getAttribute("aria-label"), "Favorit");
    assert.strictEqual(heart.title, "Favorit");
    assert.strictEqual(info.getAttribute("aria-label"), "Spielinfo");
});

test("a name Steam already gives is kept", async () => {
    const w = client();
    await tick(30);
    const gear = w.document.querySelector(".SVGIcon_Settings").closest(".MenuButton");
    assert.strictEqual(gear.getAttribute("aria-label"), "Manage");
    assert.strictEqual(gear.title, "Manage");
});

test("re-rendered buttons are named again", async () => {
    const w = client();
    await tick(30);
    w.document.querySelector(".BottomBar").outerHTML = bottomBar;
    await tick(30);
    for (const b of windowButtons(w)) {
        assert.strictEqual(b.tabIndex, 0);
        assert.ok(b.getAttribute("aria-label"));
    }
});

test("a key press is handled once after many re-renders", async () => {
    const w = client();
    await tick(30);
    w.document.body.append(w.document.createElement("div"));
    await tick(30);
    const add = w.document.querySelector(".BottomBar .AddGameButton");
    let clicks = 0;
    add.addEventListener("click", () => clicks++);
    add.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    assert.strictEqual(clicks, 1);
});
