// store/recolor.js: Steam's blue on store and community pages mapped to Lumen.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

// Use a deterministic clock so small fixtures fit in a single frame on slow CI hosts.
function start(w) {
    w.performance.now = () => 0;
    load(w, "store/recolor.js");
}

test("wishlist cart labels use Lumen text while other greens keep their meaning", async () => {
    const w = page('<div id="StoreTemplate"><button style="color:#d2efa9"><span>In den Warenkorb</span></button><span id="status" style="color:#d2efa9">Owned</span></div>',
        { url: "https://store.steampowered.com/wishlist/profiles/123/" });
    start(w);
    const d = w.document;
    assert.strictEqual(d.querySelector("button").style.color, "var(--lumen-text)");
    assert.strictEqual(d.querySelector("#status").style.color, "rgb(210, 239, 169)");
    const action = d.createElement("a");
    action.style.color = "#d2efa9";
    d.querySelector("#StoreTemplate").append(action);
    await tick(40);
    assert.strictEqual(action.style.color, "var(--lumen-text)");
});

const html = `
<a id="link" style="color: rgb(103, 193, 245)">Search HLTB</a>
<div id="pale" style="color: rgb(193, 219, 244)">Tuti</div>
<div id="muted" style="color: rgb(128, 145, 162)">Posted: today</div>
<div id="panel" style="background-color: rgb(23, 71, 102)">review</div>
<div id="modern" style="background-color: color(srgb 0.0235294 0.0392157 0.054902 / 0.2)">market</div>
<div id="tint" style="background-color: rgba(103, 193, 245, 0.1)">Single-player</div>
<a id="button" style="background-color: rgb(26, 159, 255); color: rgb(255, 255, 255)">Learn more</a>
<table><tr><th id="heading" style="background-color: rgb(26, 159, 255); color: rgb(255, 255, 255)">Date</th></tr></table>
<span id="green" style="color: rgb(89, 191, 64)">Your Xbox Controller</span>
<div id="picture" style="background-image: linear-gradient(rgb(30, 60, 90), rgb(30, 60, 90)), url(a.jpg)"></div>
<div class="lumen-chip" id="own" style="color: rgb(103, 193, 245)">ours</div>`;

test("maps Steam's blues to Lumen tokens and leaves other colors alone", async () => {
    const w = page(html, { url: "https://store.steampowered.com/app/1/" });
    start(w);
    await tick(30);
    const $ = id => w.document.getElementById(id).style;
    assert.strictEqual($("link").getPropertyValue("color"), "var(--lumen-accent)");
    assert.strictEqual($("pale").getPropertyValue("color"), "var(--lumen-text)");
    assert.strictEqual($("muted").getPropertyValue("color"), "var(--lumen-text-3)");
    assert.strictEqual($("panel").getPropertyValue("background-color"), "var(--lumen-layer)");
    assert.strictEqual($("modern").getPropertyValue("background-color"), "var(--lumen-card)");
    assert.strictEqual($("tint").getPropertyValue("background-color"), "var(--lumen-card)");
    assert.strictEqual($("button").getPropertyValue("background-color"), "var(--lumen-accent)");
    assert.strictEqual($("button").getPropertyValue("color"), "var(--lumen-on-accent)");
    assert.strictEqual($("heading").getPropertyValue("background-color"), "var(--lumen-layer-2)");
    assert.strictEqual($("heading").getPropertyValue("color"), "rgb(255, 255, 255)");
    assert.strictEqual($("green").getPropertyValue("color"), "rgb(89, 191, 64)");
    assert.match($("picture").getPropertyValue("background-image"), /url/);
    assert.strictEqual($("own").getPropertyValue("color"), "rgb(103, 193, 245)");
});

test("recolors parts Steam adds later", async () => {
    const w = page(`<div id="list"></div>`, { url: "https://store.steampowered.com/app/1/" });
    start(w);
    await tick(30);
    w.document.getElementById("list").innerHTML = `<a id="late" style="color: rgb(102, 192, 244)">Read more</a>`;
    await tick(60);
    assert.strictEqual(w.document.getElementById("late").style.getPropertyValue("color"), "var(--lumen-accent)");
});

test("Steam's uppercase, tracked labels become sentence case", async () => {
    const w = page(`<div id="deck" style="text-transform: uppercase; letter-spacing: 0.4px">Steam Deck compatibility</div><div id="plain">Plain</div>`, { url: "https://store.steampowered.com/app/1/" });
    start(w);
    await tick(30);
    const deck = w.document.getElementById("deck").style;
    assert.strictEqual(deck.getPropertyValue("text-transform"), "none");
    assert.strictEqual(deck.getPropertyValue("letter-spacing"), "normal");
    assert.strictEqual(w.document.getElementById("plain").style.getPropertyValue("text-transform"), "");
});

test("Steam's black gradient panels in the right column become cards", async () => {
    const w = page(`<div class="rightcol"><div id="deck" style="background-image: linear-gradient(90deg, rgba(0, 0, 0, 0.5) 0%, rgba(0, 0, 0, 0.2) 100%); padding: 16px"><span>Playable</span></div></div><div id="elsewhere" style="background-image: linear-gradient(rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.2)); padding: 16px"><span>x</span></div>`, { url: "https://store.steampowered.com/app/1/" });
    start(w);
    await tick(30);
    const deck = w.document.getElementById("deck").style;
    assert.strictEqual(deck.getPropertyValue("background-image"), "none");
    assert.strictEqual(deck.getPropertyValue("background-color"), "var(--lumen-card)");
    assert.strictEqual(w.document.getElementById("elsewhere").style.getPropertyValue("background-color"), "");
});

test("review bursts yield between frames and class changes do not rescan the list", async () => {
    const w = page('<div id="app_reviews_hash"></div>');
    const frames = [];
    w.requestAnimationFrame = fn => frames.push(fn);
    const list = w.document.getElementById("app_reviews_hash");
    const computed = w.getComputedStyle.bind(w);
    let reads = 0;
    w.getComputedStyle = node => { reads++; return computed(node); };
    start(w);
    reads = 0;
    list.innerHTML = "<section>" + '<span style="color:rgb(103,193,245)">Review</span>'.repeat(250) + "</section>";
    await tick(0);
    frames.shift()();
    assert.ok(reads > 0 && reads <= 80);
    assert.ok(frames.length);
    for (let i = 0; i < 10 && frames.length; i++) frames.shift()();
    assert.strictEqual(frames.length, 0);
    assert.strictEqual(reads, 251);
    assert.strictEqual(list.firstChild.lastChild.style.color, "var(--lumen-accent)");
    reads = 0;
    list.classList.add("loaded");
    await tick(0);
    frames.shift()();
    assert.strictEqual(reads, 1);
});
