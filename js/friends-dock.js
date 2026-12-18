// Lumen: Steam's friends list in a column on the right of the main window,
// in the dark frame around the page (setting "Friends panel: Right side").
// The column folds to just the pictures and unfolds again. Steam's own Friends & Chat tree is
// mounted into a div Lumen owns, so groups, search, drag and drop, presence
// and the right-click menu are all Steam's. A click on a friend still opens
// Steam's chat window. If Steam's internals have changed and the mount
// function is not found, nothing is added and the Friends button keeps
// opening Steam's own window.
(() => {
    if (window.__lumenFriendsDock) return;

    const KEY = "lumen-friends-dock";
    const WIDTH_KEY = "lumen-list-width";
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js
    const root = document.documentElement;
    let host = null;
    let starting = null;
    let movingTimer = 0;
    const MOVE_MS = 240;   // a little over --lumen-dur

    const de = (new URLSearchParams(location.search).get("LANGUAGE") || "english") === "german";
    const LABEL = de ? { fold: "Freunde einklappen", unfold: "Freunde ausklappen", playing: "Spielt", online: "Online", offline: "Offline" } : { fold: "Fold friends", unfold: "Unfold friends", playing: "Playing", online: "Online", offline: "Offline" };

    const isOpen = () => localStorage.getItem(KEY) !== "collapsed";

    function apply() {
        if (!host) return;
        root.classList.add("lumen-dock-on");
        root.classList.toggle("lumen-dock-collapsed", !isOpen());
        const button = host.querySelector(".lumen-dock-toggle");
        button.setAttribute("aria-expanded", String(isOpen()));
        button.setAttribute("aria-label", isOpen() ? LABEL.fold : LABEL.unfold);
    }

    function toggle() {
        if (!host) return isOpen();
        localStorage.setItem(KEY, isOpen() ? "collapsed" : "open");
        // the CSS eases width and fades the tree while this class is on
        root.classList.add("lumen-dock-moving");
        clearTimeout(movingTimer);
        movingTimer = setTimeout(() => root.classList.remove("lumen-dock-moving"), MOVE_MS);
        apply();
        return isOpen();
    }

    // Steam's mount function: in the module that knows PopupFriendsListDimensions and elTarget, the
    // export that is a plain function of three arguments (friends, chats, target) mentioning elTarget.
    // Module ids and export names change with every Steam build, so it is found by that shape.
    function findMount(req) {
        for (const id of Object.keys(req.m || {})) {
            let source;
            try { source = String(req.m[id]); } catch { continue; }
            if (!source.includes("PopupFriendsListDimensions") || !source.includes("elTarget")) continue;
            let exported;
            try { exported = req(id); } catch { continue; }
            const fn = pickMount(exported);
            if (fn) return fn;
        }
        return null;
    }

    function pickMount(exported) {
        for (const name of Object.keys(exported || {})) {
            let fn;
            try { fn = exported[name]; } catch { continue; }
            if (typeof fn !== "function" || (fn.prototype && fn.prototype.render) || fn.length !== 3) continue;
            if (Function.prototype.toString.call(fn).includes("elTarget")) return fn;
        }
        return null;
    }

    // Newer Steam builds ship native ES modules (steamui/chunk~hash.js) instead of webpack. The chunk
    // is found among the scripts Steam's shared context loaded and imported inside that context, so
    // it is the module Steam itself runs (a copy imported here would be a second, separate one).
    async function findMountEsm(opener) {
        const urls = opener.performance.getEntriesByType("resource").map(e => e.name).filter(n => /\/chunk~[0-9a-f]+\.js(\?|$)/.test(n));
        for (const url of urls) {
            let text;
            try { text = await (await fetch(url)).text(); } catch { continue; }
            if (!text.includes("PopupFriendsListDimensions") || !text.includes("elTarget")) continue;
            try {
                const mount = pickMount(await opener.eval("(u => import(u))")(url));
                if (mount) return mount;
            } catch { /* not importable: try the next */ }
        }
        return null;
    }

    function webpackRequire(opener) {
        const chunk = opener && opener.webpackChunksteamui;
        if (!chunk || typeof chunk.push !== "function") return null;
        let req = null;
        chunk.push([[Symbol("lumen-friends-dock")], {}, r => { req = r; }]);
        return req;
    }

    function waitForApp(opener, timeout) {
        return new Promise(resolve => {
            const start = performance.now();
            (function poll() {
                const app = opener.g_FriendsUIApp;
                if (app && app.m_bReadyToRender && app.m_FriendStore && app.m_ChatStore) resolve(app);
                else if (performance.now() - start > timeout) resolve(null);
                else setTimeout(poll, 250);
            })();
        });
    }

    // Steam's mount renames the window "Friends List"; Lumen's own scripts and patches know it as "Steam".
    function keepTitle() {
        const title = document.title;
        const restore = () => { if (document.title !== title) document.title = title; };
        const element = document.querySelector("title") || document.head.appendChild(document.createElement("title"));
        const observer = new MutationObserver(restore);
        observer.observe(element, { childList: true, characterData: true, subtree: true });
        return { restore, stop: () => observer.disconnect() };
    }

    async function run({ timeout = 120000 } = {}) {
        const opener = window.opener;
        if (!opener) return false;
        let mount = null;
        try {
            const req = webpackRequire(opener);
            mount = req && findMount(req);
            if (!mount) mount = await findMountEsm(opener);
        } catch { /* Steam changed: no dock */ }
        if (!mount) return false;
        const app = await waitForApp(opener, timeout);
        if (!app) return false;
        const title = keepTitle();
        host = document.createElement("div");
        host.id = "lumen-friends-dock";
        for (const key of ["playing", "online", "offline"]) host.style.setProperty("--lumen-dock-l-" + key, JSON.stringify(LABEL[key]));
        const button = document.createElement("button");
        button.type = "button";
        button.className = "lumen-dock-toggle";
        button.addEventListener("click", toggle);
        const tree = document.createElement("div");
        tree.className = "lumen-dock-tree";
        host.append(button, tree);
        document.body.append(host);
        try {
            mount(app.m_FriendStore, app.m_ChatStore, tree);
        } catch {
            host.remove();
            host = null;
            title.restore();
            title.stop();
            return false;
        }
        title.restore();
        apply();
        watchList();
        opener.__lumenFriendsDockMounted = true;   // js/friends-dock-hide.js waits for this
        return true;
    }

    // Steam keeps the game list's width as a percentage of what the column leaves
    // over, so folding would move the list. It is turned into a width that only
    // the window and the percentage decide: "offset" is what was not the list's
    // row when the percentage was set. A drag writes a new percentage, which then
    // counts from the row as it is now, so the list stays under the pointer.
    function holdListWidth() {
        const list = document.querySelector(S(".LeftListSizableContainer"));
        const pct = parseFloat(list?.style.width);
        if (!pct) return;
        let held = null;
        try { held = JSON.parse(localStorage.getItem(WIDTH_KEY)); } catch { /* start over */ }
        if (held?.pct !== pct || !Number.isFinite(held.offset)) {
            const row = list.parentElement.clientWidth;
            if (!row) return;   // hidden: measured once it shows
            held = { pct, offset: window.innerWidth - row };
            localStorage.setItem(WIDTH_KEY, JSON.stringify(held));
        }
        const width = `calc((100vw - ${held.offset}px) * ${pct / 100})`;
        if (list.style.getPropertyValue("--lumen-list-w") !== width) list.style.setProperty("--lumen-list-w", width);
        if (!list.hasAttribute("data-lumen-list-w")) list.setAttribute("data-lumen-list-w", "");
    }

    // Steam re-renders the library, and a drag only changes the list's style.
    function watchList() {
        let queued = false;
        new MutationObserver(() => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => { queued = false; holdListWidth(); });
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
        holdListWidth();
    }

    // Once the column is there, Steam's Friends button (bottom bar) shows and hides it instead of opening the window.
    document.addEventListener("click", event => {
        if (!host || !event.target.closest || !event.target.closest(".FriendsButton")) return;
        event.preventDefault();
        event.stopPropagation();
        toggle();
    }, true);

    function start(options) {
        if (!starting) starting = run(options);
        return starting;
    }

    window.__lumenFriendsDock = { findMount, findMountEsm, start, toggle, isOpen };
    start(window.__lumenFriendsDockOptions);
})();
