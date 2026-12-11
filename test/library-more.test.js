// js/library-more.js on a trimmed copy of a library game page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const gamePage = `
<div class="AppDetailsMain"><div class="Body ScrollContainer" id="scroller">
  <div class="TopCapsule"></div>
  <div class="AppDetailsSection LinksSection"><div class="AppDetailsSectionContainer">
    <div class="Body LinksSectionBody"><div class="Links Panel"><div class="LinkInner"></div></div></div>
  </div></div>
  <div class="ColumnContainer"></div>
</div></div>`;

const client = (language = "english") =>
    page(gamePage, { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });

test("adds one More button at the end of the links row", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    const buttons = w.document.querySelectorAll(".lumen-more");
    assert.strictEqual(buttons.length, 1);
    assert.ok(buttons[0].parentElement.classList.contains("LinksSectionBody"));
    assert.strictEqual(buttons[0].parentElement.lastElementChild, buttons[0]);
    assert.strictEqual(buttons[0].textContent.trim(), "More");
});

test("More stays at the end when Steam adds to the row later", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    const body = w.document.querySelector(".LinksSectionBody");
    body.append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-more").length, 1);
    assert.strictEqual(body.lastElementChild, w.document.querySelector(".lumen-more"));
});

test("without a links body, More goes at the end of the links section", async () => {
    const w = page(`<div class="AppDetailsMain"><div class="Body ScrollContainer">
      <div class="AppDetailsSection LinksSection"><span></span></div><div class="ColumnContainer"></div></div></div>`,
    { url: "https://steamloopback.host/index.html" });
    load(w, "js/library-more.js");
    await tick(30);
    const links = w.document.querySelector(".LinksSection");
    assert.strictEqual(links.lastElementChild, w.document.querySelector(".lumen-more"));
});

test("the label follows Steam's language", async () => {
    const w = client("german");
    load(w, "js/library-more.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-more").textContent.trim(), "Mehr");
});

test("clicking glides the page down to the content", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    const scroller = w.document.getElementById("scroller");
    const calls = [];
    scroller.scrollTo = opts => calls.push(opts);
    w.document.querySelector(".lumen-more").click();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].behavior, "smooth");
});

test("the button fades out once the page is scrolled", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    const scroller = w.document.getElementById("scroller");
    scroller.scrollTop = 200;
    scroller.dispatchEvent(new w.Event("scroll"));
    assert.ok(w.document.querySelector(".lumen-more").classList.contains("is-away"));
    scroller.scrollTop = 0;
    scroller.dispatchEvent(new w.Event("scroll"));
    assert.ok(!w.document.querySelector(".lumen-more").classList.contains("is-away"));
});

test("a re-rendered page gets its button back, never two", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    w.document.querySelector(".lumen-more").remove();
    await tick(30);
    w.document.querySelector(".ColumnContainer").append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-more").length, 1);
});

test("Top docks at the end of the scroll area, hidden until scrolled", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    const scroller = w.document.getElementById("scroller");
    const dock = scroller.lastElementChild;
    assert.ok(dock.classList.contains("lumen-top-dock"));
    const top = dock.querySelector(".lumen-top");
    assert.strictEqual(top.textContent.trim(), "Top");
    assert.ok(!top.classList.contains("is-shown"));
    scroller.scrollTop = 900;
    scroller.dispatchEvent(new w.Event("scroll"));
    assert.ok(top.classList.contains("is-shown"));
    scroller.scrollTop = 100;
    scroller.dispatchEvent(new w.Event("scroll"));
    assert.ok(!top.classList.contains("is-shown"));
});

test("Top glides back to the top of the page", async () => {
    const w = client("german");
    load(w, "js/library-more.js");
    await tick(30);
    const scroller = w.document.getElementById("scroller");
    const calls = [];
    scroller.scrollTo = opts => calls.push(opts);
    const top = w.document.querySelector(".lumen-top");
    assert.strictEqual(top.textContent.trim(), "Nach oben");
    top.click();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].top, 0);
    assert.strictEqual(calls[0].behavior, "smooth");
});

test("one Top button even after re-renders", async () => {
    const w = client();
    load(w, "js/library-more.js");
    await tick(30);
    w.document.querySelector(".ColumnContainer").append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-top").length, 1);
});
