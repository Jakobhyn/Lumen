// Lumen: the in-game overlay (Shift+Tab).
// options/overlay-bar.css sets Steam's own clock, logo, buttons and toolbar
// into one bar at the bottom. This adds what Steam does not show there:
// labels, the session as hours and minutes, the total play time, and a mark on
// the buttons whose window is open. With the Game accent, the bar and the floating windows wear the game's color.
// A game is running, so it stays quiet: one look per minute and per change.
(() => {
    if (window.__lumenOverlay) return;
    window.__lumenOverlay = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const de = (new URLSearchParams(location.search).get("LANGUAGE") || "english") === "german";
    const T = de
        ? { time: "Uhrzeit", session: "Diese Sitzung", total: "Spielzeit", h: "Std.", min: "Min.", locale: "de" }
        : { time: "Time", session: "This session", total: "Play time", h: "h", min: "min", locale: "en" };

    const MINUTE = 60000;
    const POPUP_READY = 400;   // a new window may still be building its page
    const shared = window.opener || window;

    // The overlay of this very window: with two games running there are two.
    function instance() {
        try { return shared.SteamUIStore.WindowStore.GetWindowInstanceFromWindow(window); } catch { return null; }
    }

    // ---- session and play time ----
    const session = minutes => minutes < 60
        ? `${minutes} ${T.min}`
        : `${Math.floor(minutes / 60)} ${T.h} ${minutes % 60} ${T.min}`;
    const total = minutes => minutes < 60
        ? `${minutes} ${T.min}`
        : `${(minutes / 60).toLocaleString(T.locale, { maximumFractionDigits: 1 })} ${T.h}`;

    let times = null;   // { start, forever }, in seconds and minutes

    async function readTimes() {
        const overlay = instance();
        const appid = overlay?.params?.appid;
        if (!appid) return;
        let played = null;
        try { played = await shared.SteamClient.Apps.GetPlaytime(appid); } catch { /* Steam is busy: use what the overlay knows */ }
        const start = overlay.DesktopOverlay?.time_session_start ?? played?.rtLastTimePlayed;
        const forever = played?.nPlaytimeForever ?? overlay.DesktopOverlay?.playtime_forever;
        times = start ? { start, forever } : null;
        show();
    }

    function stat(name, label) {
        const box = document.createElement("div");
        box.className = `lumen-overlay-stat lumen-overlay-stat--${name}`;
        for (const [part, text] of [["label", label], ["value", ""]]) {
            const span = document.createElement("span");
            span.className = `lumen-overlay-stat__${part}`;
            span.textContent = text;
            box.append(span);
        }
        return box;
    }

    // Writes only what differs, so our own change does not wake the observer.
    function write(top, name, label, text) {
        let box = top.querySelector(`.lumen-overlay-stat--${name}`);
        if (text == null) return box?.remove();
        if (!box) top.append(box = stat(name, label));
        const value = box.lastElementChild;
        if (value.textContent !== text) value.textContent = text;
    }

    function show() {
        const top = document.querySelector(S(".TopSection"));
        const clock = top?.querySelector(S(".CurrentTime"))?.parentElement;
        if (!clock) return false;
        if (clock.dataset.lumenLabel !== T.time) clock.dataset.lumenLabel = T.time;
        if (times) {
            const minutes = Math.max(0, Math.floor((Date.now() / 1000 - times.start) / 60));
            write(top, "session", T.session, session(minutes));
            write(top, "total", T.total, times.forever == null ? null : total(times.forever));
        }
        // Marks that our session stands there; Steam's own line hides.
        if (top.hasAttribute("data-lumen-overlay") !== !!times) top.toggleAttribute("data-lumen-overlay", !!times);
        return true;
    }

    // ---- which windows are open ----
    // Steam names a toolbar button after its window. Its own class for an open
    // one is generated and not in Millennium's table, so ask Steam and mark it.
    function markOpen() {
        const overlay = instance()?.DesktopOverlay;
        if (!overlay?.BWindowVisible) return;
        for (const button of document.querySelectorAll(S(".ToolbarButton"))) {
            const open = [...button.classList].some(name => overlay.BWindowVisible(name));
            if (open === (button.getAttribute("aria-pressed") === "true")) continue;
            if (open) button.setAttribute("aria-pressed", "true");
            else button.removeAttribute("aria-pressed");
        }
    }

    // ---- the floating windows ----
    // Achievements, guides, friends, chats: each is a window of its own. Steam
    // ends their names with the overlay's process id. They get a mark, for the
    // round corners in client.css, and the game's color.
    let color = null, colorAsked = false;

    function floating() {
        const pid = instance()?.params?.browserInfo?.m_unPID;
        const popups = pid ? shared.g_PopupManager?.GetPopups?.() : null;
        return popups ? [...popups].map(p => p.window).filter(w => w && w !== window && w.name?.endsWith(`_uid${pid}`)) : [];
    }

    function dress() {
        for (const popup of floating()) {
            try {
                const root = popup.document.documentElement;
                if (!root.hasAttribute("data-lumen-overlay-window")) root.setAttribute("data-lumen-overlay-window", "");
                if (!color || root.style.getPropertyValue("--lumen-accent-preset") === color.accent) continue;
                root.style.setProperty("--lumen-accent-preset", color.accent);
                root.style.setProperty("--lumen-on-accent", color.ink);
            } catch { /* closing right now */ }
        }
    }

    // Only with the Game accent.
    function tint() {
        const lib = window.LumenGameColor;
        const appid = instance()?.params?.appid;
        if (colorAsked || !appid || !lib?.enabled()) return;
        colorAsked = true;
        lib.forApp(appid).then(found => {
            if (!found) return;
            color = found;
            lib.apply(color);
            dress();
        });
    }

    // The manager outlives this window, so it must not keep our callback.
    const created = shared.g_PopupManager?.AddPopupCreatedCallback?.(() => {
        if (window.closed) return created?.Unregister?.();
        dress();
        setTimeout(dress, POPUP_READY);
    });
    window.addEventListener("pagehide", () => created?.Unregister?.());

    // ---- keeping up with Steam ----
    let queued = false;
    function update() {
        queued = false;
        show();
        markOpen();
    }
    const schedule = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(update);
    };
    // Class changes too: a toolbar button lights up when its window opens.
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

    // At the start Steam and the other theme scripts may still be on their way.
    let tries = 0;
    (function start() {
        const found = show();
        markOpen();
        tint();
        dress();
        if (!times) readTimes();
        if ((!found || !times) && ++tries < 10) setTimeout(start, 1000);
    })();
    setInterval(readTimes, MINUTE);
})();
