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

    window.LumenGameColor = { pick, contrast };
})();
