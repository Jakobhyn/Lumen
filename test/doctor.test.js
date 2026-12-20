// tools/doctor.js against a fake Steam: a jsdom page stands in for the window.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { page, load } = require("./helpers");
const { runViews, themeFiles, appliedFiles, hooksExpression, sameExpression, within, withNames, printUnmatched, settingFiles, print, connect, readBaseline } = require("../tools/doctor");

const doctor = path.join(__dirname, "..", "tools", "doctor.js");

const view = (name, more = {}) => ({ name, path: `/${name}`, ready: "true", ...more });

function fake({ ready = true, throwsIn, loaded = ["a.css"], html = '<div class="a"></div>' } = {}) {
    const w = page(html);
    load(w, "shared/names.js");
    const start = { web: false, path: "/library/home" };
    const opened = [];
    const restored = [];
    return {
        start,
        opened,
        restored,
        current: async () => start,
        open: async v => { opened.push(v); if (v.name === throwsIn) throw new Error("boom"); return ready; },
        restore: async state => { restored.push(state); },
        evaluate: async (v, expression) => w.eval(expression),
        loadedFiles: async () => loaded,
    };
}

test("records which selectors match and which anchors are there, for the loaded files only", async () => {
    const selectors = [".a:hover", ".b", "::-webkit-scrollbar", ".a:no-such("];
    const anchors = { there: '!!document.querySelector(".a")', gone: '!!document.querySelector(".z")' };
    const r = await runViews(fake(), [view("one", { anchors })], { "a.css": selectors, "off.css": [".a"] }, 4000);
    assert.deepStrictEqual(r.views.one.files, { "a.css": { selectors, matched: [".a:hover"] } });
    assert.deepStrictEqual(r.views.one.anchors, { there: true, gone: false });
    assert.strictEqual(r.app, 4000);
});

test("the game's id is filled into the view", async () => {
    const driver = fake();
    await runViews(driver, [view("game", { path: "/library/app/{app}", ready: "location.pathname === '/{app}'" })], { "a.css": [".a"] }, 42);
    assert.strictEqual(driver.opened[0].path, "/library/app/42");
    assert.strictEqual(driver.opened[0].ready, "location.pathname === '/42'");
});

test("a view that never gets ready is skipped, not counted", async () => {
    const r = await runViews(fake({ ready: false }), [view("cart")], { "a.css": [".a"] }, 4000);
    assert.deepStrictEqual(r.views, {});
    assert.ok(r.skipped.cart);
});

test("a view without any Lumen stylesheet is not checked, so a disabled theme is not called fine", async () => {
    const r = await runViews(fake({ loaded: [] }), [view("one")], { "a.css": [".a"] }, 4000);
    assert.deepStrictEqual(r.views, {});
    assert.match(r.skipped.one, /no Lumen stylesheet/);
});

test("a failing view does not stop the others, and Steam goes back", async () => {
    const driver = fake({ throwsIn: "one" });
    const r = await runViews(driver, [view("one"), view("two")], { "a.css": [".a"] }, 4000);
    assert.ok(r.skipped.one);
    assert.ok(r.views.two);
    assert.deepStrictEqual(driver.restored, [driver.start]);
});

test("checks the stylesheets skin.json loads, not the root colors", () => {
    const files = themeFiles(path.join(__dirname, ".."));
    assert.ok(files["client.css"].length > 100);
    assert.ok(files["store/wishlist.css"].length > 5);
    assert.ok(files["options/side-rail.css"]);
    assert.strictEqual(files["root-colors.css"], undefined);
});

test("a file applies when its stylesheet is linked, or a web patch matches a themed page", () => {
    const skin = { Patches: [{ MatchRegexString: "^https://store\\.steampowered\\.com/.*", TargetCss: "store/browse.css" }] };
    const hrefs = ["https://millennium.host/v1/themes/Lumen/options/side-rail.css?v=1", "https://steamloopback.host/css/chunk.css"];
    assert.deepStrictEqual(appliedFiles(hrefs, "", skin, true), ["options/side-rail.css"]);
    assert.deepStrictEqual(appliedFiles([], "https://store.steampowered.com/cart/", skin, true), ["store/browse.css"]);
    assert.deepStrictEqual(appliedFiles([], "https://store.steampowered.com/cart/", skin, false), []);
});

test("hooks lists what an element with a generated name could be found by", () => {
    const w = page('<div id="shell" data-featuretarget="x"><div role="search" class="Abc12defGHi-"><input name="q" type="text"></div></div>');
    const [entry] = JSON.parse(JSON.stringify(w.eval(hooksExpression(["Abc12defGHi-", "Zyx98wvuTSr-"]))));
    assert.strictEqual(entry.count, 1);
    assert.match(entry.elements[0][0], /^div role="search"/);
    assert.match(entry.elements[0][1], /^div#shell data-featuretarget="x"/);
});

test("same compares the elements two selectors find", () => {
    const w = page('<div id="shell"><p class="x"></p><p></p></div>');
    assert.strictEqual(w.eval(sameExpression(".x", "#shell p:first-child")), "same (1 element)");
    assert.strictEqual(w.eval(sameExpression(".x", "#shell p")), "differs: 1 and 2 elements, 1 in both");
    assert.strictEqual(w.eval(sameExpression(".no", ".none")), "nothing to compare: neither selector matches");
});

test("without the debug port it says what to do and writes nothing", () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lumen-doctor-")), "baseline.json");
    const r = spawnSync(process.execPath, [doctor, "--save"], {
        env: { ...process.env, LUMEN_CDP: "http://127.0.0.1:1", LUMEN_BASELINE: file },
        encoding: "utf8",
    });
    assert.strictEqual(r.status, 2);
    assert.match(r.stderr, /\.cef-enable-remote-debugging/);
    assert.ok(!fs.existsSync(file));
});

test("same translates readable names in the client, where Steam's are generated", () => {
    const w = page('<div class="Ts7QPz3pNsA-"></div>');
    Object.defineProperty(w, "opener", { value: { MILLENNIUM_API: { classMap: { AppDetailsMain: "Ts7QPz3pNsA-" } } } });
    load(w, "shared/names.js");
    assert.strictEqual(w.eval(sameExpression(".AppDetailsMain", "div")), "same (1 element)");
});

test("a window that never answers fails the request instead of hanging", async () => {
    await assert.rejects(within(20, new Promise(() => {})), /did not answer/);
    assert.strictEqual(await within(1000, Promise.resolve(7)), 7);
});

test("the doctor translates with this checkout's names.js and leaves the window's own alone", () => {
    const w = page('<div class="bbb-"></div>');
    w.CSS = { escape: s => s };
    Object.defineProperty(w, "opener", { value: { MILLENNIUM_API: { classMapList: [{ MenuButton: "aaa-" }, { MenuButton: "bbb-" }] } } });
    w.LumenSel = () => "old";
    const expression = withNames('document.querySelectorAll(LumenSel(".MenuButton")).length');
    assert.strictEqual(w.eval(expression), 1);
    assert.strictEqual(w.eval(expression), 1);   // evaluating again must not redeclare anything
    assert.strictEqual(w.LumenSel(), "old");
});

test("the store app view waits for the reviews, which Steam renders late", () => {
    const { ready } = require("../tools/doctor-views").find(v => v.name === "store-app");
    const w = page('<div id="appHubAppName">Game</div><div id="app_reviews_hash"><div data-featuretarget="appreviews"></div></div>',
        { url: "https://store.steampowered.com/app/4000/Garrys_Mod/" });
    w.LumenSel = selector => selector;
    assert.strictEqual(w.eval(ready), false);
    w.document.querySelector("[data-featuretarget]").innerHTML = '<div role="list"></div>';
    assert.strictEqual(w.eval(ready), true);
});

test("--unmatched leaves out selectors that cannot be looked for", () => {
    const lines = [];
    const log = console.log;
    console.log = line => lines.push(line);
    try {
        printUnmatched(
            { "client.css": ["::-webkit-scrollbar", "*", ".seen", ".gone:hover"] },
            { views: { home: { files: { "client.css": { matched: [".seen"] } } } } });
    } finally { console.log = log; }
    assert.deepStrictEqual(lines, ["unmatched client.css: .gone:hover"]);
});

test("a view is prepared before it is read, so content that renders on scrolling counts", async () => {
    const more = { prepare: 'document.body.insertAdjacentHTML("beforeend", \'<i class="late"></i>\')' };
    const r = await runViews(fake(), [view("one", more)], { "a.css": [".a", ".late"] }, 4000);
    assert.deepStrictEqual(r.views.one.files["a.css"].matched, [".a", ".late"]);
});

test("the setting files are what skin.json loads by a condition, apart from the accent", () => {
    const files = settingFiles(path.join(__dirname, ".."));
    for (const rel of ["js/library-home.js", "js/friends-dock.js", "options/friends-dock.css", "options/hero-off.css"]) {
        assert.ok(files.includes(rel), rel);
    }
    assert.ok(!files.some(rel => rel.includes("accent")));
    assert.ok(!files.includes("client.css"));
    assert.ok(!files.includes("js/library-game.js"));
});

test("a view records which setting files it was seen with", async () => {
    const driver = fake({ loaded: ["a.css", "options/y.css", "js/x.js", "js/always.js"] });
    const r = await runViews(driver, [view("one")], { "a.css": [".a"] }, 4000, ["options/y.css", "options/z.css", "js/x.js"]);
    assert.deepStrictEqual(r.views.one.settings, ["js/x.js", "options/y.css"]);
});

// connect() against a stand-in for the debug port whose one window is a jsdom page.
async function connected(html, use) {
    const cdp = require("../tools/cdp");
    const real = { targets: cdp.targets, session: cdp.session };
    const w = page(html);
    const sent = [];
    cdp.targets = async () => [
        { title: "Steam", url: "about:blank", webSocketDebuggerUrl: "ws://main" },
        { title: "Store", url: "https://store.steampowered.com/cart/", webSocketDebuggerUrl: "ws://web" },
    ];
    cdp.session = async () => ({
        send: async (method, params) => {
            sent.push(method);
            return method === "Runtime.evaluate" ? { result: { result: { value: w.eval(params.expression) } } } : {};
        },
        close() {},
    });
    try {
        const steam = await connect();
        await use(steam, w);
        steam.close();
    } finally {
        Object.assign(cdp, real);
    }
    return sent;
}

test("a window is kept visible, or lazy content and Lumen's scripts never run on it", async () => {
    const sent = await connected("", async steam => {
        await steam.page("^Steam$", "1");
        await steam.page("^Steam$", "2");
    });
    assert.deepStrictEqual(sent, ["Emulation.setFocusEmulationEnabled", "Runtime.evaluate", "Runtime.evaluate"]);
});

test("the files a window loaded include Lumen's scripts", async () => {
    const theme = "https://millennium.host/v1/themes/Lumen/";
    let loaded;
    await connected(`<link rel="stylesheet" href="${theme}client.css"><script src="${theme}js/library-home.js"></script>`,
        async steam => { loaded = await steam.loadedFiles({ path: "/library/home" }); });
    assert.deepStrictEqual([...loaded].sort(), ["client.css", "js/library-home.js"]);
});

const printed = (...args) => {
    const lines = [];
    const log = console.log;
    console.log = line => lines.push(line);
    try { print(...args); } finally { console.log = log; }
    return lines;
};

test("a view left out of the comparison is named, and nothing compared is not called fine", () => {
    const baseline = { steam: "1", views: { home: {} } };
    const report = { broken: [], anchors: [], notChecked: [{ view: "home", reason: "Lumen settings differ" }] };
    assert.deepStrictEqual(printed(report, baseline, { steam: "2", views: { home: {} }, skipped: {} }), [
        "Compared with Steam build 1; now 2.",
        "? home not checked: Lumen settings differ",
        "Nothing could be compared.",
    ]);
});

// Loading a page leaves Steam's web view unshown: 1x1 after a start, so the
// page lays out like a phone and the desktop header never appears.
test("a web page is shown, not just loaded, when visiting and when going back to it", async () => {
    const calls = [];
    const cart = "https://store.steampowered.com/cart/";
    await connected("", async (steam, w) => {
        w.MainWindowBrowserManager = { ShowURL: url => calls.push(["show", url]), LoadURL: url => calls.push(["load", url]) };
        w.SteamUIStore = { Navigate: to => calls.push(["navigate", to]) };
        assert.strictEqual(await steam.open({ name: "cart", url: cart, ready: "true" }), true);
        await steam.restore({ web: true, url: cart });
        await steam.restore({ web: false, path: "/library/home" });
    });
    assert.deepStrictEqual(calls, [["show", cart], ["show", cart], ["navigate", "/library/home"]]);
});

// The start page is in the window only while it is open, so what matched would
// depend on what the person happened to have on screen.
test("the start page is closed for the library views and put back afterwards", async () => {
    const calls = [];
    await connected('<div class="lumen-start"></div>', async (steam, w) => {
        w.LumenStart = { open: () => calls.push("open"), close: () => calls.push("close") };
        w.SteamUIStore = { Navigate: to => calls.push("navigate " + to) };
        w.MainWindowBrowserManager = { m_lastLocation: { pathname: "/library/home" } };
        const state = await steam.current();
        assert.strictEqual(state.startPage, true);
        await steam.open({ name: "home", path: "/library/home", ready: "true" });
        await steam.restore(state);
        await steam.restore({ web: false, path: "/library/home", startPage: false });
    });
    assert.deepStrictEqual(calls, ["navigate /library/home", "close", "navigate /library/home", "open", "navigate /library/home", "close"]);
});

test("the start page has a view of its own, which opens it", async () => {
    const start = require("../tools/doctor-views").find(v => v.name === "library-start");
    assert.strictEqual(start?.path, "/library/home");
    const calls = [];
    const w = page("");
    w.LumenStart = { open: () => calls.push("open") };
    await w.eval(start.prepare);
    assert.deepStrictEqual(calls, ["open"]);
});

test("a missing baseline reads as none, and a broken one is not hidden", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lumen-doctor-"));
    const file = path.join(dir, "doctor-baseline.json");
    assert.equal(readBaseline(file), undefined);
    fs.writeFileSync(file, '{"app":1}');
    assert.deepEqual(readBaseline(file), { app: 1 });
    fs.writeFileSync(file, "{");
    assert.throws(() => readBaseline(file), SyntaxError);
    fs.rmSync(dir, { recursive: true });
});
