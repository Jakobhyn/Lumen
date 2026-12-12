// Lumen: the accent color of a game, taken from its art.
// With the "Game" accent, game pages (library and store) use a color from
// the game's own picture for Play, Add to Cart, selection and progress.
// pick() finds the art's most colorful tone that is not too dark, keeps its
// hue, lifts it to a tone that works as a button and chooses dark or light
// text so the two stay readable (at least 4.5:1).
(() => {
    if (window.LumenGameColor) return;

    const DARK = "#111111", LIGHT = "#ffffff";

    const hex = rgb => "#" + rgb.map(n => Math.round(n).toString(16).padStart(2, "0")).join("");
    const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

    function luminance(h) {
        const [r, g, b] = rgbOf(h).map(n => {
            const c = n / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function contrast(a, b) {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    }

    function toHsl([r, g, b]) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
        if (max === min) return { h: 0, s: 0, l };
        const d = max - min;
        const s = d / (1 - Math.abs(2 * l - 1));
        const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: h * 60, s, l };
    }

    function fromHsl(h, s, l) {
        const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
        return [0, 8, 4].map(n => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    }

    function pick(data) {
        let best = null, score = -1;
        for (let i = 0; i + 3 < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            // Shadows and near-greys: JPEG noise there is no color of the game.
            if (max - min < 26 || max < 51) continue;
            const s = max ? (max - min) / max : 0, v = max / 255;
            const sc = s * s * (v > 0.45 ? 1 : v);
            if (sc > score) { score = sc; best = { rgb: [r, g, b], s }; }
        }
        if (!best || best.s < 0.25) return null;

        const { h, s, l } = toHsl(best.rgb);
        const sat = Math.max(s, 0.6);
        let light = Math.min(Math.max(l, 0.58), 0.68);
        let accent = hex(fromHsl(h, sat, light));
        let ink = contrast(accent, DARK) >= contrast(accent, LIGHT) ? DARK : LIGHT;
        // Lift the tone until dark text reads on it.
        while (contrast(accent, ink) < 4.5 && light < 0.85) {
            ink = DARK;
            light = Math.min(light + 0.02, 0.85);
            accent = hex(fromHsl(h, sat, light));
        }
        return { accent, ink };
    }

    // ---- reading a game's art, with a cache per app ----
    // Versioned: a change to pick() or to where the art comes from bumps it, so stored colors are picked again.
    const KEY = appId => `lumen.gameColor.v2.${appId}`;
    const VALID = /^#[0-9a-f]{6}$/i;

    function cached(appId) {
        try {
            const c = JSON.parse(localStorage.getItem(KEY(appId)));
            return c && VALID.test(c.accent) && VALID.test(c.ink) ? { accent: c.accent, ink: c.ink } : null;
        } catch { return null; }
    }

    function sample(img) {
        try {
            const canvas = document.createElement("canvas");
            canvas.width = 48;
            canvas.height = 27;
            const ctx = canvas.getContext("2d");
            if (!ctx) return null;
            ctx.drawImage(img, 0, 0, 48, 27);
            return pick(ctx.getImageData(0, 0, 48, 27).data);
        } catch { return null; }   // a picture from another origin without CORS can't be read
    }

    // A picture that neither loads nor fails (a stalled request) gives up
    // after `timeout` ms, so the page never waits on it.
    function fromImage(url, appId, { timeout = 4000 } = {}) {
        const hit = cached(appId);
        if (hit) return Promise.resolve(hit);
        return new Promise(resolve => {
            let done = false;
            const finish = color => {
                if (done) return;
                done = true;
                clearTimeout(timer);
                resolve(color);
            };
            const timer = setTimeout(() => finish(null), timeout);
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
                const color = sample(img);
                if (color) try { localStorage.setItem(KEY(appId), JSON.stringify(color)); } catch { /* storage full or off */ }
                finish(color);
            };
            img.onerror = () => finish(null);
            img.src = url;
        });
    }

    // The same color for a game wherever it is shown (library, store page, the
    // client around it): from the store's art for the game, not from whichever
    // picture a page happens to have. `extra` is a last picture to try.
    const STORE_ART = "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/";
    async function forApp(appId, extra) {
        const hit = cached(appId);
        if (hit) return hit;
        for (const url of [`${STORE_ART}${appId}/library_hero.jpg`, `${STORE_ART}${appId}/header.jpg`, extra]) {
            if (!url) continue;
            const color = await fromImage(url, appId);
            if (color) return color;
        }
        return null;
    }

    // ---- applying it: only with the Game accent ----
    const root = document.documentElement;
    const enabled = () => getComputedStyle(root).getPropertyValue("--lumen-accent-mode").trim() === "game";

    function apply(color) {
        if (color && enabled()) {
            root.style.setProperty("--lumen-accent-preset", color.accent);
            root.style.setProperty("--lumen-on-accent", color.ink);
        } else {
            root.style.removeProperty("--lumen-accent-preset");
            root.style.removeProperty("--lumen-on-accent");
        }
    }

    window.LumenGameColor = { pick, contrast, fromImage, forApp, enabled, apply };
})();
