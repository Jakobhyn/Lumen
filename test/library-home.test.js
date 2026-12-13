// js/library-home.js: the start page (greeting, Continue playing, friends, downloads, recently played).
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const home = `<div class="Body InnerContainer"><div id="home"><div class="UpdatesContainer"></div><div class="Shelf"></div></div></div>`;
const now = Math.floor(Date.now() / 1000);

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

function client(apps, { language = "english", calls, extra, rail = false, hour } = {}) {
    const w = page(home, { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });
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

test("friends online: the count, friends in a game first, and an empty state", async () => {
    const w = client(games, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(w, ".lumen-card--friends .lumen-card__count"), "3");
    const names = [...w.document.querySelectorAll(".lumen-friend__name")].map(n => n.textContent);
    assert.deepStrictEqual(names, ["Ann", "Bob", "Zed"]);
    assert.strictEqual(w.document.querySelector(".lumen-friend__status--game").textContent, "Hades");
    // Friends in a game are marked, so the page can colour them independent of the accent.
    assert.deepStrictEqual([...w.document.querySelectorAll(".lumen-friend--playing .lumen-friend__name")].map(n => n.textContent), ["Ann", "Bob"]);
    assert.strictEqual(w.document.querySelector(".lumen-friend__avatar").src, "https://avatars.steamstatic.com/hash-Ann_medium.jpg");

    const none = client(games, { language: "german", extra: extras({ friendStore: { m_FriendsUIFriendStore: { self: {}, online_friends: [] } } }) });
    load(none, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(none, ".lumen-card--friends .lumen-card__empty"), "Gerade ist niemand online");
});

test("downloads: idle with recently updated games, then an active download with progress", async () => {
    const idle = client(games, { extra: extras() });
    load(idle, "js/library-home.js");
    await tick(30);
    assert.strictEqual(text(idle, ".lumen-card--downloads .lumen-card__empty"), "Nothing downloading");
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

test("recently played lists the games after the one being continued, newest first", async () => {
    const w = client(games, { extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    const names = [...w.document.querySelectorAll(".lumen-recent__name")].map(n => n.textContent);
    assert.deepStrictEqual(names, ["Older"]);
    assert.strictEqual(text(w, ".lumen-recent__when"), "last month");
    assert.strictEqual(text(w, ".lumen-recent__title"), "Recently played");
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

test("library numbers: two weeks of play, installed with disk use, owned and not played yet", async () => {
    const apps = library.map(a => ({ ...a }));
    apps[1].minutes_playtime_last_two_weeks = 90;
    const w = client(apps, { language: "german", extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    const tiles = [...w.document.querySelectorAll(".lumen-stat")].map(t => [t.querySelector(".lumen-stat__label").textContent, t.querySelector(".lumen-stat__value").textContent]);
    assert.deepStrictEqual(tiles, [["Letzte 2 Wochen", "1,5 Std."], ["Installiert", "3"], ["In deiner Bibliothek", "4"], ["Noch nicht gespielt", "2"]]);
    assert.strictEqual(text(w, ".lumen-stat__note"), "2 GB belegt");
});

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

test("hovering a friend shows more: status, the game and what you played of it", async () => {
    const ann = { ...friend("Ann", "Hades"), current_game_rich_presence: "Biome: Tartarus", persona: { m_unGamePlayedAppID: 99 } };
    const extra = extras({
        friendStore: { m_FriendsUIFriendStore: { self: {}, online_friends: [ann, friend("Zed")] } },
        appStore: { GetAppOverviewByAppID: id => (id === 99 ? { display_name: "Hades", minutes_playtime_forever: 600 } : { display_name: `App ${id}` }) },
    });
    const w = client(games, { extra });
    load(w, "js/library-home.js");
    await tick(30);
    const rows = [...w.document.querySelectorAll(".lumen-friend")];
    hoverOn(w, rows[0]);
    const lines = [...w.document.querySelectorAll(".lumen-tip > div")].map(d => d.textContent);
    assert.deepStrictEqual(lines, ["Ann", "Playing: Hades", "Biome: Tartarus", "You have played it for 10 h"]);
    rows[0].dispatchEvent(new w.MouseEvent("mouseleave"));
    assert.strictEqual(w.document.querySelector(".lumen-tip"), null);
    hoverOn(w, rows[1]);
    assert.deepStrictEqual([...w.document.querySelectorAll(".lumen-tip > div")].map(d => d.textContent), ["Zed", "Online"]);
});

test("hovering a recently played game shows when, how long and whether it is installed", async () => {
    const apps = games.map(g => ({ ...g }));
    apps[0].minutes_playtime_last_two_weeks = 120;
    apps[0].size_on_disk = 3 * 1073741824;
    const w = client(apps, { language: "german", extra: extras() });
    load(w, "js/library-home.js");
    await tick(30);
    hoverOn(w, w.document.querySelector(".lumen-recent__game"));
    const lines = [...w.document.querySelectorAll(".lumen-tip > div")].map(d => d.textContent);
    assert.strictEqual(lines[0], "Older");
    assert.match(lines[1], /^Zuletzt gespielt: .+ \(letzten Monat\)$/);
    assert.deepStrictEqual(lines.slice(2), ["Gesamte Spielzeit: 10 Std.", "Letzte 2 Wochen: 2 Std.", "Installiert · 3 GB belegt"]);
});
