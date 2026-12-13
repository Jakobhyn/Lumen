// Lumen: the start page. A greeting that follows the time of day, the game
// you played last (art, logo, when, Play), who is online, what is
// downloading and a row of recently played games.
// With the sidebar (side-rail.js) it is a page of its own, opened by the
// rail's Start button and shown when Steam opens; without the sidebar it
// sits above What's New on the library home.
// Everything comes from the shared Steam context (window.opener).
(() => {
    if (window.__lumenHome) return;
    window.__lumenHome = true;

    const language = new URLSearchParams(location.search).get("LANGUAGE") || "english";
    const english = {
        label: "Continue playing", play: "Play", install: "Install", page: "Game page", hours: n => `${n} h played`, last: "Last played",
        morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night",
        friends: "Friends online", nobody: "Nobody is online right now", inGame: "In game",
        downloads: "Downloads", idle: "Nothing downloading", updated: "Recently updated", downloading: "Downloading", paused: "Paused",
        queue: n => `${n} in queue`, recent: "Recently played",
        twoWeeks: "Last 2 weeks", installed: "Installed", owned: "In your library", unplayed: "Not played yet",
        hoursShort: n => `${n} h`, disk: n => `${n} GB on disk`,
        lastPlayedOn: "Last played", total: "Total playtime", notInstalled: "Not installed",
        playing: "Playing", yours: n => `You have played it for ${n} h`, notOwned: "Not in your library",
    };
    const t = {
        german: {
            label: "Weiterspielen", play: "Spielen", install: "Installieren", page: "Spieleseite", hours: n => `${n} Std. gespielt`, last: "Zuletzt gespielt",
            morning: "Guten Morgen", day: "Guten Tag", evening: "Guten Abend", night: "Gute Nacht",
            friends: "Freunde online", nobody: "Gerade ist niemand online", inGame: "Im Spiel",
            downloads: "Downloads", idle: "Nichts im Download", updated: "Zuletzt aktualisiert", downloading: "Lädt herunter", paused: "Pausiert",
            queue: n => `${n} in der Warteschlange`, recent: "Zuletzt gespielt",
            twoWeeks: "Letzte 2 Wochen", installed: "Installiert", owned: "In deiner Bibliothek", unplayed: "Noch nicht gespielt",
            hoursShort: n => `${n} Std.`, disk: n => `${n} GB belegt`,
            lastPlayedOn: "Zuletzt gespielt", total: "Gesamte Spielzeit", notInstalled: "Nicht installiert",
            playing: "Spielt", yours: n => `Du hast es ${n} Std. gespielt`, notOwned: "Nicht in deiner Bibliothek",
        },
    }[language] || english;
    const locale = { german: "de", french: "fr", spanish: "es", italian: "it", dutch: "nl", polish: "pl" }[language] || "en";
    const CDN = "https://shared.steamstatic.com/store_item_assets/steam/apps";

    const shared = () => window.opener || window;

    // Leaving the start page for a game or the downloads page closes it.
    const go = path => { close(); shared().SteamUIStore?.Navigate(path); };

    // ---- A small card with more about what the pointer is on ----

    let tipEl = null;

    function hideTip() { tipEl?.remove(); tipEl = null; }

    // lines: [[text, class?], ...]; the first is the title.
    function showTip(target, lines) {
        hideTip();
        const tip = el("div", "lumen-tip");
        tip.setAttribute("role", "tooltip");
        lines.forEach(([text, cls], i) => tip.append(el("div", i === 0 ? "lumen-tip__title" : `lumen-tip__line${cls ? ` ${cls}` : ""}`, text)));
        document.body.append(tip);
        const r = target.getBoundingClientRect();
        const w = tip.offsetWidth, h = tip.offsetHeight;
        const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
        const top = r.bottom + 8 + h > window.innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 8;
        tip.style.left = `${left}px`;
        tip.style.top = `${top}px`;
        tipEl = tip;
    }

    function hover(target, lines) {
        if (!target.hasAttribute("tabindex") && target.tagName !== "BUTTON") target.tabIndex = 0;
        target.addEventListener("mouseenter", () => showTip(target, lines()));
        target.addEventListener("focus", () => showTip(target, lines()));
        target.addEventListener("mouseleave", hideTip);
        target.addEventListener("blur", hideTip);
    }

    const hoursOf = minutes => (Math.round((minutes || 0) / 6) / 10).toLocaleString(locale);
    const dateOf = seconds => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(seconds * 1000));

    function friendLines(f) {
        const lines = [[f.display_name || ""]];
        const game = f.current_game_name;
        lines.push([game ? `${t.playing}: ${game}` : (f.localized_online_status || ""), game ? "lumen-tip__line--game" : ""]);
        const rich = typeof f.current_game_rich_presence === "string" ? f.current_game_rich_presence : "";
        if (rich) lines.push([rich]);
        const id = f.persona?.m_unGamePlayedAppID;
        if (game && id) {
            const own = shared().appStore?.GetAppOverviewByAppID?.(id);
            lines.push([own ? t.yours(hoursOf(own.minutes_playtime_forever)) : t.notOwned]);
        }
        return lines;
    }

    function gameLines(app) {
        const lines = [[app.display_name]];
        lines.push([`${t.lastPlayedOn}: ${dateOf(app.rt_last_time_played)} (${ago(app.rt_last_time_played)})`]);
        lines.push([`${t.total}: ${t.hoursShort(hoursOf(app.minutes_playtime_forever))}`]);
        if (app.minutes_playtime_last_two_weeks) lines.push([`${t.twoWeeks}: ${t.hoursShort(hoursOf(app.minutes_playtime_last_two_weeks))}`]);
        const gb = Math.round((Number(app.size_on_disk) || 0) / 1073741824);
        lines.push([isInstalled(app) ? `${t.installed}${gb ? ` · ${t.disk(gb.toLocaleString(locale))}` : ""}` : t.notInstalled]);
        return lines;
    }

    // Games that show in the game list.
    function allGames() {
        const s = shared();
        const apps = s.collectionStore?.allAppsCollection?.allApps || s.appStore?.allApps || [];
        return apps.filter(a => a.app_type === 1 && a.visible_in_game_list !== false);
    }

    // Most recently played first.
    const recentGames = () => allGames().filter(a => a.rt_last_time_played).sort((a, b) => b.rt_last_time_played - a.rt_last_time_played);

    const isInstalled = a => (a.installed ?? a.per_client_data?.[0]?.installed) === true;

    function libraryStats(games) {
        const twoWeeks = games.reduce((sum, a) => sum + (a.minutes_playtime_last_two_weeks || 0), 0);
        const installed = games.filter(isInstalled);
        const bytes = installed.reduce((sum, a) => sum + (Number(a.size_on_disk) || 0), 0);
        return {
            twoWeeks: Math.round(twoWeeks / 6) / 10,
            installed: installed.length,
            gb: Math.round(bytes / 1073741824),
            owned: games.length,
            unplayed: games.filter(a => !a.rt_last_time_played).length,
        };
    }

    // The part of the day sets the greeting.
    function greeting(hour) {
        if (hour >= 5 && hour < 12) return t.morning;
        if (hour >= 12 && hour < 18) return t.day;
        if (hour >= 18 && hour < 22) return t.evening;
        return t.night;
    }

    // The name comes from the signed-in Steam account, never from the theme.
    function ownName() {
        try { return shared().friendStore?.m_FriendsUIFriendStore?.self?.display_name || ""; } catch { return ""; }
    }

    function ago(seconds) {
        const diff = seconds - Date.now() / 1000;
        const steps = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
        const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
        for (const [unit, size] of steps) if (Math.abs(diff) >= size) return rtf.format(Math.round(diff / size), unit);
        return rtf.format(0, "minute");
    }

    // Hero and logo: the library knows the exact (hashed) files once a game's
    // details are loaded; before that only older games have them at the
    // plain CDN path. Try each source in turn, and ask once more after the
    // details had time to load.
    function images(appid, kind) {
        const store = shared().appDetailsStore;
        let list = [];
        try {
            list = kind === "hero" ? store?.GetHeroImagesForAppId?.(appid)?.rgHeroImages : store?.GetLogoImagesForAppId?.(appid)?.rgLogoImages;
        } catch { /* details not ready */ }
        const local = (list || []).map(u => u.startsWith("/") ? `https://steamloopback.host${u}` : u);
        return [...local, `${CDN}/${appid}/${kind === "hero" ? "library_hero.jpg" : "logo.png"}`];
    }

    function load(img, appid, kind, onFail) {
        let urls = images(appid, kind), i = 0, retried = false;
        img.onerror = () => {
            if (++i < urls.length) img.src = urls[i];
            else if (!retried) {
                retried = true;
                setTimeout(() => { urls = images(appid, kind); i = 0; img.src = urls[0]; }, 1500);
            } else {
                img.onerror = null;
                onFail?.();
            }
        };
        img.src = urls[0];
    }

    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    };

    // With the "Game" accent, the banner's Play takes the game's colour, like
    // its page does.
    function tint(banner) {
        const color = window.LumenGameColor?.enabled() ? banner.lumenColor : null;
        for (const [name, value] of [["--lumen-accent", color?.accent], ["--lumen-on-accent", color?.ink]]) {
            if (value) banner.style.setProperty(name, value);
            else banner.style.removeProperty(name);
        }
    }

    function build(app) {
        const banner = el("section", "lumen-continue");
        banner.dataset.appid = app.appid;

        try { shared().appDetailsStore?.RequestAppDetails?.(app.appid); } catch { /* best effort */ }
        const art = el("img", "lumen-continue__art");
        art.alt = "";
        art.addEventListener("load", () => {
            // The start page takes the art as a soft backdrop.
            banner.closest(".lumen-start")?.style.setProperty("--lumen-start-art", `url("${art.currentSrc || art.src}")`);
            window.LumenGameColor?.fromImage(art.src, app.appid).then(color => { banner.lumenColor = color; tint(banner); });
        });
        load(art, app.appid, "hero", () => { art.src = `${CDN}/${app.appid}/header.jpg`; });

        const body = el("div", "lumen-continue__body");
        const name = el("h2", "lumen-continue__name", app.display_name);
        const logo = el("img", "lumen-continue__logo");
        logo.alt = app.display_name;
        logo.onload = () => name.replaceWith(logo);
        load(logo, app.appid, "logo");

        const hours = Math.round((app.minutes_playtime_forever || 0) / 6) / 10;
        const meta = el("p", "lumen-continue__meta", `${t.last} ${ago(app.rt_last_time_played)} · ${t.hours(hours.toLocaleString(locale))}`);

        const actions = el("div", "lumen-continue__actions");
        const installed = app.installed ?? app.per_client_data?.[0]?.installed;
        const play = el("button", "lumen-continue__play", installed === false ? t.install : t.play);
        play.type = "button";
        play.onclick = () => { close(); shared().SteamClient?.Apps?.RunGame(String(app.appid), "", -1, 100); };
        const page = el("button", "lumen-continue__page", t.page);
        page.type = "button";
        page.onclick = () => go(`/library/app/${app.appid}`);
        actions.append(play, page);

        body.append(name, meta, actions);
        // The art and Play already say what this is; the label is for screen readers.
        banner.setAttribute("aria-label", t.label);
        banner.append(art, el("div", "lumen-continue__shade"), body);
        return banner;
    }

    // ---- Side cards and the recent row ----

    const appName = id => shared().appStore?.GetAppOverviewByAppID?.(id)?.display_name || "";

    function onlineFriends() {
        let list = [];
        try { list = shared().friendStore?.m_FriendsUIFriendStore?.online_friends || []; } catch { /* not loaded */ }
        // Friends in a game first, then by name.
        return [...list].sort((a, b) => !!b.current_game_name - !!a.current_game_name || (a.display_name || "").localeCompare(b.display_name || ""));
    }

    function friendsCard() {
        const list = onlineFriends();
        const card = el("section", "lumen-card lumen-card--friends");
        const head = el("h3", "lumen-card__title", t.friends);
        head.append(el("span", "lumen-card__count", String(list.length)));
        card.append(head);
        if (!list.length) { card.append(el("p", "lumen-card__empty", t.nobody)); return card; }
        const rows = el("ul", "lumen-card__list");
        for (const f of list.slice(0, 6)) {
            const row = el("li", f.current_game_name ? "lumen-friend lumen-friend--playing" : "lumen-friend");
            const hash = f.persona?.m_strAvatarHash;
            const avatar = el("img", "lumen-friend__avatar");
            avatar.alt = "";
            if (hash) avatar.src = `https://avatars.steamstatic.com/${hash}_medium.jpg`;
            const text = el("div", "lumen-friend__text");
            text.append(el("span", "lumen-friend__name", f.display_name || ""));
            const game = f.current_game_name;
            const status = el("span", "lumen-friend__status", game || f.localized_online_status || "");
            if (game) status.classList.add("lumen-friend__status--game");
            text.append(status);
            row.append(avatar, text);
            hover(row, () => friendLines(f));
            rows.append(row);
        }
        card.append(rows);
        return card;
    }

    function downloadCard() {
        const store = shared().downloadsStore;
        const card = el("section", "lumen-card lumen-card--downloads");
        card.append(el("h3", "lumen-card__title", t.downloads));
        let ov = null, done = [], queued = 0;
        try {
            ov = store?.CurrentViewingDownloadOverview;
            done = (store?.RecentlyCompleted || []).filter(r => r.completed).slice(0, 4);
            queued = (store?.QueuedTransfers?.length || 0) + (store?.ScheduledTransfers?.length || 0);
        } catch { /* not loaded */ }
        const active = ov && ov.update_appid > 0 && ov.update_state !== "None";
        if (active) {
            const row = el("div", "lumen-download");
            const art = el("img", "lumen-download__art");
            art.alt = "";
            art.src = `${CDN}/${ov.update_appid}/header.jpg`;
            const info = el("div", "lumen-download__info");
            info.append(el("span", "lumen-download__name", appName(ov.update_appid)));
            const pct = Math.max(0, Math.min(1, ov.overall_percent_complete || 0));
            const bar = el("div", "lumen-download__bar");
            const fill = el("span", "lumen-download__fill");
            fill.style.width = `${(pct * 100).toFixed(1)}%`;
            bar.append(fill);
            const rate = ov.update_network_bytes_per_second || 0;
            const state = ov.paused ? t.paused : `${t.downloading}${rate ? ` · ${(rate / 1048576).toFixed(1)} MB/s` : ""}`;
            info.append(bar, el("span", "lumen-download__meta", `${state} · ${Math.round(pct * 100)} %`));
            row.append(art, info);
            card.append(row);
        } else {
            card.append(el("p", "lumen-card__empty", queued ? t.queue(queued) : t.idle));
        }
        if (active && queued) card.append(el("p", "lumen-card__note", t.queue(queued)));
        if (done.length) {
            card.append(el("h4", "lumen-card__sub", t.updated));
            const rows = el("ul", "lumen-card__list");
            for (const r of done) {
                const row = el("li", "lumen-updated");
                const icon = el("img", "lumen-updated__icon");
                icon.alt = "";
                icon.src = `${CDN}/${r.appid}/header.jpg`;
                row.append(icon, el("span", "lumen-updated__name", appName(r.appid)), el("span", "lumen-updated__when", ago(r.completed_time)));
                rows.append(row);
            }
            card.append(rows);
        }
        card.onclick = () => go("/library/downloads");
        return card;
    }

    // Portrait cover: the library's own URL first (it knows the exact file),
    // then Steam's cached copy, then the plain CDN path and the wide header.
    function coverUrls(app) {
        const store = shared().appStore;
        const urls = [];
        for (const fn of ["GetVerticalCapsuleURLForApp", "GetCachedVerticalCapsuleURL"]) {
            try {
                const u = store?.[fn]?.(app);
                if (u) urls.push(u.startsWith("/") ? `https://steamloopback.host${u}` : u);
            } catch { /* not available */ }
        }
        urls.push(`${CDN}/${app.appid}/library_600x900.jpg`, `${CDN}/${app.appid}/header.jpg`);
        return urls;
    }

    // A row of portrait covers: a title, then each game with a line under it.
    function coverRow(title, games, line, mod) {
        const section = el("section", `lumen-recent lumen-recent--${mod}`);
        section.append(el("h3", "lumen-recent__title", title));
        const row = el("ul", "lumen-recent__row");
        for (const app of games) {
            const item = el("li", "lumen-recent__item");
            const button = el("button", "lumen-recent__game");
            button.type = "button";
            button.title = app.display_name;
            button.onclick = () => go(`/library/app/${app.appid}`);
            hover(button, () => gameLines(app));
            const cover = el("img", "lumen-recent__cover");
            cover.alt = "";
            cover.loading = "lazy";
            const urls = coverUrls(app);
            let i = 0;
            cover.onerror = () => { if (++i < urls.length) cover.src = urls[i]; else cover.onerror = null; };
            cover.src = urls[0];
            button.append(cover, el("span", "lumen-recent__name", app.display_name), el("span", "lumen-recent__when", line(app)));
            item.append(button);
            row.append(item);
        }
        section.append(row);
        return section;
    }

    const recentRow = games => coverRow(t.recent, games, a => ago(a.rt_last_time_played), "played");

    const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const STAT_ICONS = {
        clock: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
        disk: icon('<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>'),
        grid: icon('<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>'),
        spark: icon('<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.8 6.8l2.4 2.4M14.8 14.8l2.4 2.4M17.2 6.8l-2.4 2.4M9.2 14.8l-2.4 2.4"/>'),
    };

    // One panel, four numbers, each with a round icon.
    function statsStrip(stats) {
        const tiles = [
            ["clock", t.twoWeeks, t.hoursShort(stats.twoWeeks.toLocaleString(locale)), ""],
            ["disk", t.installed, String(stats.installed), stats.gb ? t.disk(stats.gb.toLocaleString(locale)) : ""],
            ["grid", t.owned, stats.owned.toLocaleString(locale), ""],
            ["spark", t.unplayed, stats.unplayed.toLocaleString(locale), ""],
        ];
        const strip = el("section", "lumen-stats");
        for (const [key, label, value, note] of tiles) {
            const tile = el("div", "lumen-stat");
            const chip = el("span", "lumen-stat__icon");
            chip.innerHTML = STAT_ICONS[key];
            const text = el("div", "lumen-stat__text");
            text.append(el("span", "lumen-stat__value", value), el("span", "lumen-stat__label", label));
            if (note) text.append(el("span", "lumen-stat__note", note));
            tile.append(chip, text);
            strip.append(tile);
        }
        return strip;
    }

    // ---- The home ----

    function dateLine(now) {
        return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(now);
    }

    function head(now) {
        const header = el("header", "lumen-home__head");
        const name = ownName();
        header.append(el("h1", "lumen-home__greeting", name ? `${greeting(now.getHours())}, ${name}` : greeting(now.getHours())), el("span", "lumen-home__date", dateLine(now)));
        return header;
    }

    // Parts that change while the page is open are only swapped when their
    // content changed, so pictures do not flash.
    function swap(wrap, slot, key, make) {
        const holder = wrap.querySelector(`[data-slot="${slot}"]`);
        if (holder.dataset.key === key) return;
        holder.dataset.key = key;
        hideTip();
        holder.replaceChildren(make());
    }

    function fill(wrap, games) {
        const now = new Date();
        const name = ownName();
        swap(wrap, "head", `${greeting(now.getHours())}|${name}|${dateLine(now)}`, () => head(now));
        const friends = onlineFriends();
        swap(wrap, "friends", friends.slice(0, 6).map(f => `${f.display_name}:${f.current_game_name || f.localized_online_status}`).join("|") + friends.length, friendsCard);
        const store = shared().downloadsStore;
        const ov = store?.CurrentViewingDownloadOverview;
        const dKey = [ov?.update_appid, ov?.update_state, ov?.paused, Math.round((ov?.overall_percent_complete || 0) * 200), store?.QueuedTransfers?.length, (store?.RecentlyCompleted || []).filter(r => r.completed).slice(0, 4).map(r => r.appid).join()].join("|");
        swap(wrap, "downloads", dKey, downloadCard);
        const stats = libraryStats(allGames());
        swap(wrap, "stats", JSON.stringify(stats), () => statsStrip(stats));
        // More than fit: the row shows as many as the width allows.
        const rest = games.slice(1, 13);
        swap(wrap, "recent", rest.map(a => a.appid).join(), () => rest.length ? recentRow(rest) : document.createDocumentFragment());
    }

    // The page's own order: one wide stage (hero with the greeting on it), the
    // numbers laid half over its edge, the covers, then friends and
    // downloads side by side.
    function shell() {
        const wrap = el("div", "lumen-home");
        const slot = name => { const d = el("div"); d.dataset.slot = name; d.style.display = "contents"; return d; };
        const stage = el("div", "lumen-home__stage");
        stage.append(slot("hero"), slot("head"));
        const duo = el("div", "lumen-home__duo");
        duo.append(slot("friends"), slot("downloads"));
        wrap.append(stage, slot("stats"), slot("recent"), duo);
        return wrap;
    }

    // Sets up (or updates) the hero, cards and row inside a home block.
    function render(wrap, games) {
        const app = games[0];
        const slot = wrap.querySelector('[data-slot="hero"]');
        const banner = slot.querySelector(".lumen-continue");
        if (!app) slot.replaceChildren();
        else if (banner && banner.dataset.appid === String(app.appid)) tint(banner);
        else slot.replaceChildren(build(app));
        fill(wrap, games);
    }

    const railOn = () => document.documentElement.classList.contains("lumen-rail-on");

    // ---- As a page of its own (with the sidebar) ----

    let overlay = null;

    // Store and community pages are a browser view Steam draws above the
    // window's own content, so go to the library first.
    function leaveBrowserView() {
        const local = document.querySelector(".LocalContentContainer");
        if (local && getComputedStyle(local).display === "none") shared().SteamUIStore?.Navigate?.("/library/home");
    }

    function onKey(e) { if (e.key === "Escape") close(); }

    function open() {
        if (overlay) return;
        window.LumenSettings?.close?.();
        leaveBrowserView();
        overlay = el("div", "lumen-start");
        overlay.append(shell());
        document.body.append(overlay);
        document.addEventListener("keydown", onKey);
        mount();
    }

    function close() {
        hideTip();
        if (!overlay) return;
        document.removeEventListener("keydown", onKey);
        overlay.remove();
        overlay = null;
    }

    window.LumenStart = { open, close, toggle: () => (overlay ? close() : open()) };

    // Steam opens on this page: once the library is up, open it, also when
    // Steam itself would start on another page (open() goes to the library first).
    const started = Date.now();
    function openAtStart() {
        if (window.__lumenStartOpened || Date.now() - started > 20000) return;
        if (!railOn() || !document.querySelector(".LeftListSizableContainer")) return;
        window.__lumenStartOpened = true;
        open();
    }

    // ---- Without the sidebar: above What's New ----

    function mountInline(games) {
        const updates = document.querySelector(".UpdatesContainer");
        if (!updates) return;
        const current = updates.parentElement.querySelector(":scope > .lumen-home");
        if (!games.length) { current?.remove(); return; }
        const wrap = current || shell();
        if (!current) { wrap.classList.add("lumen-home--inline"); updates.before(wrap); }
        render(wrap, games);
    }

    function mount() {
        const games = recentGames();
        if (railOn()) {
            document.querySelectorAll(".lumen-home--inline").forEach(e => e.remove());
            if (overlay) render(overlay.firstElementChild, games);
            return;
        }
        close();
        mountInline(games);
    }

    let queued = false;
    new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; openAtStart(); mount(); });
    }).observe(document.body, { childList: true, subtree: true });
    // Friends and downloads change without the page changing.
    setInterval(mount, 5000);
    openAtStart();
    mount();
})();
