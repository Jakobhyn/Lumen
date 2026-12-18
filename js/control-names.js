// Lumen: names and keyboard for Steam's icon-only controls.
// The game page's info and heart buttons have no name, and with the floating
// bottom bar the window buttons (Add a Game, Downloads, Friends & Chat) show
// only icons and cannot be reached by Tab. This gives each a name, a tooltip
// and, for the window buttons, Tab plus Enter/Space.
(() => {
    if (window.__lumenControlNames) return;
    window.__lumenControlNames = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const language = new URLSearchParams(location.search).get("LANGUAGE");
    const LABELS = {
        english: { favorite: "Favorite", info: "Game info" },
        german: { favorite: "Favorit", info: "Spielinfo" },
    };
    const label = LABELS[language] || LABELS.english;
    const keyed = new WeakSet();

    // Our own names are marked, so a name Steam gives is never overwritten.
    function name(el, text) {
        if (!el) return;
        const own = el.dataset.lumenNamed === "1";
        if (el.hasAttribute("aria-label") && !own) {
            if (!el.title) el.title = el.getAttribute("aria-label");
            return;
        }
        if (text) {
            if (el.getAttribute("aria-label") !== text) el.setAttribute("aria-label", text);
            if (el.title !== text) el.title = text;
            el.dataset.lumenNamed = "1";
        } else if (own) {
            el.removeAttribute("aria-label");
            el.removeAttribute("title");
            delete el.dataset.lumenNamed;
        }
    }

    function pressable(el) {
        if (el.tabIndex !== 0) el.tabIndex = 0;
        if (el.tagName !== "BUTTON" && !el.hasAttribute("role")) el.setAttribute("role", "button");
        if (keyed.has(el)) return;
        keyed.add(el);
        el.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            el.click();
        });
    }

    function update() {
        for (const b of document.querySelectorAll(S(".AppDetailsMain .RightControls .MenuButton"))) {
            if (b.matches(S(".FavoriteButton"))) name(b, label.favorite);
            else if (b.querySelector(S(".InfoIcon"))) name(b, label.info);
            else name(b, null);
        }
        for (const b of document.querySelectorAll(".BottomBar .AddGameButton, .BottomBar .FriendsButton, .BottomBar .DownloadStatus > div")) {
            pressable(b);
            // While a download runs, the pill shows the game and progress as text.
            name(b, b.querySelector(":scope > .Text, :scope > .Queue")?.textContent.trim() || null);
        }
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    update();
})();
