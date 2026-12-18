// js/startup.js: the loading screen while the Steam window starts.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const client = html => page(html, { url: "https://steamloopback.host/index.html?LANGUAGE=english" });

test("covers a window that is still loading, and fades once the library is there", async () => {
    const w = client(`<div class="ContentFrame"></div>`);
    load(w, "js/startup.js");
    const splash = w.document.querySelector(".lumen-startup");
    assert.ok(splash);
    assert.ok(!splash.classList.contains("is-done"));
    w.document.querySelector(".ContentFrame").innerHTML = `<div class="TopBar"></div><div class="AppDetailsMain"></div>`;
    await tick(30);
    assert.ok(splash.classList.contains("is-done"));
    await tick(900);
    assert.strictEqual(w.document.querySelector(".lumen-startup"), null, "removed after the fade");
});

test("a window that is already drawn gets no loading screen", async () => {
    const w = client(`<div class="ContentFrame"><div class="TopBar"></div><div class="AppDetailsMain"></div></div>`);
    load(w, "js/startup.js");
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-startup"), null);
});

test("loading the script twice adds one loading screen", async () => {
    const w = client(`<div class="ContentFrame"></div>`);
    load(w, "js/startup.js");
    load(w, "js/startup.js");
    assert.strictEqual(w.document.querySelectorAll(".lumen-startup").length, 1);
});

test("a start on another page clears once the header has stood for a moment", async () => {
    const w = client(`<div class="ContentFrame"></div>`);
    load(w, "js/startup.js");
    w.document.querySelector(".ContentFrame").innerHTML = `<div class="TopBar"></div>`;
    await tick(30);
    assert.ok(!w.document.querySelector(".lumen-startup").classList.contains("is-done"), "not right away");
    await tick(2600);
    assert.ok(w.document.querySelector(".lumen-startup")?.classList.contains("is-done") ?? true);
});

// ---- Modes, greeting and the stats line ----

const sky = (html, { vars, lang = "english", hour = 19, opener } = {}) => {
    const w = page(html, { url: `https://steamloopback.host/index.html?LANGUAGE=${lang}`, vars });
    const RealDate = w.Date;
    w.Date = class extends RealDate {
        constructor(...a) { if (a.length) super(...a); else super(2026, 0, 1, hour, 30); }
    };
    if (opener) Object.defineProperty(w, "opener", { value: opener });
    load(w, "js/startup.js");
    return w;
};

const steam = ({ name = "NVHT", games = 0, online = 0 } = {}) => ({
    friendStore: { m_FriendsUIFriendStore: { self: { display_name: name }, online_friends: Array.from({ length: online }, () => ({})) } },
    collectionStore: { allAppsCollection: { allApps: Array.from({ length: games }, () => ({ app_type: 1 })) } },
});

const text = (w, sel) => w.document.querySelector(sel)?.textContent;

test("quiet mode keeps the mark and the old line", () => {
    const w = sky(`<div class="ContentFrame"></div>`, { vars: { "--lumen-startup": "quiet" } });
    const s = w.document.querySelector(".lumen-startup");
    assert.ok(s.classList.contains("lumen-startup--quiet"));
    assert.ok(s.querySelector(".lumen-startup__mark"));
    assert.strictEqual(s.textContent, "Steam is starting.");
    assert.strictEqual(s.querySelector(".lumen-startup__sky"), null);
});

test("no mode variable gives the constellation, and so does an unknown one", () => {
    for (const vars of [undefined, { "--lumen-startup": "fancy" }]) {
        const w = sky(`<div class="ContentFrame"></div>`, { vars });
        const s = w.document.querySelector(".lumen-startup");
        assert.ok(s.classList.contains("lumen-startup--constellation"));
        assert.ok(s.querySelector(".lumen-startup__sky"));
    }
});

test("the greeting follows the hour", () => {
    const at = h => text(sky(`<div class="ContentFrame"></div>`, { hour: h }), ".lumen-startup__greeting");
    assert.strictEqual(at(4), "Good night");
    assert.strictEqual(at(5), "Good morning");
    assert.strictEqual(at(11), "Good morning");
    assert.strictEqual(at(12), "Good afternoon");
    assert.strictEqual(at(17), "Good afternoon");
    assert.strictEqual(at(18), "Good evening");
    assert.strictEqual(at(21), "Good evening");
    assert.strictEqual(at(22), "Good night");
    assert.strictEqual(text(sky(`<div class="ContentFrame"></div>`, { lang: "german", hour: 18 }), ".lumen-startup__greeting"), "Guten Abend");
});

test("the greeting names the account, as plain text", () => {
    const w = sky(`<div class="ContentFrame"></div>`, { opener: steam({ name: "NVHT" }) });
    assert.strictEqual(text(w, ".lumen-startup__greeting"), "Good evening, NVHT");
    const x = sky(`<div class="ContentFrame"></div>`, { opener: steam({ name: "<b>x</b>" }) });
    assert.strictEqual(text(x, ".lumen-startup__greeting"), "Good evening, <b>x</b>");
    assert.strictEqual(x.document.querySelector(".lumen-startup__greeting b"), null);
});

test("the stats line shows what is known", () => {
    const line = (opts, lang) => text(sky(`<div class="ContentFrame"></div>`, { lang, opener: steam(opts) }), ".lumen-startup__stats");
    assert.strictEqual(line({ games: 4409, online: 12 }), "4,409 games · 12 friends online");
    assert.strictEqual(line({ games: 4409, online: 12 }, "german"), "4.409 Spiele · 12 Freunde online");
    assert.strictEqual(line({ games: 4409 }), "4,409 games");
    assert.strictEqual(line({}), "");
});

test("no Steam data does not throw", () => {
    const w = sky(`<div class="ContentFrame"></div>`, { opener: {} });
    assert.strictEqual(text(w, ".lumen-startup__greeting"), "Good evening");
    assert.strictEqual(text(w, ".lumen-startup__stats"), "");
    const n = sky(`<div class="ContentFrame"></div>`);
    assert.ok(n.document.querySelector(".lumen-startup"));
});

test("the stats line fills in when the stores load later", async () => {
    const opener = {};
    const w = sky(`<div class="ContentFrame"></div>`, { opener });
    assert.strictEqual(text(w, ".lumen-startup__stats"), "");
    Object.assign(opener, steam({ games: 12, online: 3 }));
    await tick(700);
    assert.strictEqual(text(w, ".lumen-startup__stats"), "12 games · 3 friends online");
    assert.match(text(w, ".lumen-startup__greeting"), /, NVHT$/);
});

test("a language without wording falls back to English", () => {
    const w = sky(`<div class="ContentFrame"></div>`, { lang: "french", hour: 9 });
    assert.strictEqual(text(w, ".lumen-startup__greeting"), "Good morning");
});
