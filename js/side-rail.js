// Lumen: a navigation rail on the left edge of the main window
// (Layout: Sidebar). Start (the start page, js/library-home.js), Library, Store, Community and your profile are
// round icon buttons on top; Downloads, Friends & Chat, Lumen settings
// and Steam settings sit at the bottom. The buttons drive Steam's own tabs and buttons, so Steam's
// menus and navigation keep working; Steam's tabs in the header are hidden
// by options/side-rail.css.
(() => {
    if (window.__lumenRail) return;
    window.__lumenRail = true;

    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    // side-rail.css (Layout: Sidebar) sets --lumen-rail and, through header-compact.css, --lumen-header.
    const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const enabled = () => cssVar("--lumen-rail") === "on" && cssVar("--lumen-header") === "compact";
    const de = (new URLSearchParams(location.search).get("LANGUAGE") || "english") === "german";
    const L = de
        ? { start: "Start", add: "Spiel hinzufügen", downloads: "Downloads", friends: "Freunde & Chat", lumen: "Lumen-Einstellungen", settings: "Einstellungen" }
        : { start: "Start", add: "Add a game", downloads: "Downloads", friends: "Friends & Chat", lumen: "Lumen settings", settings: "Settings" };

    const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const ICONS = {
        start: svg('<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/><path d="M10 19v-5h4v5"/>'),
        library: svg('<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>'),
        store: svg('<path d="M5.5 8h13l-1 11.5a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
        community: svg('<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="8" r="2.6"/><path d="M16 13.2a4.6 4.6 0 0 1 4.5 4.8"/>'),
        profile: svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
        add: svg('<path d="M12 5v14"/><path d="M5 12h14"/>'),
        downloads: svg('<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>'),
        friends: svg('<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V15h0a2 2 0 0 1-2-2Z"/>'),
        lumen: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4Z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>'),
        settings: svg('<path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/>'),
    };
    const TABS = ["store", "library", "community", "profile"]; // Steam's tab order
    const TOP = ["start", "library", "store", "community", "profile"];

    const tabs = () => [...document.querySelectorAll(".TopBar .SuperNavMenu")];
    const host = () => document.querySelector(".OuterFrame");

    function steam() { return window.opener || window; }

    // Steam's Add a Game menu opens at its own button. That button stays in the
    // DOM (invisible, see side-rail.css); it is moved onto the rail button first
    // so the menu opens there.
    function addGame(event) {
        const src = document.querySelector(".BottomBar .AddGameButton");
        if (!src) return;
        const at = event.currentTarget.getBoundingClientRect();
        Object.assign(src.style, { left: at.left + "px", top: at.top + "px", width: at.width + "px", height: at.height + "px" });
        // HTMLElement.click() reports (0, 0). Supply the pointer position too,
        // or the centre of the visible plus for keyboard activation.
        const x = event.detail ? event.clientX : at.left + at.width / 2;
        const y = event.detail ? event.clientY : at.top + at.height / 2;
        src.dispatchEvent(new MouseEvent("click", {
            bubbles: true, cancelable: true, view: window, detail: 1,
            clientX: x, clientY: y,
            screenX: event.detail ? event.screenX : window.screenX + x,
            screenY: event.detail ? event.screenY : window.screenY + y,
        }));
    }

    function act(key, event) {
        // Start is a page above the rest; any other button leaves it.
        if (key === "start") { window.LumenSettings?.close(); return window.LumenStart?.toggle(); }
        window.LumenStart?.close();
        const i = TABS.indexOf(key);
        if (i >= 0) return tabs()[i]?.querySelector(".MenuButton")?.click();
        if (key === "add") return addGame(event);
        if (key === "downloads") {
            window.LumenSettings?.close();
            return steam().SteamUIStore?.Navigate("/library/downloads");
        }
        if (key === "friends") return document.getElementById("lumen-friends-dock") && window.__lumenFriendsDock?.toggle ? window.__lumenFriendsDock.toggle() : document.querySelector(".FriendsButton")?.click();
        if (key === "lumen") return window.LumenSettings?.toggle();
        window.LumenSettings?.close();
        if (key === "settings") return steam().SteamClient?.URL?.ExecuteSteamURL("steam://open/settings");
    }

    function button(key) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lumen-rail__btn";
        b.dataset.key = key;
        b.innerHTML = ICONS[key];
        b.addEventListener("click", event => act(key, event));
        return b;
    }

    function build() {
        const rail = document.createElement("nav");
        rail.className = "lumen-rail";
        const top = document.createElement("div");
        top.className = "lumen-rail__group";
        TOP.forEach(k => top.append(button(k)));
        const bottom = document.createElement("div");
        bottom.className = "lumen-rail__group";
        ["add", "downloads", "friends", "lumen", "settings"].forEach(k => bottom.append(button(k)));
        rail.append(top, bottom);
        return rail;
    }

    // Behind a store or community page Steam keeps its own page in the DOM and
    // only hides the container, so the downloads page can be there unseen.
    const local = () => document.querySelector(S(".LocalContentContainer"));
    function downloadsInFront() {
        if (!document.querySelector(".DownloadsPage")) return false;
        const box = local();
        return !box || getComputedStyle(box).display !== "none";
    }

    // Labels, the profile avatar and the active button follow Steam's state.
    function sync(rail) {
        const t = tabs();
        const downloads = downloadsInFront();
        rail.querySelectorAll(".lumen-rail__btn").forEach(b => {
            const key = b.dataset.key;
            const i = TABS.indexOf(key);
            const label = i >= 0 ? t[i]?.textContent.trim() : L[key];
            if (label && b.title !== label) { b.title = label; b.setAttribute("aria-label", label); }
            let on = i >= 0 ? !!t[i]?.matches(".Selected") : false;
            if (key === "downloads") on = downloads;
            else if (downloads) on = false;
            if (key === "start") on = !!document.querySelector(".lumen-start");
            else if (document.querySelector(".lumen-start")) on = false;
            // The Lumen settings page covers whatever is below it.
            if (document.querySelector(".lumen-settings")) on = key === "lumen";
            b.classList.toggle("is-active", on);
        });
        const src = document.querySelector(".TopBar .AccountMenu img.avatar, .TopBar .AccountMenu .avatar img")?.src;
        const prof = rail.querySelector('[data-key="profile"]');
        if (src && prof && prof.querySelector("img")?.src !== src) {
            prof.innerHTML = "";
            const img = document.createElement("img");
            img.src = src;
            img.alt = "";
            prof.append(img);
        }
    }

    let queued = false;
    function queue() {
        if (!queued) { queued = true; requestAnimationFrame(update); }
    }

    // Steam hides the container through its style, which the observer below
    // leaves out because styles change all the time elsewhere.
    let watched = null;
    const shown = new MutationObserver(queue);
    function watchLocal() {
        const box = local();
        if (box === watched) return;
        shown.disconnect();
        watched = box;
        if (box) shown.observe(box, { attributes: true, attributeFilter: ["style"] });
    }

    function update() {
        queued = false;
        const frame = host();
        let rail = document.querySelector(".lumen-rail");
        const on = enabled() && !!frame;
        document.documentElement.classList.toggle("lumen-rail-on", on);
        if (!on) { rail?.remove(); return; }
        if (!rail || rail.parentElement !== frame) {
            rail?.remove();
            rail = build();
            frame.prepend(rail);
        }
        watchLocal();
        sync(rail);
    }

    new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    update();
})();
