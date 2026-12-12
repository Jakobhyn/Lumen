// shared/game-color.js: a readable accent picked from a game's art.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load } = require("./helpers");

function setup() {
    const w = page("", { url: "https://steamloopback.host/index.html" });
    load(w, "shared/game-color.js");
    return w;
}
const w = setup();

// RGBA pixels as a canvas would hand them over.
const px = (...pixels) => new Uint8ClampedArray(pixels.flat());

function hsl(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s, l };
}

function rgbFromHsl(h, s, l) {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    return [0, 8, 4].map(n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))).concat(255);
}

test("keeps the art's hue and lifts it to a button tone", () => {
    const c = w.LumenGameColor.pick(px([20, 30, 90, 255], [40, 40, 40, 255]));
    const { h, s, l } = hsl(c.accent);
    assert.ok(h > 220 && h < 240, `hue ${h}`);
    assert.ok(s >= 0.59, `saturation ${s}`);
    assert.ok(l >= 0.57 && l <= 0.69, `lightness ${l}`);
});

test("black-and-white art gives no color", () => {
    assert.strictEqual(w.LumenGameColor.pick(px([0, 0, 0, 255], [128, 128, 128, 255], [250, 250, 250, 255])), null);
});

test("transparent pixels never win", () => {
    const c = w.LumenGameColor.pick(px([255, 0, 0, 0], [30, 140, 60, 255]));
    const { h } = hsl(c.accent);
    assert.ok(h > 100 && h < 160, `hue ${h}`);
});

test("bright yellow gets dark ink and readable contrast", () => {
    const c = w.LumenGameColor.pick(px([253, 246, 0, 255]));
    assert.strictEqual(c.ink, "#111111");
    assert.ok(w.LumenGameColor.contrast(c.accent, c.ink) >= 4.5);
});

test("every hue ends up readable", () => {
    for (let h = 0; h < 360; h += 15) {
        const c = w.LumenGameColor.pick(px(rgbFromHsl(h, 0.9, 0.4)));
        assert.ok(c, `hue ${h} gave no color`);
        assert.ok(w.LumenGameColor.contrast(c.accent, c.ink) >= 4.5, `hue ${h}: ${c.accent} on ${c.ink}`);
    }
});

test("contrast follows the WCAG ratio", () => {
    assert.strictEqual(Math.round(w.LumenGameColor.contrast("#000000", "#ffffff") * 10) / 10, 21);
    assert.strictEqual(w.LumenGameColor.contrast("#777777", "#777777"), 1);
});

// ---- reading the art, caching, applying ----

// A picture that loads (or fails) on the next tick, counting how often one was asked for.
function fakeImage(w, outcome) {
    const seen = { loads: 0 };
    w.Image = class {
        set src(_) {
            seen.loads++;
            setTimeout(() => (outcome === "error" ? this.onerror() : this.onload()), 0);
        }
    };
    return seen;
}

test("a cached color comes back without loading the picture", async () => {
    const w = setup();
    w.localStorage.setItem("lumen.gameColor.v2.620", JSON.stringify({ accent: "#54bcd4", ink: "#111111" }));
    const seen = fakeImage(w, "load");
    assert.deepStrictEqual({ ...await w.LumenGameColor.fromImage("x.jpg", 620) }, { accent: "#54bcd4", ink: "#111111" });
    assert.strictEqual(seen.loads, 0);
});

test("a corrupt cache entry is ignored", async () => {
    const w = setup();
    w.localStorage.setItem("lumen.gameColor.v2.1", "{oops");
    const seen = fakeImage(w, "error");
    assert.strictEqual(await w.LumenGameColor.fromImage("x.jpg", 1), null);
    assert.strictEqual(seen.loads, 1);
});

test("a picture that fails to load gives null", async () => {
    const w = setup();
    fakeImage(w, "error");
    assert.strictEqual(await w.LumenGameColor.fromImage("x.jpg", 2), null);
    assert.strictEqual(w.localStorage.getItem("lumen.gameColor.v2.2"), null);
});

test("an unreadable canvas gives null", async () => {
    const w = setup();
    fakeImage(w, "load");
    w.HTMLCanvasElement.prototype.getContext = () => { throw new Error("tainted"); };
    assert.strictEqual(await w.LumenGameColor.fromImage("x.jpg", 3), null);
});

test("a readable picture is picked and cached", async () => {
    const w = setup();
    fakeImage(w, "load");
    const data = px(...Array(48 * 27).fill([253, 246, 0, 255]));
    w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: () => ({ data }) });
    const c = await w.LumenGameColor.fromImage("x.jpg", 1091500);
    assert.strictEqual(c.ink, "#111111");
    assert.deepStrictEqual(JSON.parse(w.localStorage.getItem("lumen.gameColor.v2.1091500")), { ...c });
});

test("apply only acts in Game mode and clears on null", () => {
    const w = setup();
    const root = w.document.documentElement;
    w.LumenGameColor.apply({ accent: "#d45e54", ink: "#111111" });
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "");
    root.style.setProperty("--lumen-accent-mode", "game");
    assert.strictEqual(w.LumenGameColor.enabled(), true);
    w.LumenGameColor.apply({ accent: "#d45e54", ink: "#111111" });
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "#d45e54");
    assert.strictEqual(root.style.getPropertyValue("--lumen-on-accent"), "#111111");
    w.LumenGameColor.apply(null);
    assert.strictEqual(root.style.getPropertyValue("--lumen-accent-preset"), "");
    assert.strictEqual(root.style.getPropertyValue("--lumen-on-accent"), "");
});

// ---- final review: dark and noisy art ----

test("shadow noise in black-and-white art gives no color", () => {
    assert.strictEqual(w.LumenGameColor.pick(px([0, 0, 0, 255], [128, 128, 128, 255], [250, 250, 250, 255], [6, 3, 4, 255], [3, 0, 1, 255])), null);
});

test("very dark art gives no color", () => {
    assert.strictEqual(w.LumenGameColor.pick(px([8, 10, 30, 255], [12, 4, 6, 255])), null);
});

test("colors are cached under a versioned key", async () => {
    const w = setup();
    w.localStorage.setItem("lumen.gameColor.620", JSON.stringify({ accent: "#ff2970", ink: "#111111" }));
    w.Image = class { set src(_) { setTimeout(() => this.onerror(), 0); } };
    assert.strictEqual(await w.LumenGameColor.fromImage("x.jpg", 620), null);
});

test("fromImage gives up after the timeout", async () => {
    const w = setup();
    // A picture that neither loads nor fails, like a stalled request.
    w.Image = class { set src(_) {} };
    const started = Date.now();
    assert.strictEqual(await w.LumenGameColor.fromImage("https://never.test/x.jpg", "1", { timeout: 20 }), null);
    assert.ok(Date.now() - started < 200);
});

// ---- one color for a game wherever it is shown ----

function urlImage(w, ok) {
    const urls = [];
    w.Image = class {
        set src(u) {
            urls.push(u);
            setTimeout(() => (ok(u) ? this.onload() : this.onerror()), 0);
        }
    };
    return urls;
}

test("forApp reads the store's hero art first, then the header, then a given picture", async () => {
    const w = setup();
    const urls = urlImage(w, u => u.endsWith("/extra.jpg"));
    const data = px(...Array(48 * 27).fill([253, 246, 0, 255]));
    w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: () => ({ data }) });
    const c = await w.LumenGameColor.forApp(1091500, "https://example.test/extra.jpg");
    assert.ok(c);
    assert.deepStrictEqual(urls, [
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_hero.jpg",
        "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
        "https://example.test/extra.jpg",
    ]);
});

test("forApp stops at the first picture that gives a color and caches it for the app", async () => {
    const w = setup();
    const urls = urlImage(w, () => true);
    const data = px(...Array(48 * 27).fill([253, 246, 0, 255]));
    w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: () => ({ data }) });
    await w.LumenGameColor.forApp(5);
    assert.strictEqual(urls.length, 1);
    await w.LumenGameColor.forApp(5);
    assert.strictEqual(urls.length, 1, "the second time comes from the cache");
});

test("forApp gives null when no picture works", async () => {
    const w = setup();
    urlImage(w, () => false);
    assert.strictEqual(await w.LumenGameColor.forApp(6), null);
});
