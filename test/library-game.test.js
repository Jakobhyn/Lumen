// js/library-game.js on a trimmed copy of a library game page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

// Steam's page frame is .AppDetailsTransitionGroup with .AppDetailsMain inside.
const gamePage = appid => `
<div class="AppDetailsMain">
  <div class="TopCapsule"><div class="HeaderBackgroundImage">
    <div class="ImgContainer">${appid ? `<img class="ImgSrc" src="/assets/${appid}/abc/library_hero.jpg?c=1">` : ""}</div>
  </div></div>
</div>`;

const color = (accent, ink = "#111111") => ({ accent, ink });

function client(appid, { withLibrary = true, store } = {}) {
    const w = page(`<div class="LocalContentContainer"><div class="AppDetailsTransitionGroup">${gamePage(appid)}</div></div>`, { url: "https://steamloopback.host/index.html" });
    const asked = [], applied = [], pending = {};
    // The script polls the store view's address; the tests run that poll by hand.
    const timer = { run: () => {} };
    w.setInterval = fn => { timer.run = fn; return 0; };
    if (store) {
        // The store is a browser view above the window's own content.
        Object.defineProperty(w, "opener", { value: { MainWindowBrowserManager: store } });
    }
    if (withLibrary) {
        w.LumenGameColor = {
            forApp: id => {
                asked.push(["store", id]);
                return new Promise(resolve => { pending[id] = resolve; });
            },
            fromImage: (url, id) => {
                asked.push([url, id]);
                return new Promise(resolve => { pending[id] = resolve; });
            },
            apply: c => applied.push(c),
        };
    }
    load(w, "js/library-game.js");
    return { w, asked, applied, pending, poll: () => timer.run() };
}

const main = w => w.document.querySelector(".AppDetailsMain");
const frame = w => w.document.querySelector(".AppDetailsTransitionGroup");

test("asks for the hero art's colour and applies it", async () => {
    const { asked, applied, pending } = client(620);
    await tick(30);
    assert.deepStrictEqual(asked[0], ["https://steamloopback.host/assets/620/abc/library_hero.jpg?c=1", "620"]);
    pending["620"](color("#54bcd4"));
    await tick(0);
    assert.deepStrictEqual(applied.at(-1), color("#54bcd4"));
});

test("a late colour from the game before is ignored", async () => {
    const { w, applied, pending } = client(620);
    await tick(30);
    main(w).outerHTML = gamePage(1030300);
    await tick(30);
    pending["1030300"](color("#d45e54"));
    await tick(0);
    pending["620"](color("#54bcd4"));
    await tick(0);
    assert.deepStrictEqual(applied.at(-1), color("#d45e54"));
});

// While Steam swaps pages, the next game's art is missing for a moment.
for (const [name, gap] of [["art still loading", gamePage(null)], ["no page yet", "<div></div>"]]) {
    test(`switching games keeps the colour until the next one is known (${name})`, async () => {
        const { w, applied, pending } = client(620);
        await tick(30);
        pending["620"](color("#54bcd4"));
        await tick(0);
        frame(w).innerHTML = gap;
        await tick(50);
        assert.deepStrictEqual(applied.at(-1), color("#54bcd4"));
        frame(w).innerHTML = gamePage(1030300);
        await tick(400);
        pending["1030300"](color("#d45e54"));
        await tick(0);
        assert.ok(!applied.includes(null), "never fell back to the light accent");
        assert.deepStrictEqual(applied.at(-1), color("#d45e54"));
    });
}

test("leaving the game page takes the colour back", async () => {
    const { w, applied, pending } = client(620);
    await tick(30);
    pending["620"](color("#54bcd4"));
    await tick(0);
    main(w).remove();
    await tick(400);
    assert.strictEqual(applied.at(-1), null);
});

// The page below the art is opaque, like the rest of the client.
test("adds nothing behind the page", async () => {
    const { w } = client(620);
    await tick(30);
    assert.strictEqual(frame(w).children.length, 1);
    assert.strictEqual(main(w).className, "AppDetailsMain");
});

test("a game without hero art gets the light accent", async () => {
    const { asked, applied } = client(null);
    await tick(2100);
    assert.strictEqual(asked.length, 0);
    assert.strictEqual(applied.at(-1), null);
});

test("works without LumenGameColor", async () => {
    const { w } = client(620, { withLibrary: false });
    await tick(30);
    assert.ok(main(w));
});

// ---- the store view: the same game colour for the whole client ----

const storeView = (w, on) => { w.document.querySelector(".LocalContentContainer").style.display = on ? "none" : ""; };

test("a store game page gives the client the game's colour", async () => {
    const store = { m_URL: "https://store.steampowered.com/app/1091500/Cyberpunk_2077/" };
    const { w, asked, applied, pending, poll } = client(null, { store });
    storeView(w, true);
    poll();
    await tick(0);
    assert.deepStrictEqual(asked.at(-1), ["store", "1091500"]);
    pending["1091500"](color("#f58a2a"));
    await tick(0);
    assert.deepStrictEqual(applied.at(-1), color("#f58a2a"));
});

test("a store page that is not a game gives the colour back", async () => {
    const store = { m_URL: "https://store.steampowered.com/app/1091500/Cyberpunk_2077/" };
    const { w, applied, pending, poll } = client(null, { store });
    storeView(w, true);
    poll();
    await tick(0);
    pending["1091500"](color("#f58a2a"));
    await tick(0);
    store.m_URL = "https://store.steampowered.com/";
    poll();
    await tick(400);
    assert.strictEqual(applied.at(-1), null);
});

test("the store's last page does not colour the library", async () => {
    const store = { m_URL: "https://store.steampowered.com/app/1091500/Cyberpunk_2077/" };
    const { w, asked, poll } = client(null, { store });
    storeView(w, false);
    poll();
    await tick(0);
    assert.deepStrictEqual(asked, []);
});

test("switching store games swaps the colour", async () => {
    const store = { m_URL: "https://store.steampowered.com/app/1091500/Cyberpunk_2077/" };
    const { w, asked, applied, pending, poll } = client(null, { store });
    storeView(w, true);
    poll();
    await tick(0);
    pending["1091500"](color("#f58a2a"));
    store.m_URL = "https://store.steampowered.com/app/620/Portal_2/";
    poll();
    await tick(0);
    pending["620"](color("#54bcd4"));
    await tick(0);
    assert.deepStrictEqual(asked.map(a => a[1]), ["1091500", "620"]);
    assert.deepStrictEqual(applied.at(-1), color("#54bcd4"));
});
