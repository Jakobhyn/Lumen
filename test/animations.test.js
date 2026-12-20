// options/animations.css: what moves with Animations on, and when it must not.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { page } = require("./helpers");

const root = path.join(__dirname, "..");
const skin = require("../skin.json");
const FILE = "options/animations.css";
const css = () => fs.readFileSync(path.join(root, FILE), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").trim();

// The selectors of the rules that set a property, without their :hover.
const selectorsSetting = property => [...css().matchAll(/([^{}@]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => new RegExp(`(^|[;\\s])${property}\\s*:`).test(body))
    .map(([, selector]) => selector.trim().replaceAll(":hover", ""));

test("Animations is a setting, on by default, and Off adds nothing", () => {
    const cond = skin.Conditions.Animations;
    assert.strictEqual(cond.default, "On");
    assert.deepStrictEqual(cond.values.Off, {});
    assert.strictEqual(cond.values.On.TargetCss.src, FILE);
    const reaches = where => cond.values.On.TargetCss.affects.some(re => new RegExp(re).test(where));
    for (const where of ["Steam", "Steam Games List", "View Root Menu", "Library Supernav", "Menu", "https://store.steampowered.com/"])
        assert.ok(reaches(where), where);
});

test("nothing moves when the system asks for reduced motion", () => {
    const text = css();
    assert.ok(text.startsWith("@media (prefers-reduced-motion: no-preference) {"), "starts inside the media query");
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}" && --depth === 0) assert.strictEqual(i, text.length - 1, "no rule after the media query");
    }
});

test("covers and capsules rise under the pointer, the download queue's do not", () => {
    const w = page(`
        <div class="HoversEnabled"><div class="LibraryItemBox" id="grid"><img></div></div>
        <div class="DownloadsPage"><div class="HoversEnabled"><div class="LibraryItemBox" id="queue"><img></div></div></div>
        <a class="sale_capsule" id="shop"><div class="capsule_image_ctn"><img class="sale_capsule_image"></div></a>`);
    const lifted = new Set(selectorsSetting("translate").flatMap(s => [...w.document.querySelectorAll(s)].map(e => e.id)));
    assert.ok(lifted.has("grid"), "library cover");
    assert.ok(lifted.has("shop"), "store capsule");
    assert.ok(!lifted.has("queue"), "download queue");
});

test("on the store, Steam's zoom of the whole frame gives way to the one inside it", () => {
    assert.match(css(), /\.sale_capsule:hover > \.capsule_image_ctn \{[^}]*transform: none !important/);
});

test("the art zooms inside its frame, not the frame", () => {
    const zoomed = selectorsSetting("scale");
    assert.ok(zoomed.length >= 2, "library and store");
    for (const selector of zoomed) assert.match(selector, /img$/);
});

test("Lumen's own cover rows move like Steam's covers", () => {
    const w = page(`
        <button class="lumen-recent__game"><span class="lumen-recent__frame" id="ready"><img></span></button>
        <li class="lumen-shelf__item"><button class="lumen-shelf__game"><span class="lumen-shelf__frame" id="shelf"><img></span></button></li>`);
    const lifted = new Set(selectorsSetting("translate").flatMap(s => [...w.document.querySelectorAll(s)].map(e => e.id)));
    assert.ok(lifted.has("ready"), "ready to play row");
    assert.ok(lifted.has("shelf"), "recently played shelf");
});

test("menu windows get the script that starts the fade again", () => {
    const script = skin.Conditions.Animations.values.On.TargetJs;
    assert.strictEqual(script.src, "js/menu-motion.js");
    const reaches = where => script.affects.some(re => new RegExp(re).test(where));
    for (const where of ["Steam Root Menu", "View Root Menu", "Account Menu", "Library Supernav", "Menu"]) assert.ok(reaches(where), where);
    assert.ok(!reaches("Steam"), "the main window draws its menus anew");
});
