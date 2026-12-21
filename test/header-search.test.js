// js/header-search.js on a trimmed copy of the client's main window.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const client = `
<div class="TopBar">
  <div class="SuperNav">
    <div class="SuperNavMenu"><div class="MenuButton">Store</div></div>
    <div class="SuperNavMenu"><div class="MenuButton" id="library-tab">Library</div></div>
  </div>
</div>
<div class="LeftListSizableContainer" id="sidebar"></div>`;

const librarySearch = `
<div class="Container">
  <div class="SearchInput"><input id="lib" placeholder="Search by Name"></div>
  <div class="Filter"><div class="tool-tip-source" id="filter"></div></div>
</div>`;

const opts = { url: "https://steamloopback.host/index.html", vars: { "--lumen-header": "compact" } };

test("adds one search field to the header", async () => {
    const w = page(client + librarySearch.replace("<div class=\"Container\">", "<div class=\"LeftListSizableContainer\"><div class=\"Container\">") + "</div>", opts);
    load(w, "js/header-search.js");
    await tick();
    const fields = w.document.querySelectorAll(".TopBar .lumen-search");
    assert.strictEqual(fields.length, 1);
    assert.strictEqual(fields[0].querySelector("input").placeholder, "Search by Name");
});

test("typing filters through Steam's own library search", async () => {
    const w = page(client, opts);
    w.document.getElementById("sidebar").innerHTML = librarySearch;
    load(w, "js/header-search.js");
    await tick();
    const lib = w.document.getElementById("lib");
    const seen = [];
    lib.addEventListener("input", () => seen.push(lib.value));

    const field = w.document.querySelector(".lumen-search__input");
    field.focus();
    field.value = "hollow";
    field.dispatchEvent(new w.Event("input"));
    await tick();
    assert.strictEqual(lib.value, "hollow");
    assert.deepStrictEqual(seen, ["hollow"]);
});

test("from the store it switches to the library first", async () => {
    const w = page(client, opts);
    load(w, "js/header-search.js");
    await tick();
    // Clicking the Library tab renders the library sidebar, like Steam does.
    w.document.getElementById("library-tab").addEventListener("click", () => {
        w.document.getElementById("sidebar").innerHTML = librarySearch;
    });

    const field = w.document.querySelector(".lumen-search__input");
    field.focus();
    field.value = "sekiro";
    field.dispatchEvent(new w.Event("input"));
    await tick(100);
    assert.strictEqual(w.document.getElementById("lib").value, "sekiro");
});

test("Escape clears the field and the library search", async () => {
    const w = page(client, opts);
    w.document.getElementById("sidebar").innerHTML = librarySearch;
    load(w, "js/header-search.js");
    await tick();
    const field = w.document.querySelector(".lumen-search__input");
    field.focus();
    field.value = "x";
    field.dispatchEvent(new w.Event("input"));
    await tick();
    field.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" }));
    await tick();
    assert.strictEqual(field.value, "");
    assert.strictEqual(w.document.getElementById("lib").value, "");
});

test("Header: Classic adds no search field", async () => {
    const w = page(client, { url: opts.url });
    load(w, "js/header-search.js");
    await tick();
    assert.strictEqual(w.document.querySelector(".lumen-search"), null);
});

test("the field goes away when the Classic header is switched on live", async () => {
    const w = page(client, opts);
    load(w, "js/header-search.js");
    await tick();
    assert.ok(w.document.querySelector(".TopBar .lumen-search"));
    // The settings page removes header-compact.css, which sets this variable.
    w.document.documentElement.style.removeProperty("--lumen-header");
    w.document.head.append(w.document.createElement("link"));
    await tick(50);   // the next frame
    assert.strictEqual(w.document.querySelector(".lumen-search"), null);
});

test("many changes in a row read the styles once, not each time", async () => {
    const w = page(client, opts);
    load(w, "js/header-search.js");
    await tick(50);
    const real = w.getComputedStyle.bind(w);
    let reads = 0;
    w.getComputedStyle = (...args) => { reads++; return real(...args); };
    let frames = 0;
    let counting = true;
    w.requestAnimationFrame(function count() { frames++; if (counting) w.requestAnimationFrame(count); });
    for (let i = 0; i < 20; i++) {
        w.document.getElementById("sidebar").append(w.document.createElement("div"));
        await null;   // lets the observer run after each change
    }
    assert.strictEqual(reads, 0, "nothing is read before the frame");
    await tick(50);
    counting = false;
    assert.ok(reads >= 1 && reads <= frames, `${reads} reads in ${frames} frames`);
});

// Steam's game list takes the focus when its filter changes.
async function typed() {
    const w = page(client, opts);
    w.document.getElementById("sidebar").innerHTML = librarySearch + '<div id="list" tabindex="-1"></div>';
    load(w, "js/header-search.js");
    await tick();
    const list = w.document.getElementById("list");
    w.document.getElementById("lib").addEventListener("input", () => w.setTimeout(() => list.focus(), 10));
    const field = w.document.querySelector(".lumen-search__input");
    field.focus();
    field.value = "w";
    field.dispatchEvent(new w.Event("input"));
    return { w, field, list };
}

test("keeps the focus while you type, though Steam's list grabs it", async () => {
    const { w, field } = await typed();
    await tick(50);
    assert.strictEqual(w.document.activeElement, field);
});

test("clicking away or tabbing out of the search leaves it", async () => {
    for (const leave of [
        w => w.document.body.dispatchEvent(new w.Event("pointerdown", { bubbles: true })),
        w => w.document.querySelector(".lumen-search__input").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Tab" })),
    ]) {
        const { w, list } = await typed();
        leave(w);
        await tick(50);
        assert.strictEqual(w.document.activeElement, list);
    }
});
