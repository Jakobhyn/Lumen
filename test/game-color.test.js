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
