// js/achievement-hover.js: achievement details beside the pointer.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const library = `
<div class="PrimaryAchievement"><div class="AchievementHoverContainer"><img class="Icon"></div><div class="Name">Way of the Blade</div></div>
<div class="Elsewhere">Not an achievement</div>
<div class="HoverPositionOuter"></div>`;

function client() {
    const w = page(library, { url: "https://steamloopback.host/index.html?LANGUAGE=english" });
    Object.defineProperty(w, "innerWidth", { value: 1600, configurable: true });
    Object.defineProperty(w, "innerHeight", { value: 900, configurable: true });
    return w;
}

// Steam's card: a positioned box with the details inside.
function showCard(w, { width = 400, height = 200 } = {}) {
    const box = w.document.createElement("div");
    box.className = "HoverPosition Ready";
    box.style.left = "300px";
    box.style.top = "300px";
    box.getBoundingClientRect = () => ({ width, height, left: 0, top: 0, right: width, bottom: height });
    box.innerHTML = `<div class="AppDetailsHover Hover Achieved">Way of the Blade</div>`;
    w.document.querySelector(".HoverPositionOuter").append(box);
    return box;
}

const move = (w, target, clientX, clientY) =>
    target.dispatchEvent(new w.MouseEvent("mousemove", { bubbles: true, clientX, clientY }));

test("puts the card to the right of the pointer, centred on it", async () => {
    const w = client();
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Name"), 500, 400);
    const box = showCard(w);
    await tick(30);
    assert.strictEqual(box.style.left, "518px");
    assert.strictEqual(box.style.top, "300px");
    assert.strictEqual(box.style.getPropertyPriority("left"), "important");
});

test("flips to the left near the right edge and stays inside the window", async () => {
    const w = client();
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Name"), 1400, 880);
    const box = showCard(w);
    await tick(30);
    assert.strictEqual(box.style.left, "982px");
    assert.strictEqual(box.style.top, "692px");
});

test("follows the pointer along the entry", async () => {
    const w = client();
    load(w, "js/achievement-hover.js");
    const name = w.document.querySelector(".Name");
    move(w, name, 500, 400);
    const box = showCard(w);
    await tick(30);
    move(w, name, 600, 410);
    await tick(30);
    assert.strictEqual(box.style.left, "618px");
    assert.strictEqual(box.style.top, "310px");
});

test("leaves cards alone when the pointer is not on an achievement", async () => {
    const w = client();
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Elsewhere"), 500, 400);
    const box = showCard(w);
    await tick(30);
    assert.strictEqual(box.style.left, "300px");
    assert.strictEqual(box.style.getPropertyPriority("left"), "");
});

test("wins when Steam moves the reused card again", async () => {
    const w = client();
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Name"), 500, 400);
    const box = showCard(w);
    await tick(30);
    box.style.left = "300px";   // Steam positions the card on its own
    await tick(30);
    assert.strictEqual(box.style.left, "518px");
});

test("keeps the native preview eight pixels from a scaled library cover", async () => {
    const w = client();
    const shelf = w.document.createElement("div");
    shelf.className = "lumen-shelves";
    shelf.innerHTML = '<div class="Focusable" data-id="1"><div class="LibraryItemBox"></div></div>';
    w.document.body.append(shelf);
    const row = shelf.firstElementChild, cover = row.firstElementChild;
    row.getBoundingClientRect = () => ({ right: 1400 });
    const computed = w.getComputedStyle.bind(w);
    w.getComputedStyle = el => el === row ? { zoom: "0.85" } : computed(el);
    Object.defineProperty(cover, "offsetWidth", { value: 220 });
    let rect = { left: 490, right: 710, top: 400, width: 220, height: 330 };
    cover.getBoundingClientRect = () => rect;
    load(w, "js/achievement-hover.js");
    cover.dispatchEvent(new w.MouseEvent("mouseover", { bubbles: true }));
    const box = showCard(w, { width: 220, height: 200 });
    box.innerHTML = '<div class="AppPortraitHover"></div>';
    await tick(40);
    assert.equal(box.style.left, "612px");
    assert.equal(box.style.top, "380px");

    // Right edge, on a CEF version that already scales the client rect.
    row.getBoundingClientRect = () => ({ right: 1190 });
    rect = { left: 980, right: 1167, top: 340, width: 187, height: 280 };
    box.style.left = "1200px";
    await tick(40);
    assert.equal(box.style.left, "752px");
    assert.equal(box.style.top, "380px");

    // The old game must never flash beside the next cover.
    const next = cover.cloneNode();
    row.append(next);
    next.getBoundingClientRect = () => ({ ...rect, left: 200, right: 387 });
    next.dispatchEvent(new w.MouseEvent("mouseover", { bubbles: true }));
    await tick(40);
    assert.equal(box.style.visibility, "hidden");
    assert.equal(box.style.left, "752px");
    box.style.left = "490px";
    await Promise.resolve();
    assert.equal(box.style.visibility, "");
    assert.equal(box.style.left, "395px");
});

test("the full activity row loses Steam's gradient without recoloring neighbouring events", () => {
    const w = page(`<div class="AppDetailsMain"><div class="Event">
        <div class="native"><div class="ActivityAchievementUnlocked">${library}</div></div>
        <div class="native" id="other">Another post</div>
    </div></div>`);
    const style = w.document.createElement("style");
    const css = require("node:fs").readFileSync(require("node:path").join(__dirname, "../client.css"), "utf8");
    style.textContent = ".Event .native { background: linear-gradient(90deg, #2e323acc, #24282fcc); }" +
        css.replaceAll("var(--lumen-card)", "rgb(60, 60, 60)");
    w.document.head.append(style);
    const computed = selector => w.getComputedStyle(w.document.querySelector(selector));
    assert.strictEqual(computed(".native").backgroundImage, "none");
    assert.strictEqual(computed(".ActivityAchievementUnlocked").backgroundColor, "rgb(60, 60, 60)");
    assert.match(computed("#other").backgroundImage, /gradient/);
});

test("uses Millennium's mapped achievement class and accounts for the popup origin", async () => {
    const w = client();
    w.MILLENNIUM_API = { classMap: { PrimaryAchievement: "row42" } };
    w.document.querySelector(".PrimaryAchievement").className = "row42";
    load(w, "shared/names.js");
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Name"), 170, 172);
    const box = showCard(w);
    Object.defineProperty(box, "offsetParent", { value: { getBoundingClientRect: () => ({ left: 30, top: 20 }) } });
    await tick(40);
    assert.strictEqual(box.style.left, "158px");
    assert.strictEqual(box.style.top, "52px");
});

test("clears the pointer vertically when neither side fits", async () => {
    const w = client();
    Object.defineProperty(w, "innerWidth", { value: 600 });
    load(w, "js/achievement-hover.js");
    move(w, w.document.querySelector(".Name"), 300, 400);
    const box = showCard(w);
    await tick(40);
    assert.strictEqual(box.style.left, "100px");
    assert.strictEqual(box.style.top, "418px");
});

test("cover, date and wrapper share one preview and a replacement never reveals the old card", async () => {
    const w = client();
    const shelf = w.document.createElement("div");
    shelf.className = "lumen-shelves";
    shelf.innerHTML = '<div class="Focusable" data-id="1"><div class="HoversEnabled"><div class="LibraryItemBox"></div><span class="LibraryItemBoxSubscript"></span></div><div class="LibraryItemBox"></div></div>';
    w.document.body.append(shelf);
    const row = shelf.firstElementChild, tile = row.firstElementChild;
    const computed = w.getComputedStyle.bind(w);
    w.getComputedStyle = node => node === row ? { zoom: "0.85" } : computed(node);
    row.getBoundingClientRect = () => ({ right: 1400 });
    const enter = node => node.dispatchEvent(new w.MouseEvent("mouseover", { bubbles: true }));
    const preview = () => {
        const box = showCard(w);
        box.innerHTML = '<div class="AppPortraitHover"></div>';
        return box;
    };
    load(w, "js/achievement-hover.js");
    enter(tile.firstElementChild);
    const old = preview();
    await Promise.resolve();
    assert.equal(old.style.getPropertyPriority("left"), "important");
    enter(tile.lastElementChild);
    enter(tile);
    assert.equal(old.style.visibility, "");
    enter(row.lastElementChild);
    assert.equal(old.style.visibility, "hidden");
    const current = preview();
    await tick(40);
    assert.equal(current.style.visibility, "");
    assert.equal(old.style.visibility, "hidden");
});

test("native previews disappear on exit without waiting for another mouseover", async () => {
    const w = client();
    const tile = w.document.createElement("div");
    tile.className = "HoversEnabled";
    tile.innerHTML = '<div class="LibraryItemBox"></div><span class="LibraryItemBoxSubscript"></span>';
    w.document.body.append(tile);
    load(w, "js/achievement-hover.js");
    const enter = () => tile.firstChild.dispatchEvent(new w.MouseEvent("mouseover", { bubbles: true }));
    const leave = relatedTarget => tile.firstChild.dispatchEvent(new w.MouseEvent("mouseout", { bubbles: true, relatedTarget }));
    enter();
    const box = showCard(w);
    const style = w.document.createElement("style");
    style.textContent = require("node:fs").readFileSync(require("node:path").join(__dirname, "../client.css"), "utf8");
    w.document.head.append(style);
    box.innerHTML = '<div class="AppPortraitHover"><div class="ScreenshotCrossfade"><img style="visibility:visible"></div></div>';
    leave(tile.lastChild);
    assert.equal(box.style.visibility, "");
    leave(null);
    assert.equal(box.style.visibility, "hidden");
    assert.equal(w.getComputedStyle(box).opacity, "0");
    assert.equal(w.getComputedStyle(box).transition, "none");
    enter();
    await tick(40);
    assert.equal(box.style.visibility, "");
    assert.equal(box.hasAttribute("data-lumen-preview-out"), false);
    leave(w.document.body);
    assert.equal(box.style.visibility, "hidden");
});
