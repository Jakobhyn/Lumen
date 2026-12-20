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

    function fix(el, writes, accents) {
        if (el.nodeType !== 1 || el.matches(SKIP)) return;
        const s = getComputedStyle(el);
        const set = (key, value, priority) => writes.push(() => el.style.setProperty(key, value, priority));

        // Lumen writes in sentence case; Steam's React blocks shout in tracked capitals.
        if (s.textTransform === "uppercase") {
            set("text-transform", "none", "important");
            set("letter-spacing", "normal", "important");
        }

        const mappedSurface = mapSurface(parse(s.backgroundColor));
        // A table heading is a surface, even when Steam fills it with link blue.
        const surface = mappedSurface === "accent" && el.matches("th") ? "var(--lumen-layer-2)" : mappedSurface;
        if (surface === "accent") {
            set("background-color", "var(--lumen-accent)", "important");
            set("color", "var(--lumen-on-accent)", "important");
            accents.add(el);
            writes.push(() => { el.dataset.lumenAccent = ""; });
        } else if (surface) {
            set("background-color", surface, "important");
        }

        // Only pure gradients: a gradient layered over a picture keeps both.
        if (s.backgroundImage.includes("gradient") && !s.backgroundImage.includes("url(")) {
            const stops = (s.backgroundImage.match(/(?:rgba?|color)\([^)]+\)/g) || []).map(parse);
            // See-through gradients are tints over pictures; leave those alone.
            if (stops.some(steamBlue) && stops.every(c => c && c.a >= 0.9)) {
                const first = stops.find(c => c && c.a > 0.2) || stops[0];
                set("background-image", "none", "important");
                const fill = mapSurface(first);
                set("background-color", fill === "accent" ? "var(--lumen-accent)" : fill || "var(--lumen-card)", "important");
            }
        }

        // Steam darkens some panels of the right column with a black gradient
        // (Deck compatibility, achievements); they become cards like their neighbours.
        if (el.children.length && el.closest(".rightcol") && s.backgroundImage.includes("gradient") && !s.backgroundImage.includes("url(")) {
            const stops = (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse);
            if (stops.length && stops.every(c => c && c.r + c.g + c.b < 30 && c.a <= 0.7)) {
                set("background-image", "none", "important");
                set("background-color", "var(--lumen-card)", "important");
                set("border", "1px solid var(--lumen-stroke)", "important");
                set("border-radius", "var(--lumen-radius)", "important");
            }
        }

        let parent = el;
        while (parent && !accents.has(parent)) parent = parent.parentElement;
        if (!parent && !el.closest("[data-lumen-accent]")) {
            const color = parse(s.color);
            // React's cart label uses a fixed #d2efa9 on a generated class.
            // Keep discounts, ownership and controller status greens intact.
            const cartLabel = color?.r === 210 && color.g === 239 && color.b === 169
                && /^\/wishlist(?:\/|$)/.test(location.pathname)
                && el.closest("button, [role='button'], a, .Focusable");
            const text = cartLabel ? "var(--lumen-text)" : mapText(color);
            if (text) set("color", text, "important");
        }

        for (const side of ["Top", "Bottom", "Left", "Right"]) {
            if (s[`border${side}Width`] !== "0px" && steamBlue(parse(s[`border${side}Color`]))) {
                set(`border-${side.toLowerCase()}-color`, "var(--lumen-stroke)", "important");
            }
        }
    }

    // Steam appends reviews in bursts. A class change only queues its own
    // element. Traverse new branches lazily so even a large list yields to input.
    const pending = new Map();
    let iterator = null;
    let queued = false;

    function schedule() {
        if (queued || (!iterator && !pending.size)) return;
        queued = true;
        requestAnimationFrame(flush);
    }

    function flush() {
        queued = false;
        const deadline = performance.now() + 4;
        const writes = [];
        const accents = new Set();
        for (let count = 0; count < 80 && (count === 0 || performance.now() < deadline); count++) {
            let el;
            if (iterator) {
                el = iterator.root.isConnected && iterator.nextNode();
                if (!el) { iterator = null; continue; }
                pending.delete(el);
            } else {
                if (!pending.size) break;
                el = pending.keys().next().value;
                const deep = pending.get(el);
                pending.delete(el);
                if (!el.isConnected) continue;
                if (deep) {
                    iterator = document.createNodeIterator(el, NodeFilter.SHOW_ELEMENT);
                    iterator.nextNode(); // The root is processed below.
                }
            }
            if (el.isConnected) fix(el, writes, accents);
        }
        // Avoid forcing style recalculation between successive reads.
        for (const write of writes) write();
        schedule();
    }

    function start() {
        if (token("--lumen-recolor") === "off") return;
        pending.set(document.body, true);
        flush();
        new MutationObserver(records => {
            for (const r of records) {
                if (r.type === "childList") {
                    for (const node of r.addedNodes) if (node.nodeType === 1) pending.set(node, true);
                } else if (!pending.has(r.target)) pending.set(r.target, false);
            }
            schedule();
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    window.LumenRecolor = { mapText, mapSurface, parse };

    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start, { once: true });
})();
