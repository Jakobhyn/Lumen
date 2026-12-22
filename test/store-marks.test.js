const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { page, load, tick } = require("./helpers");
const { Patches } = require("../skin.json");

const is = (w, sel) => w.document.querySelector(sel).getAttribute("data-lumen-is");
const MENU = `<div data-featuretarget="store-menu-v7"><div id="open">
    <a id="row"><div><img></div><div>Game</div></a>
    <a id="tile"><img><div><div>Action</div></div></a>
    <a id="icon"><span><svg></svg></span><span>VR</span></a>
    <a id="more">All tags <svg></svg></a>
    <div id="chips"><a id="chip" href="https://store.steampowered.com/tags/en/Puzzle">Puzzle</a></div>
</div></div>`;

test("marks the pieces of the store menu by what they hold", () => {
    const w = page(MENU);
    load(w, "store/marks.js");
    assert.equal(is(w, "#row"), "row pic");
    assert.equal(is(w, "#tile"), "tile pic");
    assert.equal(is(w, "#tile > div"), "label");
    assert.equal(is(w, "#icon"), "icon");
    assert.equal(is(w, "#more"), "more");
    assert.equal(is(w, "#chips"), "tags");
    assert.equal(is(w, "#chip"), "text");
});

test("marks a menu that opens later, and drops a mark that no longer fits", async () => {
    const w = page('<div data-featuretarget="store-menu-v7"></div>');
    load(w, "store/marks.js");
    w.document.querySelector("[data-featuretarget]").innerHTML = '<a id="a"><img></a>';
    await tick();
    assert.equal(is(w, "#a"), "tile pic");
    w.document.querySelector("#a img").remove();
    await tick();
    assert.equal(is(w, "#a"), "text");
    w.document.querySelector("#a").replaceWith(w.document.createElement("div"));
    await tick();
    assert.equal(w.document.querySelector("[data-lumen-is]"), null);
});

test("marks an area that Steam adds to the page later", async () => {
    const w = page("<main></main>");
    load(w, "store/marks.js");
    w.document.querySelector("main").innerHTML = '<div id="StoreTemplate"><table><tbody><tr id="r"><td><a href="/app/10/">1</a></td></tr></tbody></table></div>';
    await tick();
    assert.equal(is(w, "#r"), "rank");
});

test("changes outside the marked areas cost no search", async () => {
    const w = page(`${MENU}<main></main>`);
    load(w, "store/marks.js");
    let searches = 0;
    const menu = w.document.querySelector("[data-featuretarget]");
    const search = menu.querySelectorAll.bind(menu);
    menu.querySelectorAll = sel => { searches++; return search(sel); };
    w.document.querySelector("main").innerHTML = "<p><b>capsule</b></p>";
    await tick();
    assert.equal(searches, 0);
    menu.append(w.document.createElement("a"));
    await tick();
    assert.ok(searches > 0);
});

test("loads before the recolor script, which would otherwise paint unmarked cards", () => {
    const scripts = Patches.filter(p => new RegExp(p.MatchRegexString).test("https://store.steampowered.com/")).map(p => p.TargetJs);
    assert.ok(scripts.includes("store/marks.js"));
    assert.ok(scripts.indexOf("store/marks.js") < scripts.indexOf("store/recolor.js"));
});

test("every mark the page styles use is one the script sets", () => {
    const set = new Set([...fs.readFileSync(path.join(__dirname, "../store/marks.js"), "utf8").matchAll(/^ {12}"?([\w-]+)"?: /gm)].map(m => m[1]));
    for (const file of ["webkit.css", "store/browse.css", "store/wishlist.css"]) {
        for (const [, name] of fs.readFileSync(path.join(__dirname, "..", file), "utf8").matchAll(/data-lumen-is~="([\w-]+)"/g)) assert.ok(set.has(name), `${file}: ${name}`);
    }
});
