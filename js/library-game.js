// Lumen: a library game page belongs to its game.
// With the Game accent, the page takes its colour from the game's hero art
// (shared/game-color.js) and gives it back when you leave the page. On both
// library variants, a blurred, darkened copy of that art sits behind the
// whole page, so the game stays present below the first screen.
(() => {
    if (window.__lumenLibraryGame) return;
    window.__lumenLibraryGame = true;

    const APP_ID = /\/(?:assets|apps)\/(\d+)\//;
    let current;   // app id whose colour is wanted, null off a game page; unset at start

    // The backdrop sits in Steam's page frame (.AppDetailsTransitionGroup):
    // .AppDetailsMain itself is only 1px high, its content overflows it.
    function backdrop(main, url) {
        const host = main?.closest(".AppDetailsTransitionGroup") ?? main;
        let el = document.querySelector(".lumen-backdrop");
        if (!url) {
            el?.remove();
            main?.classList.remove("has-backdrop");
            return;
        }
        if (!el) {
            el = document.createElement("div");
            el.className = "lumen-backdrop";
            el.setAttribute("aria-hidden", "true");
        }
        if (host.firstElementChild !== el) host.prepend(el);
        const value = `url("${url.replace(/"/g, "%22")}")`;
        if (el.style.getPropertyValue("--lumen-backdrop") !== value) el.style.setProperty("--lumen-backdrop", value);
        main.classList.add("has-backdrop");
    }

    function color(appid, url) {
        if (appid === current) return;
        current = appid;
        const lib = window.LumenGameColor;
        if (!lib) return;
        if (!appid) { lib.apply(null); return; }
        lib.fromImage(url, appid).then(c => {
            if (current === appid) lib.apply(c);
        });
    }

    function update() {
        const main = document.querySelector(".AppDetailsMain");
        const img = main?.querySelector(".HeaderBackgroundImage .ImgContainer img:not(.ImgBlur)");
        const appid = img && APP_ID.exec(img.src)?.[1];
        backdrop(main, appid ? img.src : null);
        color(appid || null, appid ? img.src : null);
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    update();
})();
