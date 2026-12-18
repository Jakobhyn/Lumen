// Lumen: a library game page belongs to its game.
// With the Game accent, the page takes its colour from the game's hero art
// (shared/game-color.js) and gives it back when you leave the page. The same
// goes for a store game page, which is a browser view above the client: the
// rail, header and buttons around it wear the game's colour too.
(() => {
    if (window.__lumenLibraryGame) return;
    window.__lumenLibraryGame = true;
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const APP_ID = /\/(?:assets|apps|libraryhero)\/(\d+)\//;
    let current;   // app id whose colour is wanted, null off a game page; unset at start

    // Switching games, Steam is without the next one's art for a moment.
    // Giving the colour back right then would flash the light accent, so wait:
    // briefly once the page is gone, longer while a page is still loading.
    const LEFT_PAGE = 300, NO_ART = 2000;
    let clearing = null, clearingAfter;

    function color(appid, url, onPage, fromStore) {
        const lib = window.LumenGameColor;
        if (!appid) {
            const after = onPage ? NO_ART : LEFT_PAGE;
            if (current === null || (clearing && clearingAfter === after)) return;
            clearTimeout(clearing);
            clearingAfter = after;
            clearing = setTimeout(() => {
                clearing = null;
                current = null;
                lib?.apply(null);
            }, after);
            return;
        }
        clearTimeout(clearing);
        clearing = null;
        if (appid === current) return;
        current = appid;
        (fromStore ? lib?.forApp(appid) : lib?.fromImage(url, appid))?.then(c => {
            if (current === appid) lib.apply(c);
        });
    }

    // The store view is in front when the client's own content is hidden;
    // Millennium's browser manager knows its address.
    const STORE_APP = /^https:\/\/store\.steampowered\.com\/app\/(\d+)/;
    function storeView() {
        const local = document.querySelector(S(".LocalContentContainer"));
        if (!local || getComputedStyle(local).display !== "none") return null;
        const url = (window.opener || window).MainWindowBrowserManager?.m_URL;
        return { appid: STORE_APP.exec(typeof url === "string" ? url : "")?.[1] || null };
    }

    function update() {
        // In front of the client's own pages, the store view decides.
        const store = storeView();
        if (store) return color(store.appid, null, false, true);
        const main = document.querySelector(S(".AppDetailsMain"));
        const img = main?.querySelector(S(".HeaderBackgroundImage .ImgContainer img:not(.ImgBlur)"));
        const appid = img && APP_ID.exec(img.src)?.[1];
        color(appid || null, appid ? img.src : null, !!main);
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    update();
    // Going to another store page changes nothing in the client's own DOM.
    setInterval(update, 750);
})();
