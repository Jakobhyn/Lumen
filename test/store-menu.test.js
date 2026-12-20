const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { page } = require("./helpers");
const { Patches } = require("../skin.json");

test("store patches match only the intended host", () => {
    const scripts = url => Patches.filter(p => new RegExp(p.MatchRegexString).test(url)).map(p => p.TargetJs);
    for (const script of ["store/hover.js", "shared/dash.js", "shared/game-color.js"]) {
        assert.ok(scripts("https://store.steampowered.com/app/4000/").includes(script));
        assert.ok(!scripts("https://storeXsteampoweredYcom/app/4000/").includes(script));
    }
});

test("store menu reserves space until the real navigation replaces the placeholder", () => {
    const w = page('<div class="StoreMenuLoadingPlaceholder" data-featuretarget="store-menu-v7"><div class="PlaceholderInner"></div></div>');
    const style = w.document.createElement("style");
    style.textContent = fs.readFileSync(path.join(__dirname, "../webkit.css"), "utf8");
    w.document.head.append(style);
    const menu = w.document.querySelector("[data-featuretarget]");
    const placeholder = menu.firstElementChild;
    assert.equal(w.getComputedStyle(placeholder).display, "block");
    assert.equal(w.getComputedStyle(placeholder).boxShadow, "none");
    menu.removeAttribute("class");
    menu.insertAdjacentHTML("beforeend", "<div><nav></nav></div>");
    assert.equal(w.getComputedStyle(placeholder).display, "none");
    assert.equal(w.getComputedStyle(menu.lastElementChild).display, "block");
});
