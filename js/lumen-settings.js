// Lumen: its own settings page inside Steam.
// A button in the header (and in the left rail) opens a page with every
// Lumen option. The options come straight from skin.json through
// Millennium, so new settings show up here on their own; a choice is saved
// with Millennium's own call (the same one its theme settings use). The
// accent color previews right away; everything else applies after the UI
// reloads, which the panel offers to do.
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
        intro: "Mach Lumen zu deinem. Die Akzentfarbe gilt sofort, alles andere nach dem Neuladen der Oberfläche.",
        tabs: { Colors: "Akzentfarbe", Window: "Fenster", Library: "Bibliothek", Store: "Store" },
        accentNote: "Auswahl, Links, Fortschritt und die wichtigsten Knöpfe.",
        customNote: "Die eigene Farbe stellst du in Millennium unter Themes → Lumen → Colors ein.",
        pending: "Änderungen werden nach dem Neuladen aktiv.",
        reload: "Oberfläche neu laden",
        restart: "Steam neu starten",
        close: "Schließen",
        error: "Konnte nicht gespeichert werden.",
        loading: "Lädt …",
        loadError: "Die Einstellungen konnten nicht geladen werden.",
        retry: "Erneut versuchen",
    } : {
        open: "Lumen settings",
        intro: "Make Lumen yours. The accent color applies right away, everything else after reloading the UI.",
        tabs: { Colors: "Accent color", Window: "Window", Library: "Library", Store: "Store" },
        accentNote: "Selection, links, progress and the main buttons.",
        customNote: "Pick your own color in Millennium under Themes → Lumen → Colors.",
        pending: "Changes apply after reloading the UI.",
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

    function row(name, cond, current) {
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
                    markPending();
                });
            }));
        } else {
            r.append(segmented(name, values, current, (value, b) => {
                save(name, value, ok => {
                    if (!ok) return status.textContent = T.error;
                    b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-checked", String(x === b)));
                    markPending();
                });
            }));
        }
        r.append(status);
        return r;
    }

    function accentCard(cond, current) {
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
            b.addEventListener("click", () => {
                previewAccent(value);
                save("Accent", value, ok => {
                    if (!ok) return;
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
        foot.append(el("span", "lumen-settings__pending", T.pending));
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
})();
