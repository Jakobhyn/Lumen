// Lumen: the right-click menu of a friend (client.css, "Friend menu").
// Steam's menu is a list of rows plus two submenus. Here the rows become
// Lumen's menu: a bar of quick actions on top, then rows with a glyph and a
// hint line, Block in red at the end. The rows stay Steam's own elements, so
// every click still does what Steam does. They are told apart by the React
// key Steam gives each row, never by their words (those change with the
// language). A row this script does not know stays where it is, unchanged.
(() => {
    if (window.__lumenFriendMenu) return;

    // Steam's row key -> what the row is
    const KINDS = {
        chat: "message", voicechat: "voice", viewprofile: "profile", quickaccess: "favorite", removefriend: "remove",
        findgamestoplay: "together", setnickname: "nickname", managecategories: "categorize", notifications: "notifications",
        "lumen-inventory": "inventory", "lumen-tradeoffer": "tradeoffer", block: "block",
        gamesections: "gametitle", joingame: "join", joinparty: "join", launchgame: "launch", watchgame: "watch",
        viewgameinfo: "info", viewstorepage: "store", viewcommunityhub: "hub",
        separator: "separator",
    };
    const BAR = ["message", "voice", "profile", "favorite", "remove"];

    const TEXT = {
        en: {
            message: "Message", voice: "Voice", profile: "Profile", favorite: "Favorite", remove: "Remove",
            together: "Find a game you both own",
            nickname: "A name only you see", categorize: "Sort them into your groups",
            notifications: "Sounds and alerts for them", inventory: "Their items on Steam",
            tradeoffer: "Swap items with them", block: "No messages, invites or requests",
        },
        de: {
            message: "Nachricht", voice: "Sprache", profile: "Profil", favorite: "Favorit", remove: "Entfernen",
            together: "Ein Spiel, das ihr beide habt",
            nickname: "Ein Name nur für dich", categorize: "In deine Gruppen sortieren",
            notifications: "Töne und Hinweise für diese Person", inventory: "Ihre Items auf Steam",
            tradeoffer: "Items tauschen", block: "Keine Nachrichten, Einladungen oder Anfragen",
        },
    };

    const language = () => {
        const name = (new URLSearchParams(location.search).get("LANGUAGE") || "").toLowerCase();
        return name === "german" ? "de" : "en";
    };

    // The React key of the nearest component that has one; tests have no React, they use data-key.
    function keyOf(el) {
        const prop = Object.keys(el).find(k => k.startsWith("__reactFiber"));
        for (let fiber = prop && el[prop], i = 0; fiber && i < 6; fiber = fiber.return, i++) {
            if (fiber.key) return String(fiber.key);
        }
        return el.getAttribute("data-key");
    }
    const kindOf = key => (key && KINDS[key]) || null;

    const make = (tag, className, text) => {
        const el = document.createElement(tag);
        el.className = className;
        if (text) el.textContent = text;
        return el;
    };

    function divider(after) {
        const el = make("div", "lumen-fm-divider");
        el.dataset.lumenAfter = after;
        return el;
    }

    function clear(menu) {
        menu.querySelectorAll(".lumen-fm-bar, .lumen-fm-divider, .lumen-fm-hint").forEach(el => el.remove());
        menu.querySelectorAll("[data-lumen-kind]").forEach(el => {
            delete el.dataset.lumenKind;
            el.removeAttribute("data-lumen-bar");
        });
    }

    function build(menu) {
        const contents = menu.querySelector(".contextMenuContents");
        if (!contents) return;
        const rows = [...contents.querySelectorAll('[role="menuitem"], [role="separator"]')];
        const keys = rows.map(keyOf);
        if (!keys.includes("chat") || !keys.includes("viewprofile")) return;

        const lang = language();
        const signature = lang + "|" + keys.join(",");
        if (menu.dataset.lumenFm === signature) return;
        clear(menu);
        menu.dataset.lumenFm = signature;
        menu.classList.add("lumen-fm");

        // Rows inside a wrapper (Steam groups the game rows) lay out as if they were direct children.
        for (const child of contents.children) {
            if (child.matches('[role="menuitem"], [role="separator"]') || child.classList.contains("lumen-fm-bar")) continue;
            child.dataset.lumenWrap = "";
        }

        const byKind = {};
        rows.forEach((row, i) => {
            const kind = kindOf(keys[i]);
            if (!kind) return;
            row.dataset.lumenKind = kind;
            byKind[kind] = row;
            if (TEXT[lang][kind] && !BAR.includes(kind)) row.append(make("span", "lumen-fm-hint", TEXT[lang][kind]));
        });

        const bar = make("div", "lumen-fm-bar");
        for (const kind of BAR) {
            const row = byKind[kind];
            if (!row) continue;
            row.dataset.lumenBar = "";
            const button = make("button", "lumen-fm-btn");
            button.type = "button";
            button.dataset.lumenKind = kind;
            button.append(make("span", "lumen-fm-glyph"), make("span", "lumen-fm-label", TEXT[lang][kind]));
            button.addEventListener("click", () => row.click());
            bar.append(button);
        }
        contents.prepend(bar);

        // Dividers: after the game rows (when there are some and rows follow), before Block.
        const hasGame = ["gametitle", "join", "launch", "watch", "info", "store", "hub"].some(k => byKind[k]);
        const hasRest = rows.some((row, i) => !["separator", "gametitle", "join", "launch", "watch", "info", "store", "hub"].includes(kindOf(keys[i]) || "") && !BAR.includes(kindOf(keys[i]) || ""));
        if (hasGame && hasRest) contents.append(divider("game"));
        if (byKind.block && rows.length > 1) contents.append(divider("rest"));
    }

    function scan() {
        document.querySelectorAll(".contextMenu").forEach(build);
    }

    let queued = false;
    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; scan(); });
    }

    window.__lumenFriendMenu = { keyOf, kindOf, build };
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    scan();
})();
