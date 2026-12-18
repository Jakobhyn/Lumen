// store/hero.js on a trimmed copy of a real store page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const carousel = JSON.stringify({
    appName: "Brotato",
    trailers: [{ featured: true, poster: "https://example.test/poster.jpg", dashManifests: ["https://example.test/dash_h264.mpd"] }],
    screenshots: [
        { full: "https://example.test/ss1.jpg", standard: "https://example.test/ss1_600.jpg" },
        { full: "https://example.test/ss2.jpg", standard: "https://example.test/ss2_600.jpg" },
    ],
}).replace(/"/g, "&quot;");

// A bundle comes first, as on many real pages; the game's own block is second.
const store = `
<div class="page_content_ctn">
  <div class="page_top_area">
    <div class="page_title_area"><div id="appHubAppName">Brotato</div></div>
    <div id="game_highlights"><div class="leftcol"><div class="gamehighlight_desktopcarousel" data-props="${carousel}"></div></div><div class="rightcol">
      <div class="glance_ctn_responsive_left">
        <div class="release_date"><div class="subtitle column">Release Date:</div><div class="date">27 Sep, 2023</div></div>
        <div class="dev_row"><div class="subtitle column">Developer:</div><div class="summary column" id="developers_list"><a href="https://store.steampowered.com/developer/blobfish">Blobfish</a></div></div>
        <div class="dev_row"><div class="subtitle column">Publisher:</div><div class="summary column"><a href="https://store.steampowered.com/publisher/blobfish">Blobfish</a></div></div>
      </div>
      <div class="glance_tags popular_tags">
        <a class="app_tag" href="https://store.steampowered.com/tags/en/Roguelite/" style="display: none;"> Roguelite </a><a class="app_tag" href="https://store.steampowered.com/tags/en/Arena/" style="display: none;"> Arena </a><div class="app_tag add_button" id="addtag">+</div>
      </div>
      <div class="apphub_OtherSiteInfo"><a class="btnv6_blue_hoverfade btn_medium" href="https://steamcommunity.com/app/1942280"><span>Community Hub</span></a></div>
    </div></div>
  </div>
  <div class="game_page_background game">
    <div class="game_description_snippet">A top-down arena shooter roguelite.</div>
    <div id="userReviews">
      <a class="user_reviews_summary_row" data-tooltip-html="78% of the 1,204 user reviews in the last 30 days are positive."><div class="subtitle column">Recent Reviews:</div><div class="summary column"><span class="game_review_summary mixed">Mixed</span><span class="responsive_hidden"> (1,204) </span></div></a>
      <a class="user_reviews_summary_row" data-tooltip-html="94% of the 98,765 user reviews for this game are &lt;b&gt;positive&lt;/b&gt;."><div class="subtitle column all">All Reviews:</div><div class="summary column"><span class="game_review_summary positive">Very Positive</span><span class="responsive_hidden"> (98,765) </span></div></a>
    </div>
    <div class="game_area_purchase_game_wrapper dynamic_bundle_description">
      <div class="game_area_purchase_game">
        <div class="discount_pct">-67%</div><div class="discount_final_price">9,88€</div>
        <div class="btn_addtocart"><a class="btn_green_steamui">Bundle info</a></div>
      </div>
    </div>
    <div class="game_area_purchase_game_wrapper">
      <div class="game_area_purchase_game" id="game_area_purchase_section_add_to_cart_699833">
        <p class="game_purchase_discount_countdown">MIDWEEK DEAL! Offer ends 16 November</p>
        <div class="discount_pct">-50%</div>
        <div class="discount_original_price">4,99€</div><div class="discount_final_price">2,49€</div>
        <div class="btn_addtocart"><a class="btn_green_steamui" id="cart">Add to Cart</a></div>
      </div>
    </div>
    <div id="add_to_wishlist_area"><a href="javascript:AddToWishlist( 1942280, 'add_to_wishlist_area', 'add_to_wishlist_area_success', 'add_to_wishlist_area_fail', &quot;1_client-navigation__&quot;, 'add_to_wishlist_area2' );">Add to your wishlist</a></div>
    <div id="add_to_wishlist_area_success" style="display: none;"><a href="javascript:RemoveFromWishlist( 1942280, 'add_to_wishlist_area_success', 'add_to_wishlist_area', 'add_to_wishlist_area_fail', &quot;1_client-navigation__&quot;, 'add_to_wishlist_area2' );">On Wishlist</a></div>
    <div id="app_reviews_hash"></div>
  </div>
</div>`;

test("builds the hero from the game's own purchase block, not a bundle", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    assert.ok(d.documentElement.classList.contains("lumen-hero-on"));
    assert.strictEqual(d.querySelector(".lumen-hero__final").textContent, "2,49€");
    assert.strictEqual(d.querySelector(".lumen-hero__price s").textContent, "4,99€");
    assert.strictEqual(d.querySelector(".lumen-btn--accent").textContent, "Add to Cart");
    assert.match(d.querySelector(".lumen-chip--deal").textContent, /-50%.*Offer ends 16 November/);
    assert.strictEqual(d.querySelector(".lumen-review__action").textContent, "Very Positive");
    assert.strictEqual(d.querySelector(".lumen-hero__desc").textContent, "A top-down arena shooter roguelite.");
});

test("the trailer sits in its own card, the rest in the panel beside it", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    assert.ok(d.querySelector(".lumen-hero > .lumen-hero__stage .lumen-hero__video"));
    const panel = d.querySelector(".lumen-hero > .lumen-hero__panel");
    assert.ok(panel.querySelector(".lumen-hero__price"));
    assert.ok(panel.querySelector(".lumen-hero__actions > .lumen-btn--accent"));
    const more = [...panel.querySelectorAll(".lumen-hero__more > .lumen-btn")].map(b => b.textContent.trim());
    assert.deepStrictEqual(more, ["Wishlist", "Media"]);
});

test("the hero's buy button clicks Steam's add-to-cart link", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    let clicked = false;
    w.document.getElementById("cart").addEventListener("click", () => { clicked = true; });
    w.document.querySelector(".lumen-btn--accent").click();
    assert.ok(clicked);
});

test("prefers native free-game actions over a paid bundle and forwards both clicks", async () => {
    const w = page(store.replace('<div class="game_area_purchase_game_wrapper dynamic_bundle_description">', `
      <div id="game_area_purchase"><div class="game_area_purchase_game">
        <div class="btn_addtocart"><a id="play" href="steam://run/1942280">Play Game</a></div>
        <div class="btn_addtocart"><span id="claim" onclick="AddFreeLicense(123)">Add to Library</span></div>
      </div></div>
      <div class="game_area_purchase_game_wrapper dynamic_bundle_description">`));
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    const buttons = [...d.querySelectorAll(".lumen-hero__actions > button")];
    assert.deepStrictEqual(buttons.map(b => b.textContent), ["Play Game", "Add to Library"]);
    assert.ok(buttons[0].matches(".lumen-btn--accent"));
    assert.equal(d.querySelector(".lumen-hero__price"), null);
    const clicked = [];
    for (const id of ["play", "claim"]) {
        const native = d.getElementById(id);
        native.removeAttribute("onclick");
        native.addEventListener("click", event => { event.preventDefault(); clicked.push(id); });
    }
    buttons.forEach(button => button.click());
    assert.deepStrictEqual(clicked, ["play", "claim"]);
});

test("uses a library-only action and skips the demo play link", async () => {
    const w = page(store.replace('<div class="game_area_purchase_game_wrapper dynamic_bundle_description">', `
      <div id="game_area_purchase">
        <div class="game_area_purchase_game demo_above_purchase">
          <a href="steam://install/12345">Download Demo</a>
        </div>
        <div class="game_area_purchase_game">
          <div class="btn_addtocart"><span onclick="AddFreeLicense(123)">Add to Library</span></div>
        </div>
      </div>
      <div class="game_area_purchase_game_wrapper dynamic_bundle_description">`));
    load(w, "store/hero.js");
    await tick();
    assert.equal(w.document.querySelector(".lumen-btn--accent").textContent, "Add to Library");
});

test("hero, facts and media strip sit before Steam's top area", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    const order = [...d.querySelector(".page_content_ctn").children].map(c => c.className);
    assert.deepStrictEqual(order.slice(0, 4), ["lumen-hero", "lumen-facts", "lumen-media", "page_top_area"]);
});

test("the facts row takes Steam's labels, links, tags and the community hub", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    const items = [...d.querySelectorAll(".lumen-facts__item")].map(i => `${i.querySelector("dt").textContent}=${i.querySelector("dd").textContent}`);
    assert.deepStrictEqual(items, ["Release Date=27 Sep, 2023", "Developer=Blobfish", "Publisher=Blobfish"]);
    assert.strictEqual(d.querySelector(".lumen-facts__item dd a").href, "https://store.steampowered.com/developer/blobfish");
    const tags = [...d.querySelectorAll("a.lumen-tag")].map(a => a.textContent);
    assert.deepStrictEqual(tags, ["Roguelite", "Arena"]);
    let added = false;
    d.getElementById("addtag").addEventListener("click", () => { added = true; });
    d.querySelector(".lumen-tag--add").click();
    assert.ok(added);
    assert.strictEqual(d.querySelector(".lumen-facts > a.lumen-btn").href, "https://steamcommunity.com/app/1942280");
});

test("the media strip lists trailers first, then screenshots", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    assert.strictEqual(d.querySelector(".lumen-media__title small").textContent, "3");
    const tiles = [...d.querySelectorAll(".lumen-media__item")];
    assert.deepStrictEqual(tiles.map(t => t.querySelector("img").getAttribute("src")),
        ["https://example.test/poster.jpg", "https://example.test/ss1_600.jpg", "https://example.test/ss2_600.jpg"]);
    assert.ok(tiles[0].classList.contains("is-trailer") && tiles[0].querySelector(".lumen-media__play"));
    assert.ok(!tiles[1].classList.contains("is-trailer"));
});

test("a tile opens the viewer; arrows step through and Escape closes it", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const d = w.document;
    const key = k => d.dispatchEvent(new w.KeyboardEvent("keydown", { key: k }));
    d.querySelectorAll(".lumen-media__item")[1].click();
    assert.strictEqual(d.querySelector(".lumen-viewer img").getAttribute("src"), "https://example.test/ss1.jpg");
    assert.strictEqual(d.querySelector(".lumen-viewer__count").textContent, "2 / 3");
    key("ArrowRight");
    assert.strictEqual(d.querySelector(".lumen-viewer img").getAttribute("src"), "https://example.test/ss2.jpg");
    key("ArrowRight");
    assert.ok(d.querySelector(".lumen-viewer video"), "wraps around to the trailer");
    d.querySelector(".lumen-viewer__btn.is-prev").click();
    assert.strictEqual(d.querySelector(".lumen-viewer__count").textContent, "3 / 3");
    key("Escape");
    assert.strictEqual(d.querySelector(".lumen-viewer"), null);
});

test("the viewer asks the player for the trailer with sound", async () => {
    const w = page(store);
    const calls = [];
    w.LumenDash = { play: (video, url, opts) => { calls.push({ url, opts }); return Promise.resolve(true); } };
    load(w, "store/hero.js");
    await tick();
    calls.length = 0;
    w.document.querySelector(".lumen-media__item").click();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, "https://example.test/dash_h264.mpd");
    assert.strictEqual(calls[0].opts.audio, true);
});

test("the heart runs Steam's wishlist actions and follows the wishlist state", async () => {
    const w = page(store);
    const calls = [];
    // Like Steam: adding swaps the two areas.
    w.AddToWishlist = (...args) => {
        calls.push(["add", ...args]);
        w.document.getElementById("add_to_wishlist_area").style.display = "none";
        w.document.getElementById("add_to_wishlist_area_success").style.display = "";
    };
    w.RemoveFromWishlist = (...args) => calls.push(["remove", ...args]);
    load(w, "store/hero.js");
    await tick();
    const heart = w.document.querySelector(".lumen-wish");
    assert.ok(!heart.classList.contains("is-on"));
    assert.strictEqual(heart.title, "Add to your wishlist");
    heart.click();
    assert.deepStrictEqual(calls[0], ["add", 1942280, "add_to_wishlist_area", "add_to_wishlist_area_success", "add_to_wishlist_area_fail", "1_client-navigation__", "add_to_wishlist_area2"]);
    await tick();
    assert.ok(heart.classList.contains("is-on"));
    assert.strictEqual(heart.title, "On Wishlist");
    heart.click();
    assert.strictEqual(calls[1][0], "remove");
    assert.strictEqual(calls[1][2], "add_to_wishlist_area_success");
});

test("the review action shows the all-time rating and keeps period details separate", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const action = w.document.querySelector(".lumen-review__action");
    const panel = w.document.querySelector(".lumen-review__panel");
    assert.strictEqual(action.textContent, "Very Positive");
    assert.strictEqual(action.getAttribute("aria-describedby"), panel.id);
    const rows = [...panel.querySelectorAll(".lumen-review__period")].map(row =>
        ["label", "rating", "count", "explanation"].map(field => row.querySelector(`.lumen-review__${field}`).textContent));
    assert.deepStrictEqual(rows, [
        ["All Reviews", "Very Positive", "98,765", "94% of the 98,765 user reviews for this game are positive."],
        ["Recent Reviews", "Mixed", "1,204", "78% of the 1,204 user reviews in the last 30 days are positive."],
    ]);
});

test("the review action scrolls and moves focus to the reviews", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    let jumped = false;
    const target = w.document.getElementById("app_reviews_hash");
    target.scrollIntoView = () => { jumped = true; };
    w.document.querySelector(".lumen-review__action").click();
    assert.ok(jumped);
    assert.strictEqual(w.document.activeElement, target);
});

test("review details open explicitly and Escape keeps focus on the trigger", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    const details = w.document.querySelector(".lumen-review__details");
    details.focus();
    details.click();
    assert.strictEqual(details.getAttribute("aria-expanded"), "true");
    assert.strictEqual(w.document.getElementById(details.getAttribute("aria-controls")).getAttribute("aria-hidden"), "false");
    details.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.strictEqual(details.getAttribute("aria-expanded"), "false");
    assert.strictEqual(w.document.activeElement, details);
});

test("late review data keeps a localized rating and distinguishes missing counts from zero", async () => {
    const w = page(store, { url: "https://store.steampowered.com/app/1942280/?l=german" });
    const source = w.document.getElementById("userReviews");
    source.replaceChildren();
    w.document.getElementById("app_reviews_hash").remove();
    load(w, "store/hero.js");
    await tick();
    const review = w.document.querySelector(".lumen-review");
    assert.strictEqual(review.hidden, true);
    source.innerHTML = '<div class="user_reviews_summary_row"><span class="subtitle all">Alle Rezensionen:</span><span class="game_review_summary">Sehr positiv</span></div>';
    await tick();
    const action = review.querySelector(".lumen-review__action");
    assert.strictEqual(review.hidden, false);
    assert.strictEqual(action.textContent, "Sehr positiv");
    assert.strictEqual(action.getAttribute("aria-disabled"), "true");
    assert.strictEqual(review.querySelector(".lumen-review__heading").textContent, "Nutzerrezensionen");
    assert.strictEqual(review.querySelector(".lumen-review__count"), null);
    source.firstElementChild.insertAdjacentHTML("beforeend", '<span class="responsive_hidden">(0)</span>');
    await tick();
    assert.strictEqual(review.querySelector(".lumen-review__count").textContent, "0");
});

test("Store trailer: Classic leaves Steam's page alone", async () => {
    const w = page(store, { vars: { "--lumen-hero": "classic" } });
    load(w, "store/hero.js");
    await tick();
    assert.ok(w.document.documentElement.classList.contains("lumen-hero-off"));
    assert.strictEqual(w.document.querySelector(".lumen-hero"), null);
});

test("pages without trailer data fall back to Steam's layout", async () => {
    const w = page(`<div class="game_page_background game"></div>`);
    load(w, "store/hero.js");
    await tick();
    assert.ok(w.document.documentElement.classList.contains("lumen-hero-off"));
});

test("loading the script twice builds one hero", async () => {
    const w = page(store);
    load(w, "store/hero.js");
    await tick();
    load(w, "store/hero.js");
    await tick();
    assert.strictEqual(w.document.querySelectorAll(".lumen-hero").length, 1);
});

test("with the Game accent the page takes its colour from the game's art", async () => {
    const w = page(store, { url: "https://store.steampowered.com/app/1942280/Brotato/" });
    const seen = {};
    Object.defineProperty(w, "LumenGameColor", {
        value: {
            enabled: () => true,
            forApp: (appid, url) => { seen.url = url; seen.appid = appid; return Promise.resolve({ accent: "#d0503c", ink: "#111111" }); },
            apply: color => { seen.applied = color; },
        },
    });
    load(w, "store/hero.js");
    await tick();
    assert.strictEqual(seen.url, "https://example.test/ss1.jpg");
    assert.strictEqual(seen.appid, "1942280");
    assert.deepStrictEqual(seen.applied, { accent: "#d0503c", ink: "#111111" });
});

test("without the Game accent the page's colour is left alone", async () => {
    const w = page(store, { url: "https://store.steampowered.com/app/1942280/Brotato/" });
    let asked = false;
    Object.defineProperty(w, "LumenGameColor", {
        value: { enabled: () => false, forApp: () => { asked = true; return Promise.resolve(null); }, apply: () => { asked = true; } },
    });
    load(w, "store/hero.js");
    await tick();
    assert.strictEqual(asked, false);
});

// ---- Trailer autoplay: Off ----

function manualStore(before) {
    const w = page(store, { vars: { "--lumen-autoplay": "off" } });
    const calls = [];
    const paused = [];
    w.LumenDash = { play: (video, url, opts) => { calls.push({ video, url, opts }); return Promise.resolve(true); } };
    w.HTMLMediaElement.prototype.pause = function () { paused.push(this); };
    w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
    before?.(w);
    load(w, "store/hero.js");
    return { w, calls, paused };
}

const heroToggle = w => w.document.querySelector(".lumen-hero__toggle");

test("autoplay off: the hero shows the picture and fetches no video", async () => {
    const { w, calls } = manualStore();
    await tick();
    assert.deepStrictEqual(calls, []);
    assert.ok(w.document.querySelector(".lumen-hero__backdrop").style.backgroundImage.includes("ss1.jpg"));
    assert.strictEqual(heroToggle(w).getAttribute("aria-label"), "Play trailer");
    assert.strictEqual(heroToggle(w).getAttribute("aria-pressed"), "true");
});

test("autoplay off: the button starts the trailer and can stop it again", async () => {
    const { w, calls, paused } = manualStore();
    await tick();
    heroToggle(w).click();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, "https://example.test/dash_h264.mpd");
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), "0");
    assert.strictEqual(heroToggle(w).getAttribute("aria-label"), "Pause trailer");
    heroToggle(w).click();
    assert.ok(paused.includes(w.document.querySelector(".lumen-hero__video")));
    assert.strictEqual(w.localStorage.getItem("lumen.trailerPaused"), null);
    assert.strictEqual(heroToggle(w).getAttribute("aria-label"), "Play trailer");
});

test("autoplay on: the trailer plays at once and the button offers to pause it", async () => {
    const w = page(store);
    const calls = [];
    w.LumenDash = { play: (video, url) => { calls.push(url); return Promise.resolve(true); } };
    load(w, "store/hero.js");
    await tick();
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(heroToggle(w).getAttribute("aria-label"), "Pause trailer");
});

test("the hero button speaks German", async () => {
    const { w } = manualStore(w => { w.document.documentElement.lang = "de"; });
    await tick();
    assert.strictEqual(heroToggle(w).getAttribute("aria-label"), "Trailer abspielen");
});

test("Store trailer: Still has no video and no button", async () => {
    const w = page(store, { vars: { "--lumen-hero-video": "off" } });
    load(w, "store/hero.js");
    await tick();
    assert.strictEqual(heroToggle(w), null);
});

test("Steam's tag fitting is skipped while the tag row is hidden", async () => {
    const w = page(store);
    const fitted = [];
    w.AdjustVisibleAppTags = ctn => fitted.push(ctn);
    load(w, "store/hero.js");
    await tick();
    const row = rects => [{ getClientRects: () => rects }];
    w.AdjustVisibleAppTags(row([]));
    assert.strictEqual(fitted.length, 0, "a hidden row is not measured");
    const visible = row([{}]);
    w.AdjustVisibleAppTags(visible);
    assert.deepStrictEqual(fitted, [visible]);
});
