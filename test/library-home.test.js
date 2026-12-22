// js/library-home.js: the start page (greeting, Continue playing, recently played, downloads).
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const home = `<div class="Body InnerContainer"><div id="home"><div class="UpdatesContainer"></div><div class="Shelf"></div></div></div>`;
const now = Math.floor(Date.now() / 1000);

// Steam's library home as it is today (trimmed): hashed class names only, the
// roles, `.Panel`, `.Focusable` and `data-id` are what the theme can hold on to.
const card = n => `<div class="u7u Panel" role="listitem" tabindex="0"><div class="m1"><div class="x1"><img src="https://clan.fastly.steamstatic.com/images/${n}.jpg"></div></div><div class="t1">News ${n}</div></div>`;
const steamHome = (cards = 5) => `<div class="Body"><div class="r1"><div class="b300"><div class="Panel"><div class="hd">What's New</div><div role="list" aria-label="What's New" class="flexrow">${Array.from({ length: cards }, (_, i) => card(i + 1)).join("")}</div></div></div><div class="sw"><div class="addrow"></div><div class="shelves"><div class="Focusable" data-id="3"><div class="inner">My games</div></div><div class="Focusable" data-id="0"><div class="inner">Other</div></div></div></div></div></div>`;

// The shared Steam context the library reads its game data from.
function steam(apps, calls = [], extra = {}) {
    return {
        ...extra,
        collectionStore: { allAppsCollection: { allApps: apps } },
        appDetailsStore: {
            RequestAppDetails: id => calls.push(["details", id]),
            GetHeroImagesForAppId: id => ({ rgHeroImages: [`/assets/${id}/abc/library_hero.jpg?c=0`] }),
            GetLogoImagesForAppId: id => ({ rgLogoImages: [`/assets/${id}/def/logo.png?c=0`] }),
        },
        SteamClient: { Apps: { RunGame: (...args) => calls.push(["run", ...args]) } },
        SteamUIStore: { Navigate: path => calls.push(["nav", path]) },
    };
}

const games = [
    { appid: 10, display_name: "Older", app_type: 1, rt_last_time_played: now - 86400 * 30, minutes_playtime_forever: 600, installed: true },
    { appid: 20, display_name: "Elden Ring", app_type: 1, rt_last_time_played: now - 7200, minutes_playtime_forever: 2058, installed: true },
    { appid: 30, display_name: "A tool", app_type: 4, rt_last_time_played: now, minutes_playtime_forever: 5 },
    { appid: 40, display_name: "Hidden", app_type: 1, rt_last_time_played: now - 60, visible_in_game_list: false },
];

function client(apps, { language = "english", calls, extra, rail = false, hour, html = home } = {}) {
    const w = page(html, { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });
    Object.defineProperty(w, "opener", { value: steam(apps, calls, extra), configurable: true });
    if (rail) w.document.documentElement.classList.add("lumen-rail-on");
    if (hour != null) {
        // The greeting asks for "now"; pin its hour (relative times keep the real clock).
        const Real = w.Date;
        w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 13, hour, 30); } };
    }
    return w;
}

// Steam's friends and downloads as the start page reads them.
const friend = (name, game, status = "Online") => ({ display_name: name, current_game_name: game || "", localized_online_status: status, persona: { m_strAvatarHash: `hash-${name}` } });
const extras = (over = {}) => ({
    friendStore: { m_FriendsUIFriendStore: { self: { display_name: "Test" }, online_friends: [friend("Zed"), friend("Ann", "Hades"), friend("Bob", "Balatro")] } },
    appStore: { GetAppOverviewByAppID: id => ({ display_name: `App ${id}` }) },
    downloadsStore: {
        CurrentViewingDownloadOverview: { update_appid: 0, update_state: "None" },
        RecentlyCompleted: [{ appid: 7, completed: true, completed_time: now - 3600 }, { appid: 8, completed: false }],
        QueuedTransfers: [],
    },
    ...over,
});

test("shows the most recently played visible game above What's New", async () => {
    const w = client(games);
    load(w, "js/library-home.js");
    await tick(30);
    const banner = w.document.querySelector(".lumen-continue");
    assert.ok(banner);
    assert.strictEqual(banner.closest(".lumen-home").nextElementSibling.className, "UpdatesContainer");
    assert.strictEqual(banner.dataset.appid, "20");
    assert.strictEqual(banner.querySelector(".lumen-continue__name").textContent, "Elden Ring");
    assert.strictEqual(banner.querySelector(".lumen-continue__meta").textContent, "Last played 2 hours ago · 34.3 h played");
    assert.strictEqual(banner.querySelector(".lumen-continue__art").getAttribute("src"), "https://steamloopback.host/assets/20/abc/library_hero.jpg?c=0");
});

test("Play starts the game and the second button opens its page", async () => {
    const calls = [];
    const w = client(games, { calls });
    load(w, "js/library-home.js");
    await tick(30);
    w.document.querySelector(".lumen-continue__play").click();
    w.document.querySelector(".lumen-continue__page").click();
    assert.deepStrictEqual(calls.filter(c => c[0] !== "details"), [["run", "20", "", -1, 100], ["nav", "/library/app/20"]]);
});

test("labels follow Steam's language, and a game that is not installed offers Install", async () => {
    const w = client([{ ...games[1], installed: false }], { language: "german" });
    load(w, "js/library-home.js");
    await tick(30);
    const banner = w.document.querySelector(".lumen-continue");
    assert.strictEqual(banner.getAttribute("aria-label"), "Weiterspielen");
    assert.strictEqual(banner.querySelector(".lumen-continue__label"), null);
    assert.strictEqual(banner.querySelector(".lumen-continue__play").textContent, "Installieren");
    assert.match(banner.querySelector(".lumen-continue__meta").textContent, /^Zuletzt gespielt vor 2 Stunden · 34,3 Std\. gespielt$/);
});

test("follows a newly played game and stays single", async () => {
    const apps = games.map(g => ({ ...g }));
    const w = client(apps);
    load(w, "js/library-home.js");
    await tick(30);
    apps[0].rt_last_time_played = now;
    w.document.querySelector(".Shelf").append(w.document.createElement("div"));
    await tick(30);
    const banners = w.document.querySelectorAll(".lumen-continue");
    assert.strictEqual(banners.length, 1);
    assert.strictEqual(banners[0].dataset.appid, "10");
});

test("no played games, no banner", async () => {
    const w = client([{ appid: 1, display_name: "New", app_type: 1, rt_last_time_played: 0 }]);
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-continue"), null);
});

const text = (w, sel) => w.document.querySelector(sel)?.textContent;

test("the greeting follows the time of day", async () => {
    const cases = [[5, "Good morning"], [11, "Good morning"], [12, "Good afternoon"], [17, "Good afternoon"], [18, "Good evening"], [21, "Good evening"], [22, "Good night"], [3, "Good night"]];
    for (const [hour, greeting] of cases) {
        const w = client(games, { hour, extra: extras() });
        load(w, "js/library-home.js");
        await tick(30);
        assert.strictEqual(text(w, ".lumen-home__greeting"), `${greeting}, Test`, `at ${hour}:30`);
    }
});

test("the greeting speaks German and shows the date in German", async () => {
    const w = client(games, { hour: 8, language: "german", extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-home__greeting"), "Guten Morgen, Test");
    assert.strictEqual(text(w, ".lumen-home__date"), "Sonntag, 13. Dezember");
    for (const [hour, greeting] of [[13, "Guten Tag"], [19, "Guten Abend"], [0, "Gute Nacht"]]) {
        const v = client(games, { hour, language: "german", extra: extras() });
        load(v, "js/library-home.js");
        await tick(30);
        assert.strictEqual(text(v, ".lumen-home__greeting"), `${greeting}, Test`);
    }
});

test("without a name in the client the greeting stands alone", async () => {
    const w = client(games, { hour: 20, extra: extras({ friendStore: undefined }) });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-home__greeting"), "Good evening");
});

test("downloads: absent when nothing loads and nothing was updated", async () => {
    const w = client(games, { extra: extras({ downloadsStore: { CurrentViewingDownloadOverview: { update_appid: 0, update_state: "None" }, RecentlyCompleted: [], QueuedTransfers: [] } }) });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-card--downloads"), null);
});

test("downloads: recently updated games show without an idle line, then an active download with progress", async () => {
    const idle = client(games, { extra: extras() });
    load(idle, "js/library-home.js");
    await tick(30);
    assert.strictEqual(idle.document.querySelector(".lumen-card--downloads .lumen-card__empty"), null);
    assert.deepStrictEqual([...idle.document.querySelectorAll(".lumen-updated__name")].map(n => n.textContent), ["App 7"]);
    assert.strictEqual(text(idle, ".lumen-updated__when"), "1 hour ago");

    const busy = extras();
    busy.downloadsStore.CurrentViewingDownloadOverview = { update_appid: 9, update_state: "Downloading", overall_percent_complete: 0.4, update_network_bytes_per_second: 5242880, paused: false };
    busy.downloadsStore.QueuedTransfers = [{}, {}];
    const w = client(games, { extra: busy });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-download__name"), "App 9");
    assert.strictEqual(w.document.querySelector(".lumen-download__fill").style.width, "40%");
    assert.strictEqual(text(w, ".lumen-download__meta"), "Downloading · 5.0 MB/s · 40 %");
    assert.strictEqual(text(w, ".lumen-card__note"), "2 in queue");
});

test("a click on Downloads opens the downloads page", async () => {
    const calls = [];
    const w = client(games, { calls, extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    w.document.querySelector(".lumen-card--downloads").click();
    assert.deepStrictEqual(calls.filter(c => c[0] === "nav"), [["nav", "/library/downloads"]]);
});

test("the start page has no recent row; the library has the shelf instead", async () => {
    const w = client(games, { html: steamHome(), extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-home .lumen-recent--played"), null);
    assert.strictEqual(w.document.querySelector(".lumen-home .lumen-shelf"), null);
    assert.strictEqual(shelfNames(w).length, 2);
});

test("with the sidebar the home is a page of its own, opened and closed through LumenStart", async () => {
    const w = client(games, { rail: true, extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-home"), null, "nothing above What's New");
    w.LumenStart.open();
    await tick(30);
    const start = w.document.querySelector("body > .lumen-start");
    assert.ok(start.querySelector(".lumen-continue"));
    w.LumenStart.toggle();
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
});

test("with the sidebar, Steam's start opens the page once the library is up", async () => {
    const w = client(games, { rail: true, extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
    const list = w.document.createElement("div");
    list.className = "LeftListSizableContainer";
    w.document.body.append(list);
    await tick(30);
    assert.ok(w.document.querySelector(".lumen-start"));
    // Closed by the user, it stays closed.
    w.LumenStart.close();
    list.dataset.x = "1";
    w.document.body.append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
});

test("Escape closes the start page", async () => {
    const w = client(games, { rail: true, extra: extras() });
    load(w, "js/library-home.js");
    w.LumenStart.open();
    w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" }));
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
});

test("leaving the start page for a game closes it", async () => {
    const calls = [];
    const w = client(games, { rail: true, calls, extra: extras() });
    load(w, "js/library-home.js");
    w.LumenStart.open();
    await tick(30);
    w.document.querySelector(".lumen-continue__page").click();
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
    w.LumenStart.open();
    await tick(30);
    w.document.querySelector(".lumen-continue__play").click();
    assert.strictEqual(w.document.querySelector(".lumen-start"), null);
    assert.deepStrictEqual(calls.filter(c => c[0] === "nav"), [["nav", "/library/app/20"]]);
});

const library = [
    ...games,
    { appid: 50, display_name: "Fresh", app_type: 1, rt_last_time_played: 0, installed: true, rt_purchased_time: now - 86400 * 3, size_on_disk: 2 * 1073741824 },
    { appid: 60, display_name: "Backlog", app_type: 1, rt_last_time_played: 0, installed: false, rt_purchased_time: now - 86400 * 400 },
];

test("the page takes the hero art as its backdrop", async () => {
    const w = client(games, { rail: true, extra: extras() });
    load(w, "js/library-home.js");
    w.LumenStart.open();
    await tick(30);
    w.document.querySelector(".lumen-continue__art").dispatchEvent(new w.Event("load"));
    assert.match(w.document.querySelector(".lumen-start").style.getPropertyValue("--lumen-start-art"), /library_hero\.jpg/);
});

test("Steam starting on the store still opens the start page, after going to the library", async () => {
    const calls = [];
    const w = client(games, { rail: true, calls, extra: extras() });
    const local = w.document.createElement("div");
    local.className = "LocalContentContainer";
    local.style.display = "none";
    w.document.body.append(local);
    load(w, "js/library-home.js");
    const list = w.document.createElement("div");
    list.className = "LeftListSizableContainer";
    w.document.body.append(list);
    await tick(30);
    assert.ok(w.document.querySelector(".lumen-start"));
    assert.deepStrictEqual(calls.filter(c => c[0] === "nav"), [["nav", "/library/home"]]);
});

const hoverOn = (w, el) => el.dispatchEvent(new w.MouseEvent("mouseenter"));

test("hovering a recently played game shows when, how long and whether it is installed", async () => {
    const apps = games.map(g => ({ ...g }));
    apps[0].minutes_playtime_last_two_weeks = 120;
    apps[0].size_on_disk = 3 * 1073741824;
    const w = client(apps, { language: "german", extra: extras(), html: steamHome() });
    load(w, "js/library-home.js");
    await tick(30);
    hoverOn(w, w.document.querySelectorAll(".lumen-shelf__game")[1]);
    const lines = [...w.document.querySelectorAll(".lumen-tip > div")].map(d => d.textContent);
    assert.strictEqual(lines[0], "Older");
    assert.match(lines[1], /^Zuletzt gespielt: .+ \(letzten Monat\)$/);
    assert.deepStrictEqual(lines.slice(2), ["Gesamte Spielzeit: 10 Std.", "Letzte 2 Wochen: 2 Std.", "Installiert · 3 GB belegt"]);
});

test("the start page has no friends card and no numbers strip", async () => {
    const w = client(games, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.ok(w.document.querySelector(".lumen-continue"));
    for (const sel of [".lumen-card--friends", ".lumen-stats", ".lumen-friend"]) assert.strictEqual(w.document.querySelector(sel), null, sel);
});

// Fourteen games played in the last two weeks: the hero and the recent row take the first thirteen.
const busy = [
    ...library,
    { appid: 70, display_name: "Also fresh", app_type: 1, rt_last_time_played: 0, installed: true },
    { appid: 80, display_name: "Hidden fresh", app_type: 1, rt_last_time_played: 0, installed: true, visible_in_game_list: false },
    { appid: 90, display_name: "Fresh tool", app_type: 4, rt_last_time_played: 0, installed: true },
    ...Array.from({ length: 14 }, (_, i) => ({ appid: 100 + i, display_name: `Played ${i + 1}`, app_type: 1, rt_last_time_played: now - 86400 * (i + 1), installed: true })),
];
const readyNames = w => [...w.document.querySelectorAll(".lumen-recent--ready .lumen-recent__name")].map(n => n.textContent);

test("ready to play lists installed games not shown above: never played first, then longest ago", async () => {
    const w = client(busy, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-recent--ready .lumen-recent__title"), "Ready to play");
    assert.deepStrictEqual(readyNames(w), ["Also fresh", "Fresh", "Older", "Played 14", "Played 13"]);
    const lines = [...w.document.querySelectorAll(".lumen-recent--ready .lumen-recent__when")].map(n => n.textContent);
    assert.deepStrictEqual(lines.slice(0, 3), ["Not played yet", "Not played yet", "last month"]);
});

test("ready to play never repeats the hero or the twelve games played after it", async () => {
    const w = client(busy, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    const newest = busy.filter(a => a.app_type === 1 && a.rt_last_time_played && a.visible_in_game_list !== false).sort((a, b) => b.rt_last_time_played - a.rt_last_time_played).slice(0, 13).map(a => a.display_name);
    assert.strictEqual(newest.length, 13);
    assert.deepStrictEqual(readyNames(w).filter(n => newest.includes(n)), []);
});

test("ready to play skips games that are not installed, tools and hidden games", async () => {
    const w = client(busy, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    for (const name of ["Backlog", "Fresh tool", "Hidden fresh", "A tool", "Hidden"]) assert.ok(!readyNames(w).includes(name), name);
});

test("ready to play still shows with only one played game", async () => {
    const w = client([games[1], { appid: 50, display_name: "Fresh", app_type: 1, rt_last_time_played: 0, installed: true }], { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-recent--played"), null);
    assert.deepStrictEqual(readyNames(w), ["Fresh"]);
});

test("ready to play is absent, without a heading, when nothing qualifies", async () => {
    const w = client(games, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-recent--ready"), null);
});

test("ready to play speaks German", async () => {
    const w = client(busy, { language: "german", extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-recent--ready .lumen-recent__title"), "Bereit zum Spielen");
    assert.strictEqual(text(w, ".lumen-recent--ready .lumen-recent__when"), "Noch nicht gespielt");
});

test("downloads appear and go away while the page is open", async () => {
    const extra = extras({ downloadsStore: { CurrentViewingDownloadOverview: { update_appid: 0, update_state: "None" }, RecentlyCompleted: [], QueuedTransfers: [] } });
    const w = client(games, { extra });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-card--downloads"), null);
    extra.downloadsStore.CurrentViewingDownloadOverview = { update_appid: 9, update_state: "Downloading", overall_percent_complete: 0.1, paused: false };
    w.document.body.append(w.document.createElement("div"));
    await tick(30);
    assert.ok(w.document.querySelector(".lumen-card--downloads .lumen-download"));
    extra.downloadsStore.CurrentViewingDownloadOverview = { update_appid: 0, update_state: "None" };
    w.document.body.append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-card--downloads"), null);
});

test("tags Steam's news list and the container of its shelves, whatever the language", async () => {
    const w = client(games, { html: steamHome(), extra: extras() });
    w.document.querySelector("[role=list]").setAttribute("aria-label", "Neuigkeiten");
    load(w, "js/library-home.js");
    await tick(30);
    const news = w.document.querySelector(".lumen-news");
    assert.ok(news);
    assert.strictEqual(news.getAttribute("role"), "list");
    assert.strictEqual(news.children.length, 5);
    const shelves = w.document.querySelector(".lumen-shelves");
    assert.ok(shelves);
    assert.strictEqual(shelves.querySelector(":scope > .Focusable[data-id='3']").textContent, "My games");
});

test("the large news card gets the bigger picture once that is loaded, and keeps the small one without it", async () => {
    const w = client(games, { html: steamHome(), extra: extras() });
    const imgs = [...w.document.querySelectorAll('[role="list"] img[src*="clan"]')];
    const small = "https://clan.steamstatic.com/images/1/abc_400x225.jpg";
    imgs.forEach(img => { img.src = small; });
    const loads = [];
    w.Image = class { set src(v) { this.url = v; loads.push(this); } get src() { return this.url; } };
    load(w, "js/library-home.js");
    await tick(30);
    assert.deepStrictEqual(loads.map(l => l.url), ["https://clan.steamstatic.com/images/1/abc.jpg"]);
    assert.strictEqual(imgs[0].src, small);
    w.document.body.append(w.document.createElement("div"));
    await tick(30);
    assert.strictEqual(loads.length, 1);
    loads[0].onload();
    assert.strictEqual(imgs[0].src, "https://clan.steamstatic.com/images/1/abc.jpg");
    assert.strictEqual(imgs[1].src, small);
});

test("lists that are not the news are not tagged", async () => {
    const html = `<div role="list"><div role="listitem" class="Panel">a</div></div>${steamHome(2)}`;
    const w = client(games, { html, extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-news").length, 1);
    assert.strictEqual(w.document.querySelector(".lumen-news").children.length, 2);
});

// ---- The "Recently played" shelf in Steam's library home ----
const played = n => Array.from({ length: n }, (_, i) => ({ appid: 100 + i, display_name: `Game ${i + 1}`, app_type: 1, rt_last_time_played: now - 3600 * (i + 1), minutes_playtime_forever: 60, installed: true }));
const shelfNames = w => [...w.document.querySelectorAll(".lumen-shelf__name")].map(n => n.textContent);

test("shelf shows the five most recently played games, newest first, before My games", async () => {
    const w = client(played(7), { html: steamHome(), extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.deepStrictEqual(shelfNames(w), ["Game 1", "Game 2", "Game 3", "Game 4", "Game 5"]);
    const shelves = w.document.querySelector(".lumen-shelves");
    assert.strictEqual(shelves.firstElementChild.className, "lumen-shelf");
    assert.strictEqual(shelves.firstElementChild.nextElementSibling.dataset.id, "3");
    assert.strictEqual(text(w, ".lumen-shelf__title"), "Recently played");
    assert.strictEqual(text(w, ".lumen-shelf__when"), "1 hour ago");
});

test("shelf title follows Steam's language", async () => {
    const w = client(played(2), { html: steamHome(), extra: extras(), language: "german" });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-shelf__title"), "Zuletzt gespielt");
});

test("shelf shows fewer than five games when fewer were played", async () => {
    const w = client(played(2), { html: steamHome(), extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(shelfNames(w).length, 2);
});

test("no shelf and no heading when nothing was played yet", async () => {
    const w = client([{ appid: 1, display_name: "New", app_type: 1 }], { html: steamHome(), extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-shelf"), null);
});

test("the shelf comes back once after Steam re-renders its shelves", async () => {
    const w = client(played(3), { html: steamHome(), extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    w.document.querySelector(".lumen-shelf").remove();
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-shelf").length, 1);
});

test("a click on a shelf game opens its page and Play runs it", async () => {
    const calls = [];
    const w = client(played(3), { html: steamHome(), extra: extras(), calls });
    load(w, "js/library-home.js");
    await tick(30);
    w.document.querySelector(".lumen-shelf__game").click();
    w.document.querySelector(".lumen-shelf__play").click();
    assert.deepStrictEqual(calls.filter(c => c[0] === "nav"), [["nav", "/library/app/100"]]);
    assert.deepStrictEqual(calls.filter(c => c[0] === "run"), [["run", "100", "", -1, 100]]);
});

test("the shelf is in the library with the sidebar on, too", async () => {
    const w = client(played(3), { html: steamHome(), extra: extras(), rail: true });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(shelfNames(w).length, 3);
});

test("every cover sits in a frame of its own, so its art can grow inside it", async () => {
    // The shelf sits inside Steam's library home, the ready-to-play row on the start page.
    for (const [row, options] of [["lumen-shelf", { html: steamHome() }], ["lumen-recent", {}]]) {
        const w = client(busy, { extra: extras(), ...options });
        load(w, "js/library-home.js");
        await tick(30);
        const covers = w.document.querySelectorAll(`.${row}__cover`);
        assert.ok(covers.length, row);
        for (const cover of covers) assert.ok(cover.parentElement.classList.contains(`${row}__frame`), row);
    }
});
