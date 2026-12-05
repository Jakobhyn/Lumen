// Lumen: its own settings page inside Steam.
// A button in the header (and in the left rail) opens a page with every
// Lumen option. The options come straight from skin.json through
// Millennium, so new settings show up here on their own; a choice is saved
// with Millennium's own call (the same one its theme settings use) and
// applied to this window right away: the option's stylesheet is swapped and
// its script loaded. Only a script that can't switch itself off needs the
// UI reload the page offers.
(() => {
    if (window.__lumenSettings) return;
    window.__lumenSettings = true;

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
        intro: "Mach Lumen zu deinem. Änderungen gelten sofort, nur wenige brauchen ein Neuladen der Oberfläche.",
        tabs: { Colors: "Akzentfarbe", Window: "Fenster", Library: "Bibliothek", Store: "Store" },
        accentNote: "Auswahl, Links, Fortschritt und die wichtigsten Knöpfe. „Game“ nimmt die Farbe aus dem jeweiligen Spiel.",
        customNote: "Die eigene Farbe stellst du in Millennium unter Themes → Lumen → Colors ein.",
        pending: "Eine Änderung wird erst nach dem Neuladen ganz aktiv.",
        idle: "Alles ist übernommen.",
        needsCompact: "Braucht die Kopfleiste Compact.",
        reload: "Oberfläche neu laden",
        restart: "Steam neu starten",
        close: "Schließen",
        error: "Konnte nicht gespeichert werden.",
        loading: "Lädt …",
        loadError: "Die Einstellungen konnten nicht geladen werden.",
        retry: "Erneut versuchen",
    } : {
        open: "Lumen settings",
        intro: "Make Lumen yours. Changes apply right away; only a few need the UI reloaded.",
        tabs: { Colors: "Accent color", Window: "Window", Library: "Library", Store: "Store" },
        accentNote: "Selection, links, progress and the main buttons. Game takes the color from each game.",
        customNote: "Pick your own color in Millennium under Themes → Lumen → Colors.",
        pending: "A change finishes applying after reloading the UI.",
        idle: "Everything is applied.",
        needsCompact: "Needs the Compact header.",
        reload: "Reload UI",
        restart: "Restart Steam",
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

    let overlay = null;
    let pending = false;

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
    // Scripts that follow their option's CSS variable, so they switch off on their own.
    const SELF_OFF = new Set(["js/header-search.js", "js/side-rail.js", "js/startup.js"]);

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
        // A script that can't switch itself off keeps running until the UI reloads.
        return !(here(was.TargetJs) && was.TargetJs.src !== now.TargetJs?.src && !SELF_OFF.has(was.TargetJs.src));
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

    function markPending() {
        pending = true;
        overlay?.classList.add("has-pending");
    }

    function segmented(name, values, current, onPick) {
        const group = el("div", "lumen-settings__segmented");
        group.setAttribute("role", "radiogroup");
        group.setAttribute("aria-label", name);
        for (const v of values) {
            const b = el("button", "lumen-settings__seg", v);
            b.type = "button";
            b.setAttribute("role", "radio");
            b.setAttribute("aria-checked", String(v === current));
            b.addEventListener("click", () => onPick(v, b));
            group.append(b);
        }
        return group;
    }

    function toggle(name, on, onPick) {
        const b = el("button", "lumen-settings__toggle");
        b.type = "button";
        b.setAttribute("role", "switch");
        b.setAttribute("aria-label", name);
        b.setAttribute("aria-checked", String(on));
        b.append(el("span"));
        b.addEventListener("click", () => onPick(b.getAttribute("aria-checked") !== "true", b));
        return b;
    }

    const state = {};

    function row(name, cond, current) {
        state[name] = current;
        const r = el("div", "lumen-settings__row");
        const text = el("div", "lumen-settings__text");
        text.append(el("div", "lumen-settings__label", name));
        if (cond.description) text.append(el("div", "lumen-settings__desc", cond.description));
        r.append(text);

        const values = Object.keys(cond.values);
        const isSwitch = values.length === 2 && values.includes("On") && values.includes("Off");
        const status = el("div", "lumen-settings__status");

        if (isSwitch) {
            r.append(toggle(name, current === "On", (on, b) => {
                const value = on ? "On" : "Off";
                save(name, value, ok => {
                    if (!ok) return status.textContent = T.error;
                    b.setAttribute("aria-checked", String(on));
                    if (!liveApply(cond, state[name], value)) markPending();
                    state[name] = value;
                    refreshDeps();
                });
            }));
        } else {
            r.append(segmented(name, values, current, (value, b) => {
                save(name, value, ok => {
                    if (!ok) return status.textContent = T.error;
                    b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", String(x === b)));
                    if (!liveApply(cond, state[name], value)) markPending();
                    state[name] = value;
                    refreshDeps();
                });
            }));
        }
        r.append(status);
        r.dataset.name = name;
        return r;
    }

    // Options that only work together with another one.
    const NEEDS = {};

    function refreshDeps() {
        if (!overlay) return;
        for (const [name, need] of Object.entries(NEEDS)) {
            const r = overlay.querySelector(`.lumen-settings__row[data-name="${name}"]`);
            if (!r) continue;
            const blocked = state[need.option] !== undefined && state[need.option] !== need.value;
            r.querySelectorAll("button").forEach(b => {
                if (need.values.includes(b.textContent)) b.disabled = blocked;
            });
            let hint = r.querySelector(".lumen-settings__hint");
            if (blocked && !hint) {
                hint = el("div", "lumen-settings__hint", T.needsCompact);
                r.append(hint);
            } else if (!blocked) hint?.remove();
        }
    }

    let accentNow;
    function accentCard(cond, current) {
        accentNow = current;
        const card = el("section", "lumen-settings__card");
        card.append(el("h3", "lumen-settings__title", T.tabs.Colors), el("p", "lumen-settings__desc", T.accentNote));
        const swatches = el("div", "lumen-settings__swatches");
        swatches.setAttribute("role", "radiogroup");
        const note = el("p", "lumen-settings__note", T.customNote);
        note.hidden = current !== "Custom";
        for (const value of Object.keys(cond.values)) {
            const b = el("button", "lumen-settings__swatch");
            b.type = "button";
            b.title = value;
            b.setAttribute("role", "radio");
            b.setAttribute("aria-label", value);
            b.setAttribute("aria-checked", String(value === current));
            b.style.setProperty("--swatch", SWATCH[value] || "var(--lumen-accent)");
            if (value === "Custom") b.classList.add("is-custom");
            if (value === "Game") b.classList.add("is-game");
            b.addEventListener("click", () => {
                previewAccent(value);
                save("Accent", value, ok => {
                    if (!ok) return;
                    liveApply(cond, accentNow, value);
                    accentNow = value;
                    swatches.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", String(x === b)));
                    note.hidden = value !== "Custom";
                });
            });
            swatches.append(b);
        }
        card.append(swatches, note);
        return card;
    }

    async function build() {
        const [active, config] = await Promise.all([call("Core_GetActiveTheme"), call("Core_GetStartConfig")]);
        const conditions = active?.data?.Conditions || {};
        const chosen = config?.conditions?.[THEME] || {};

        const panel = el("div", "lumen-settings__panel");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
        panel.setAttribute("aria-label", T.open);

        const head = el("header", "lumen-settings__head");
        const heading = el("div");
        heading.append(el("h2", "lumen-settings__heading", "Lumen"), el("p", "lumen-settings__intro", T.intro));
        const close = el("button", "lumen-settings__close");
        close.type = "button";
        close.title = T.close;
        close.setAttribute("aria-label", T.close);
        close.innerHTML = CLOSE;
        close.addEventListener("click", hide);
        head.append(heading, close);
        panel.append(head);

        // One card per settings tab, in skin.json's order; the accent gets swatches.
        const cards = new Map();
        for (const [name, cond] of Object.entries(conditions)) {
            const current = chosen[name] ?? cond.default;
            if (name === "Accent") { panel.append(accentCard(cond, current)); continue; }
            const tab = cond.tab || "Window";
            if (!cards.has(tab)) {
                const card = el("section", "lumen-settings__card");
                card.append(el("h3", "lumen-settings__title", T.tabs[tab] || tab));
                cards.set(tab, card);
                panel.append(card);
            }
            cards.get(tab).append(row(name, cond, current));
        }

        const foot = el("footer", "lumen-settings__foot");
        const msg = el("span", "lumen-settings__pending");
        msg.dataset.idle = T.idle;
        msg.dataset.pending = T.pending;
        foot.append(msg);
        const restart = el("button", "lumen-settings__btn", T.restart);
        restart.type = "button";
        restart.addEventListener("click", () => shared().SteamClient?.User?.StartRestart?.(true));
        const reload = el("button", "lumen-settings__btn lumen-settings__btn--accent", T.reload);
        reload.type = "button";
        reload.addEventListener("click", () => shared().location.reload());
        foot.append(restart, reload);
        panel.append(foot);
        return panel;
    }

    function onKey(e) { if (e.key === "Escape") hide(); }

    // A page of its own: it fills the window below the header (and right of
    // the rail) on Lumen's solid surface.
    async function fill() {
        overlay.replaceChildren(el("div", "lumen-settings__loading", T.loading));
        try {
            const panel = await build();
            if (overlay) { overlay.replaceChildren(panel); refreshDeps(); }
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
        const local = document.querySelector(".LocalContentContainer");
        if (local && getComputedStyle(local).display === "none") shared().SteamUIStore?.Navigate?.("/library/home");
    }

    function show() {
        if (overlay) return;
        leaveBrowserView();
        overlay = el("div", "lumen-settings");
        if (pending) overlay.classList.add("has-pending");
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
