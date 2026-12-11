// js/library-trailer.js on a trimmed copy of a library game page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const gamePage = appid => `
<div class="AppDetailsMain">
  <div class="TopCapsule"><div class="HeaderBackgroundImage">
    <div class="ImgContainer"><img class="ImgSrc" src="/assets/${appid}/abc/library_hero.jpg?c=1"></div>
  </div></div>
</div>`;

const movies = {
    1942280: [
        { id: 1, highlight: false, dash_h264: "https://video.test/1942280/other/dash_h264.mpd" },
        { id: 2, highlight: true, dash_h264: "https://video.test/1942280/main/dash_h264.mpd" },
    ],
    1030300: [{ id: 3, highlight: true, dash_h264: "https://video.test/1030300/main/dash_h264.mpd" }],
    999: [],
};

function client(appid, { language = "english", before } = {}) {
    const w = page(gamePage(appid), { url: `https://steamloopback.host/index.html?LANGUAGE=${language}` });
    const requests = [];
    w.fetch = async u => {
        requests.push(u);
        const id = /appids=(\d+)/.exec(u)[1];
        return { json: async () => ({ [id]: { success: true, data: { movies: movies[id] } } }) };
    };
    const played = [];
    const options = [];
    const released = [];
    w.LumenDash = {
        play: async (video, manifest, opts) => { played.push(manifest); options.push(opts); return true; },
        release: video => released.push(video),
    };
    before?.(w);
    load(w, "js/library-trailer.js");
    return { w, requests, played, options, released };
}

const videos = w => [...w.document.querySelectorAll(".lumen-trailer")];

test("plays the store's highlighted trailer over the hero art", async () => {
    const { w, played, requests } = client(1942280);
    await tick(50);
    assert.match(requests[0], /store\.steampowered\.com\/api\/appdetails\?appids=1942280&filters=movies/);
    assert.deepStrictEqual(played, ["https://video.test/1942280/main/dash_h264.mpd"]);
    const v = videos(w);
    assert.strictEqual(v.length, 1);
    assert.ok(v[0].muted && v[0].loop);
    assert.strictEqual(v[0].parentElement.className, "HeaderBackgroundImage");
});

test("switching games swaps the trailer", async () => {
    const { w, played } = client(1942280);
    await tick(50);
    w.document.querySelector(".AppDetailsMain").outerHTML = gamePage(1030300);
    await tick(50);
    assert.strictEqual(videos(w).length, 1);
    assert.strictEqual(played.at(-1), "https://video.test/1030300/main/dash_h264.mpd");
});

test("background trailers keep only their opening minute", async () => {
    const { options } = client(1942280);
    await tick(50);
    assert.strictEqual(options[0].seconds, 60);
});

test("a trailer Steam dropped with the old game page gives its memory back", async () => {
    const { w, released } = client(1942280);
    await tick(50);
    const old = videos(w)[0];
    w.document.querySelector(".AppDetailsMain").outerHTML = gamePage(1030300);
    await tick(50);
    assert.ok(released.includes(old));
    assert.strictEqual(videos(w).length, 1);
});

test("a hidden window drops the trailer after a while and brings it back when shown", async t => {
    const { w, released, played } = client(1942280);
    await tick(50);
    const old = videos(w)[0];
    let hidden = false;
    Object.defineProperty(w.document, "hidden", { get: () => hidden });
    t.mock.timers.enable({ apis: ["setTimeout"] });
    hidden = true;
    w.document.dispatchEvent(new w.Event("visibilitychange"));
    t.mock.timers.tick(30000);
    t.mock.timers.reset();
    assert.ok(released.includes(old));
    assert.strictEqual(videos(w).length, 0);
    hidden = false;
    w.document.dispatchEvent(new w.Event("visibilitychange"));
    await tick(50);
    assert.strictEqual(videos(w).length, 1);
    assert.strictEqual(played.length, 2);
});

test("games without trailers keep the art and ask the store only once", async () => {
    const { w, played, requests } = client(999);
    await tick(50);
    w.document.body.append(w.document.createElement("div")); // unrelated DOM churn
    await tick(50);
    assert.strictEqual(videos(w).length, 0);
    assert.deepStrictEqual(played, []);
    assert.strictEqual(requests.length, 1);
});

test("a re-rendered header gets the trailer back without asking the store again", async () => {
    const { w, played, requests } = client(1942280);
    await tick(50);
    videos(w)[0].remove(); // Steam re-rendering drops our element
    await tick(50);
    assert.strictEqual(videos(w).length, 1);
    assert.strictEqual(played.length, 2);
    assert.strictEqual(requests.length, 1);
});

test("pages that are not a game page are left alone", async () => {
    const w = page(`<div class="LibraryHome"></div>`, { url: "https://steamloopback.host/index.html" });
    let fetched = false;
    w.fetch = async () => { fetched = true; };
    load(w, "js/library-trailer.js");
    await tick(50);
    assert.strictEqual(fetched, false);
});

// ---- the pause button ----

const toggle = w => w.document.querySelector(".lumen-trailer-toggle");

test("a trailer comes with a pause button", async () => {
    const { w } = client(1942280);
    await tick(50);
    assert.strictEqual(w.document.querySelectorAll(".lumen-trailer-toggle").length, 1);
    assert.strictEqual(toggle(w).getAttribute("aria-pressed"), "false");
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Pause trailer");
    assert.strictEqual(toggle(w).title, "Pause trailer");
});

test("the button speaks German", async () => {
    const { w } = client(1942280, { language: "german" });
    await tick(50);
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Trailer anhalten");
});

test("pausing stops the trailer and is remembered", async () => {
    const paused = [];
    const { w } = client(1942280, { before: w => { w.HTMLMediaElement.prototype.pause = function () { paused.push(this); }; } });
    await tick(50);
    toggle(w).click();
    assert.ok(paused.includes(videos(w)[0]));
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), "1");
    assert.strictEqual(toggle(w).getAttribute("aria-pressed"), "true");
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Play trailer");
});

test("a remembered pause keeps the next game still", async () => {
    const { w, played } = client(1942280, { before: w => w.localStorage.setItem("lumen.trailerPaused", "1") });
    await tick(50);
    w.document.body.append(w.document.createElement("div")); // DOM churn must not start it
    await tick(50);
    assert.deepStrictEqual(played, []);
    assert.strictEqual(videos(w).length, 0);
    assert.strictEqual(w.document.querySelectorAll(".lumen-trailer-toggle").length, 1);
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Play trailer");
    toggle(w).click();
    await tick(50);
    assert.deepStrictEqual(played, ["https://video.test/1942280/main/dash_h264.mpd"]);
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), null);
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Pause trailer");
});

test("coming back into view does not restart a paused trailer", async () => {
    let onView = null;
    const plays = [];
    const { w } = client(1942280, { before: w => {
        w.IntersectionObserver = class { constructor(cb) { onView = cb; } observe() {} unobserve() {} disconnect() {} };
        w.HTMLMediaElement.prototype.play = function () { plays.push(this); return Promise.resolve(); };
    } });
    await tick(50);
    toggle(w).click();
    const before = plays.length;
    onView([{ isIntersecting: true, target: videos(w)[0] }]);
    assert.strictEqual(plays.length, before);
});

test("no trailer, no button", async () => {
    const { w } = client(999);
    await tick(50);
    assert.strictEqual(toggle(w), null);
});

test("a game without a trailer loses the button of the game before", async () => {
    const { w } = client(1942280);
    await tick(50);
    assert.ok(toggle(w));
    // Steam can keep the header and only swap the picture.
    w.document.querySelector(".ImgSrc").setAttribute("src", "/assets/999/abc/library_hero.jpg?c=1");
    await tick(50);
    assert.strictEqual(toggle(w), null);
    assert.strictEqual(videos(w).length, 0);
});

test("the button sits in the header capsule, outside the moving picture", async () => {
    // Steam's Classic header moves .HeaderBackgroundImage with a transform, which
    // traps anything inside it under Steam's own logo controls.
    const { w } = client(1942280);
    await tick(50);
    assert.ok(toggle(w).parentElement.classList.contains("TopCapsule"));
    assert.strictEqual(w.document.querySelectorAll(".lumen-trailer-toggle").length, 1);
});

// ---- Trailer autoplay: Off ----

function clientManual(appid, extra = {}) {
    return client(appid, { ...extra, before: w => {
        w.document.documentElement.style.setProperty("--lumen-autoplay", "off");
        extra.before?.(w);
    } });
}

test("autoplay off: the art stays still and the button offers to play", async () => {
    const { w, played, requests } = clientManual(1942280);
    await tick(50);
    assert.deepStrictEqual(played, []);
    assert.strictEqual(videos(w).length, 0);
    assert.strictEqual(requests.length, 1, "the trailer is still looked up so the button can start it");
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Play trailer");
});

test("autoplay off: the button starts the trailer, and a second click stops it again", async () => {
    const { w, played } = clientManual(1942280);
    await tick(50);
    toggle(w).click();
    await tick(50);
    assert.deepStrictEqual(played, ["https://video.test/1942280/main/dash_h264.mpd"]);
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), "0");
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Pause trailer");
    toggle(w).click();
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), null, "back to the default, nothing to remember");
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Play trailer");
});

test("autoplay off: a trailer the viewer started keeps playing on the next game", async () => {
    const { w, played } = clientManual(1942280, { before: w => w.localStorage.setItem("lumen.trailerPaused", "0") });
    await tick(50);
    assert.strictEqual(played.length, 1);
    assert.strictEqual(toggle(w).getAttribute("aria-label"), "Pause trailer");
});

test("autoplay on stays the default: no variable, the trailer plays", async () => {
    const { w, played } = client(1942280);
    await tick(50);
    assert.strictEqual(played.length, 1);
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), null);
});
