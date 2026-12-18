// Lumen: Steam's blue on store and community pages, mapped to Lumen.
// Many parts of these pages (reviews, controller and accessibility rows,
// event cards, ...) are React components with hashed class names that change
// with every Steam update, so CSS can't name them. This script looks at the
// colors Steam actually paints and maps Steam's blue family onto Lumen's
// tokens: bright blue text becomes the accent, pale blue text becomes Lumen
// text, dark blue surfaces become Lumen cards, bright blue buttons become
// accent buttons. Everything else (images, greens, reds, Lumen's own
// elements) is left alone.
(() => {
    if (window.__lumenRecolor) return;
    window.__lumenRecolor = true;

    const root = document.documentElement;
    const token = name => getComputedStyle(root).getPropertyValue(name).trim();

    function parse(c) {
        const m = /rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*([\d.]+))?\)/.exec(c || "");
        if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] };
        const srgb = /color\(srgb\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)(?:\s*\/\s*([\d.]+))?\)/.exec(c || "");
        return srgb ? { r: +srgb[1] * 255, g: +srgb[2] * 255, b: +srgb[3] * 255, a: srgb[4] == null ? 1 : +srgb[4] } : null;
    }

    function hsl({ r, g, b }) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
        if (max === min) return { h: 0, s: 0, l };
        const d = max - min;
        const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: h * 60, s, l };
    }

    // Steam's blues sit between cyan-blue and blue (hue 195-225).
    const steamBlue = c => {
        if (!c || c.a < 0.04) return null;
        const x = hsl(c);
        return x.h >= 190 && x.h <= 228 && x.s >= 0.12 ? x : null;
    };

    // Text colors
    function mapText(c) {
        const x = steamBlue(c);
        if (!x) return null;
        if (x.s >= 0.55 && x.l >= 0.45 && x.l < 0.8) return "var(--lumen-accent)";
        if (x.l >= 0.75) return "var(--lumen-text)";
        // Steam's grey-blue meta text ("Posted: ...", counts)
        if (x.s < 0.3) return "var(--lumen-text-3)";
        if (x.l >= 0.55) return "var(--lumen-text-2)";
        return "var(--lumen-text-3)";
    }

    // Surface colors
    function mapSurface(c) {
        const x = steamBlue(c);
        if (!x) return null;
        if (x.s >= 0.7 && x.l >= 0.4 && x.l <= 0.65 && c.a > 0.8) return "accent";
        if (c.a < 0.35) return "var(--lumen-card)";
        if (x.l < 0.3) return "var(--lumen-layer)";
        return "var(--lumen-layer-2)";
    }

    const SKIP = "img, video, picture, canvas, iframe, svg *, .lumen-hero, .lumen-hero *, [class^='lumen-'], [class^='lumen-'] *";

    function fix(el) {
        if (el.nodeType !== 1 || el.matches(SKIP)) return;
        const s = getComputedStyle(el);

        // Lumen writes in sentence case; Steam's React blocks shout in tracked capitals.
        if (s.textTransform === "uppercase") {
            el.style.setProperty("text-transform", "none", "important");
            el.style.setProperty("letter-spacing", "normal", "important");
        }

        const mappedSurface = mapSurface(parse(s.backgroundColor));
        // A table heading is a surface, even when Steam fills it with link blue.
        const surface = mappedSurface === "accent" && el.matches("th") ? "var(--lumen-layer-2)" : mappedSurface;
        if (surface === "accent") {
            el.style.setProperty("background-color", "var(--lumen-accent)", "important");
            el.style.setProperty("color", "var(--lumen-on-accent)", "important");
            el.dataset.lumenAccent = "";
        } else if (surface) {
            el.style.setProperty("background-color", surface, "important");
        }

        // Only pure gradients: a gradient layered over a picture keeps both.
        if (s.backgroundImage.includes("gradient") && !s.backgroundImage.includes("url(")) {
            const stops = (s.backgroundImage.match(/(?:rgba?|color)\([^)]+\)/g) || []).map(parse);
            // See-through gradients are tints over pictures; leave those alone.
            if (stops.some(steamBlue) && stops.every(c => c && c.a >= 0.9)) {
                const first = stops.find(c => c && c.a > 0.2) || stops[0];
                el.style.setProperty("background-image", "none", "important");
                const fill = mapSurface(first);
                el.style.setProperty("background-color", fill === "accent" ? "var(--lumen-accent)" : fill || "var(--lumen-card)", "important");
            }
        }

        // Steam darkens some panels of the right column with a black gradient
        // (Deck compatibility, achievements); they become cards like their neighbours.
        if (el.children.length && el.closest(".rightcol") && s.backgroundImage.includes("gradient") && !s.backgroundImage.includes("url(")) {
            const stops = (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
            if (stops.length && stops.every(c => c && c.r + c.g + c.b < 30 && c.a <= 0.7)) {
                el.style.setProperty("background-image", "none", "important");
                el.style.setProperty("background-color", "var(--lumen-card)", "important");
                el.style.setProperty("border", "1px solid var(--lumen-stroke)", "important");
                el.style.setProperty("border-radius", "var(--lumen-radius)", "important");
            }
        }

        if (!el.closest("[data-lumen-accent]")) {
            const color = parse(s.color);
            // React's cart label uses a fixed #d2efa9 on a generated class.
            // Keep discounts, ownership and controller status greens intact.
            const cartLabel = color?.r === 210 && color.g === 239 && color.b === 169
                && /^\/wishlist(?:\/|$)/.test(location.pathname)
                && el.closest("button, [role='button'], a, .Focusable");
            const text = cartLabel ? "var(--lumen-text)" : mapText(color);
            if (text) el.style.setProperty("color", text, "important");
        }

        for (const side of ["Top", "Bottom", "Left", "Right"]) {
            if (s[`border${side}Width`] !== "0px" && steamBlue(parse(s[`border${side}Color`]))) {
                el.style.setProperty(`border-${side.toLowerCase()}-color`, "var(--lumen-stroke)", "important");
            }
        }
    }

    function walk(node) {
        if (node.nodeType !== 1) return;
        fix(node);
        for (const el of node.querySelectorAll("*")) fix(el);
    }

    const pending = new Set();
    let queued = false;
    function flush() {
        queued = false;
        for (const n of pending) if (n.isConnected) walk(n);
        pending.clear();
    }

    function start() {
        if (token("--lumen-recolor") === "off") return;
        walk(document.body);
        new MutationObserver(records => {
            for (const r of records) {
                if (r.type === "childList") r.addedNodes.forEach(n => n.nodeType === 1 && pending.add(n));
                else pending.add(r.target);
            }
            if (!queued && pending.size) { queued = true; requestAnimationFrame(flush); }
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    window.LumenRecolor = { mapText, mapSurface, parse };

    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
