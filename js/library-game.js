// Lumen: a library game page belongs to its game.
// With the Game accent, the page takes its colour from the game's hero art
// (shared/game-color.js) and gives it back when you leave the page.
(() => {
    if (window.__lumenLibraryGame) return;
    window.__lumenLibraryGame = true;

    const APP_ID = /\/(?:assets|apps)\/(\d+)\//;
    let current;   // app id whose colour is wanted, null off a game page; unset at start

    // Switching games, Steam is without the next one's art for a moment.
    // Giving the colour back right then would flash the light accent, so wait:
    // briefly once the page is gone, longer while a page is still loading.
    const LEFT_PAGE = 300, NO_ART = 2000;
    let clearing = null, clearingAfter;

    function color(appid, url, onPage) {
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
        lib?.fromImage(url, appid).then(c => {
            if (current === appid) lib.apply(c);
        });
    }

    function update() {
        const main = document.querySelector(".AppDetailsMain");
        const img = main?.querySelector(".HeaderBackgroundImage .ImgContainer img:not(.ImgBlur)");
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
})();
