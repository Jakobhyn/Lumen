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

function client(appid, { withLibrary = true } = {}) {
    const w = page(`<div class="AppDetailsTransitionGroup">${gamePage(appid)}</div>`, { url: "https://steamloopback.host/index.html" });
    const asked = [], applied = [], pending = {};
    if (withLibrary) {
        w.LumenGameColor = {
            fromImage: (url, id) => {
                asked.push([url, id]);
                return new Promise(resolve => { pending[id] = resolve; });
            },
            apply: c => applied.push(c),
        };
    }
    load(w, "js/library-game.js");
    return { w, asked, applied, pending };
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
