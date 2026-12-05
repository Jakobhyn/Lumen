// js/library-game.js on a trimmed copy of a library game page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

// Steam's page frame is .AppDetailsTransitionGroup; .AppDetailsMain inside it is
// only 1px high, so the backdrop lives in the frame.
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

test("leaving the game page takes the colour back", async () => {
    const { w, applied, pending } = client(620);
    await tick(30);
    pending["620"](color("#54bcd4"));
    await tick(0);
    main(w).remove();
    await tick(30);
    assert.strictEqual(applied.at(-1), null);
});

test("draws one blurred backdrop of the hero art", async () => {
    const { w } = client(620);
    await tick(30);
    const backdrops = w.document.querySelectorAll(".lumen-backdrop");
    assert.strictEqual(backdrops.length, 1);
    assert.strictEqual(frame(w).firstElementChild, backdrops[0]);
    assert.strictEqual(backdrops[0].getAttribute("aria-hidden"), "true");
    assert.match(backdrops[0].style.getPropertyValue("--lumen-backdrop"), /\/assets\/620\/abc\/library_hero\.jpg/);
    assert.ok(main(w).classList.contains("has-backdrop"));
    main(w).querySelector(".TopCapsule").append(w.document.createElement("span"));
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-backdrop").length, 1);
});

test("switching games swaps the backdrop", async () => {
    const { w } = client(620);
    await tick(30);
    main(w).outerHTML = gamePage(1030300);
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-backdrop").length, 1);
    assert.match(w.document.querySelector(".lumen-backdrop").style.getPropertyValue("--lumen-backdrop"), /1030300/);
});

test("leaving the game page removes the backdrop", async () => {
    const { w } = client(620);
    await tick(30);
    main(w).remove();
    await tick(30);
    assert.strictEqual(w.document.querySelector(".lumen-backdrop"), null);
});

test("a game without hero art gets no backdrop and the light accent", async () => {
    const { w, asked, applied } = client(null);
    await tick(30);
    assert.strictEqual(w.document.querySelector('.lumen-backdrop[style*="url"]'), null);
    assert.ok(!main(w).classList.contains("has-backdrop"));
    assert.strictEqual(asked.length, 0);
    assert.strictEqual(applied.at(-1), null);
});

test("works without LumenGameColor", async () => {
    const { w } = client(620, { withLibrary: false });
    await tick(30);
    assert.strictEqual(w.document.querySelectorAll(".lumen-backdrop").length, 1);
});
