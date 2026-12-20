// Lumen: its own settings page inside Steam.
// A button in the header (and in the left rail) opens a page for the accent
// color: the presets from skin.json as dots, and an own color picked from a
// field or typed as hex. Both are saved with Millennium's own calls (the same
// ones its theme settings use) and applied to this window right away.
// Below it switches for trailer autoplay and animations. The theme's other
// options live in Millennium's theme settings.
(() => {
    if (window.__lumenSettings) return;
    window.__lumenSettings = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const THEME = "Lumen";
    const shared = () => window.opener || window;
    const millennium = () => shared().Millennium || window.Millennium;

    // Right after a UI reload Millennium may not answer yet; never wait forever.
    const call = async (method, args = {}) => {
        const api = millennium();
        if (!api?.callServerMethod) throw new Error("Millennium is not ready");
        const r = await Promise.race([
            api.callServerMethod("core", method, args),
            new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 6000)),
        ]);
        return typeof r === "string" ? JSON.parse(r) : r;
    };

    const de = (new URLSearchParams(location.search).get("LANGUAGE") || "english") === "german";
    const T = de ? {
        open: "Lumen-Einstellungen",
        title: "Akzentfarbe",
        intro: "Für Auswahl, Links, Fortschritt und die wichtigsten Knöpfe. „Game“ nimmt die Farbe aus dem jeweiligen Spiel.",
        own: "Eigene Farbe",
        hex: "Hex-Wert",
        area: "Sättigung und Helligkeit, mit den Pfeiltasten",
        hue: "Farbton",
        autoplay: "Trailer automatisch abspielen",
        autoplayHint: "Aus lässt das Bild auf Spielseiten stehen, bis du Play drückst.",
        animations: "Animationen",
        animationsHint: "Spielbilder heben sich unter der Maus an und Menüs blenden ein. Ruht, wenn Windows Animationen reduziert.",
        close: "Schließen",
        error: "Konnte nicht gespeichert werden.",
        loading: "Lädt …",
        loadError: "Die Einstellungen konnten nicht geladen werden.",
        retry: "Erneut versuchen",
    } : {
        open: "Lumen settings",
        title: "Accent color",
        intro: "For selection, links, progress and the main buttons. Game takes the color from each game.",
        own: "Own color",
        hex: "Hex value",
        area: "Saturation and brightness, use the arrow keys",
        hue: "Hue",
        autoplay: "Autoplay trailers",
        autoplayHint: "Off keeps the picture still on game pages until you press play.",
        animations: "Animations",
        animationsHint: "Game covers rise under the pointer and menus fade in. Still while Windows reduces animations.",
        close: "Close",
        error: "Couldn't save.",
        loading: "Loading …",
        loadError: "Couldn't load the settings.",
        retry: "Try again",
    };

    // Swatch colors for the accent presets (the option files hold the same values).
    const SWATCH = {
        Game: "#ececec",
        Windows: "var(--SystemAccentColorLight2, #60CDFF)",
        Sky: "#60CDFF",
        Violet: "#A78BFA",
        Mint: "#5EE6B5",
        Amber: "#F5B544",
        Rose: "#F58FB0",
        Custom: "var(--lumen-user-accent, #60CDFF)",
    };

    const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const ICON = svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4Z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>');
    const CLOSE = svg('<path d="M6 6l12 12M18 6 6 18"/>');

    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    };

    // The own color lives in RootColors, which takes opaque #rrggbb only
    // (anything else breaks Steam's start), so nothing else is ever saved.
    const OWN = "--lumen-user-accent";
    const fullHex = text => {
        const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(text).trim());
        if (!m) return null;
        const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join("") : m[1];
        return "#" + h.toLowerCase();
    };
    function toHsv(hex) {
        const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
        const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
        const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: h * 60, s: max ? d / max : 0, v: max };
    }
    const fromHsv = ({ h, s, v }) => "#" + [5, 3, 1].map(n => {
        const k = (n + h / 60) % 6;
        return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0");
    }).join("");

    let overlay = null;

    function previewAccent(value) {
        if (value in SWATCH) document.documentElement.style.setProperty("--lumen-accent-preset", SWATCH[value]);
    }

    // ---- live apply in this window ----
    // Millennium injects option files as <link>/<script> tags from its theme
    // host; swapping them here applies a choice without reloading.
    const base = () => (document.querySelector('link[href*="/themes/Lumen/"]')?.href || "").replace(/themes\/Lumen\/.*/, "themes/Lumen/");
    const here = target => !!target?.src && (target.affects || []).some(re => {
        try { return new RegExp(re).test(document.title); } catch { return false; }
    });
    function liveApply(cond, from, to) {
        const was = cond.values[from] || {}, now = cond.values[to] || {};
        const old = here(was.TargetCss) && was.TargetCss.src !== now.TargetCss?.src
            ? [...document.querySelectorAll(`link[href$="${was.TargetCss.src}"]`)] : [];
        const dropOld = () => old.forEach(l => l.remove());
        if (here(now.TargetCss) && !document.querySelector(`link[href$="${now.TargetCss.src}"]`)) {
            const link = el("link");
            link.rel = "stylesheet";
            // Drop the old file only once the new one (and its imports) is in,
            // so the window never shows a moment without either.
            link.addEventListener("load", dropOld, { once: true });
            link.addEventListener("error", dropOld, { once: true });
            link.href = base() + now.TargetCss.src;
            // Option files go before the base CSS, as Millennium orders them.
            const first = document.querySelector('link[href*="/themes/Lumen/tokens.css"], link[href*="/themes/Lumen/client.css"]');
            if (first) first.before(link);
            else document.head.append(link);
        }
        else dropOld();
        if (here(now.TargetJs) && !document.querySelector(`script[src$="${now.TargetJs.src}"]`)) {
            const script = el("script");
            script.src = base() + now.TargetJs.src;
            document.head.append(script);
        }
    }

    async function save(condition, value, onDone) {
        try {
            const r = await call("Core_ChangeCondition", { theme: THEME, newData: value, condition });
            if (r && r.success === false) throw new Error("rejected");
            onDone(true);
        } catch (e) {
            console.warn("[Lumen] settings:", e);
            onDone(false);
        }
    }

    // The preset dots, then the own color: a well that opens the picker and a
    // field for its hex value.
    let accentNow;
    function picker(cond, current, own) {
        accentNow = current;
        let color = fullHex(own?.hex) || "#60cdff";
        let hsv = toHsv(color);
        let saveTimer;
        let wanted = current;   // the dot clicked last; a pending save keeps to it

        const wrap = el("section", "lumen-settings__card");
        const status = el("p", "lumen-settings__status");
        const dots = el("div", "lumen-settings__swatches");
        dots.setAttribute("role", "radiogroup");
        dots.setAttribute("aria-label", T.title);
        const name = el("p", "lumen-settings__name", current);

        const custom = el("div", "lumen-settings__custom");
        const mark = value => {
            wanted = value;
            custom.hidden = value !== "Custom";
            name.textContent = value;
            dots.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", String(x.title === value)));
        };
        function choose(value) {
            wanted = value;
            previewAccent(value);
            save("Accent", value, ok => {
                status.textContent = ok ? "" : T.error;
                if (!ok) return;
                liveApply(cond, accentNow, value);
                accentNow = value;
                mark(value);
            });
        }

        for (const value of Object.keys(cond.values)) {
            const b = el("button", "lumen-settings__swatch");
            b.type = "button";
            b.title = value;
            b.setAttribute("role", "radio");
            b.setAttribute("aria-label", value);
            b.setAttribute("aria-checked", String(value === current));
            b.style.setProperty("--swatch", SWATCH[value] || "var(--lumen-accent)");
            if (value === "Game") b.classList.add("is-game");
            if (value === "Custom") b.classList.add("is-custom");
            b.addEventListener("click", () => {
                choose(value);
                if (value === "Custom") open(true);
            });
            dots.append(b);
        }

        const well = el("button", "lumen-settings__well");
        well.type = "button";
        well.title = T.own;
        well.setAttribute("aria-label", T.own);
        const field = el("input", "lumen-settings__hex");
        field.type = "text";
        field.spellcheck = false;
        field.maxLength = 7;
        field.setAttribute("aria-label", T.hex);
        const ownRow = el("div", "lumen-settings__own");
        ownRow.append(el("span", "lumen-settings__label", T.own), well, field);

        const pick = el("div", "lumen-settings__picker");
        pick.hidden = true;
        const area = el("div", "lumen-settings__area");
        area.tabIndex = 0;
        area.setAttribute("role", "application");
        area.setAttribute("aria-label", T.area);
        area.append(el("span", "lumen-settings__thumb"));
        const hue = el("input", "lumen-settings__hue");
        hue.type = "range";
        hue.min = "0";
        hue.max = "359";
        hue.setAttribute("aria-label", T.hue);
        pick.append(area, hue);

        const open = on => {
            pick.hidden = !on;
            well.setAttribute("aria-expanded", String(on));
        };
        open(false);
        well.addEventListener("click", () => open(pick.hidden));

        function show() {
            wrap.style.setProperty("--own", color);
            wrap.style.setProperty("--hue", Math.round(hsv.h));
            wrap.style.setProperty("--sat", hsv.s);
            wrap.style.setProperty("--val", hsv.v);
            hue.value = String(Math.round(hsv.h));
        }

        // Show at once; save when the picking has settled.
        function set(next, { typing = false } = {}) {
            color = next;
            if (!typing) field.value = color;
            show();
            document.documentElement.style.setProperty(OWN, color);
            previewAccent("Custom");
            mark("Custom");
            clearTimeout(saveTimer);
            saveTimer = setTimeout(async () => {
                try {
                    const r = await call("Core_ChangeColor", { theme: THEME, color_name: OWN, new_color: color, color_type: own?.type ?? 5 });
                    if (r && r.success === false) throw new Error("rejected");
                    status.textContent = "";
                    if (wanted === "Custom" && accentNow !== "Custom") choose("Custom");
                } catch (e) {
                    console.warn("[Lumen] settings:", e);
                    status.textContent = T.error;
                }
            }, 300);
        }
        const fromPicker = next => { hsv = next; set(fromHsv(hsv)); };

        field.addEventListener("input", () => {
            const hex = /^#?[0-9a-f]{6}$/i.test(field.value.trim()) && fullHex(field.value);
            if (hex) { hsv = toHsv(hex); set(hex, { typing: true }); }
        });
        field.addEventListener("change", () => {
            const hex = fullHex(field.value);
            if (hex && hex !== color) { hsv = toHsv(hex); set(hex); }
            else field.value = color;
        });
        hue.addEventListener("input", () => fromPicker({ ...hsv, h: Number(hue.value) }));

        const unit = n => Math.min(1, Math.max(0, n));
        const at = e => {
            const r = area.getBoundingClientRect();
            if (r.width && r.height) fromPicker({ ...hsv, s: unit((e.clientX - r.left) / r.width), v: unit(1 - (e.clientY - r.top) / r.height) });
        };
        area.addEventListener("pointerdown", e => {
            area.setPointerCapture?.(e.pointerId);
            at(e);
        });
        area.addEventListener("pointermove", e => { if (e.buttons & 1) at(e); });
        area.addEventListener("keydown", e => {
            const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
            if (!step) return;
            e.preventDefault();
            fromPicker({ ...hsv, s: unit(hsv.s + step[0]), v: unit(hsv.v + step[1]) });
        });

        field.value = color;
        show();
        custom.append(ownRow, pick);
        custom.hidden = current !== "Custom";
        wrap.append(dots, name, custom, status);
        return wrap;
    }

    // A switch for the trailers: On plays them, Off keeps the game's picture
    // still until the round button on the page starts one. The animations
    // switch is the same kind of row.
    function switchRow(condition, cond, current, label, hint) {
        let now = current;
        const row = el("section", "lumen-settings__card lumen-settings__row");
        const text = el("div", "lumen-settings__rowtext");
        text.append(el("span", "lumen-settings__label", label), el("p", "lumen-settings__hint", hint));
        const status = el("p", "lumen-settings__status");
        const sw = el("button", "lumen-settings__switch");
        sw.type = "button";
        sw.setAttribute("role", "switch");
        sw.setAttribute("aria-label", label);
        sw.append(el("span", "lumen-settings__knob"));
        const mark = () => sw.setAttribute("aria-checked", String(now === "On"));
        sw.addEventListener("click", () => {
            const next = now === "On" ? "Off" : "On";
            save(condition, next, ok => {
                status.textContent = ok ? "" : T.error;
                if (!ok) return;
                liveApply(cond, now, next);
                now = next;
                mark();
            });
        });
        mark();
        text.append(status);
        row.append(text, sw);
        return row;
    }

    async function build() {
        const [active, config, colors] = await Promise.all([
            call("Core_GetActiveTheme"), call("Core_GetStartConfig"),
            // Without it the picker starts from the default color.
            call("Core_GetThemeColorOptions", { theme_name: THEME }).catch(() => []),
        ]);
        const conditions = active?.data?.Conditions || {};
        const chosen = config?.conditions?.[THEME] || {};

        const panel = el("div", "lumen-settings__panel");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
        panel.setAttribute("aria-label", T.open);

        const head = el("header", "lumen-settings__head");
        const heading = el("div");
        heading.append(el("h2", "lumen-settings__heading", T.title), el("p", "lumen-settings__intro", T.intro));
        const close = el("button", "lumen-settings__close");
        close.type = "button";
        close.title = T.close;
        close.setAttribute("aria-label", T.close);
        close.innerHTML = CLOSE;
        close.addEventListener("click", hide);
        head.append(heading, close);
        panel.append(head);

        const accent = conditions.Accent;
        const own = Array.isArray(colors) ? colors.find(c => c.color === OWN) : null;
        if (accent) panel.append(picker(accent, chosen.Accent ?? accent.default, own));
        for (const [condition, label, hint] of [
            ["Trailer autoplay", T.autoplay, T.autoplayHint],
            ["Animations", T.animations, T.animationsHint],
        ]) {
            const cond = conditions[condition];
            if (cond) panel.append(switchRow(condition, cond, chosen[condition] ?? cond.default, label, hint));
        }
        return panel;
    }

    function onKey(e) { if (e.key === "Escape") hide(); }

    // A page of its own: it fills the window below the header (and right of
    // the rail) on Lumen's solid surface.
    async function fill() {
        overlay.replaceChildren(el("div", "lumen-settings__loading", T.loading));
        try {
            const panel = await build();
            if (overlay) overlay.replaceChildren(panel);
        } catch (e) {
            console.warn("[Lumen] settings:", e);
            if (!overlay) return;
            const box = el("div", "lumen-settings__loading", T.loadError);
            const again = el("button", "lumen-settings__btn", T.retry);
            again.type = "button";
            again.addEventListener("click", fill);
            box.append(again);
            overlay.replaceChildren(box);
        }
    }

    // Store and community pages are a browser view that Steam draws above the
    // window's own content, so the page would open hidden behind it. Switch
    // to the library first.
    function leaveBrowserView() {
        const local = document.querySelector(S(".LocalContentContainer"));
        if (local && getComputedStyle(local).display === "none") shared().SteamUIStore?.Navigate?.("/library/home");
    }

    function show() {
        if (overlay) return;
        leaveBrowserView();
        overlay = el("div", "lumen-settings");
        document.body.append(overlay);
        document.addEventListener("keydown", onKey);
        fill();
    }

    function hide() {
        if (!overlay) return;
        document.removeEventListener("keydown", onKey);
        overlay.remove();
        overlay = null;
    }

    const toggle2 = () => (overlay ? hide() : show());

    // Going somewhere else in Steam (a header tab, Steam's menus) leaves the page.
    document.addEventListener("click", e => {
        if (overlay && e.target.closest?.(".TopBar .SuperNavMenu, .TopBar .RootMenuButton")) hide();
    }, true);

    window.LumenSettings = { open: show, close: hide, toggle: toggle2 };

    // The header button, left of the bell. Steam re-renders the header, so keep it in place.
    function button() {
        const b = el("button", "lumen-settings-btn");
        b.type = "button";
        b.title = T.open;
        b.setAttribute("aria-label", T.open);
        b.innerHTML = ICON;
        b.addEventListener("click", toggle2);
        return b;
    }

    let queued = false;
    function place() {
        queued = false;
        const controls = document.querySelector(".TopBar .TitleBarControls");
        if (!controls) return;
        if (!controls.querySelector(":scope > .lumen-settings-btn")) controls.prepend(button());
    }

    new MutationObserver(() => {
        if (!queued) { queued = true; requestAnimationFrame(place); }
    }).observe(document.documentElement, { childList: true, subtree: true });
    place();

    // "Windows" was the default accent before "Game". A saved "Windows" moves
    // to "Game" once; any color picked on purpose stays. The flag is set only
    // after Millennium answered; while it isn't ready yet, try again a few
    // times in this session, then on the next start.
    const MIGRATED = "lumen.accentMigrated";
    const RETRY = [2000, 10000, 30000];
    async function migrateAccent(attempt = 0) {
        if (document.title !== "Steam" || localStorage.getItem(MIGRATED)) return;
        try {
            const [active, config] = await Promise.all([call("Core_GetActiveTheme"), call("Core_GetStartConfig")]);
            const cond = active?.data?.Conditions?.Accent;
            if (config?.conditions?.[THEME]?.Accent === "Windows") {
                // Millennium reads skin.json at Steam's start; until then it has no "Game".
                if (!cond?.values?.Game) return;
                const ok = await new Promise(done => save("Accent", "Game", done));
                if (!ok) throw new Error("accent switch not saved");
                liveApply(cond, "Windows", "Game");
                localStorage.setItem(MIGRATED, "1");
            } else {
                localStorage.setItem(MIGRATED, "1");
            }
        } catch (e) {
            console.warn("[Lumen] settings:", e);
            if (attempt < RETRY.length) setTimeout(() => migrateAccent(attempt + 1), RETRY[attempt]);
        }
    }
    migrateAccent();
})();
