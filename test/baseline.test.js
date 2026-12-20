// tools/baseline.js: what broke since the last good doctor run.
const { test } = require("node:test");
const assert = require("node:assert");
const { compare, toBaseline } = require("../tools/baseline");

const baseline = () => ({
    steam: "1",
    app: 10,
    views: {
        home: { files: { "client.css": [".a", ".b"], "options/x.css": [".x"] }, anchors: ["shelf"] },
        cart: { files: { "store/browse.css": [".c"] }, anchors: [] },
    },
});

// What a run saw: by default everything in the baseline still matches.
const result = (over = {}) => ({
    steam: "2",
    app: 10,
    views: {
        home: {
            files: {
                "client.css": { selectors: [".a", ".b", ".never"], matched: [".a", ".b"] },
                "options/x.css": { selectors: [".x"], matched: [".x"] },
            },
            anchors: { shelf: true },
        },
        cart: { files: { "store/browse.css": { selectors: [".c"], matched: [".c"] } }, anchors: {} },
    },
    skipped: {},
    ...over,
});

const home = (files, anchors = { shelf: true }) => ({ home: { files, anchors } });
const client = (selectors, matched) => ({ "client.css": { selectors, matched } });

test("a selector that matched before and matches nothing now is broken", () => {
    const report = compare(baseline(), result({ views: home(client([".a", ".b"], [".a"])) }));
    assert.deepStrictEqual(report.broken, [{ view: "home", file: "client.css", selector: ".b" }]);
});

test("a selector that never matched is no alarm", () => {
    assert.deepStrictEqual(compare(baseline(), result()).broken, []);
});

test("a rule edited or deleted since the baseline is not reported", () => {
    assert.deepStrictEqual(compare(baseline(), result({ views: home(client([".a"], [".a"])) })).broken, []);
});

test("a file that is not loaded now, because a setting changed, is not broken", () => {
    assert.deepStrictEqual(compare(baseline(), result({ views: home(client([".a", ".b"], [".a", ".b"])) })).broken, []);
});

test("a view that was skipped is reported as not checked", () => {
    const views = { home: result().views.home };   // no cart this time
    const report = compare(baseline(), result({ views, skipped: { cart: "did not load" } }));
    assert.deepStrictEqual(report.notChecked, [{ view: "cart", reason: "did not load" }]);
    assert.deepStrictEqual(report.broken, []);
});

test("an anchor that was there and is gone is reported", () => {
    const report = compare(baseline(), result({ views: home(client([".a"], [".a"]), { shelf: false }) }));
    assert.deepStrictEqual(report.anchors, [{ view: "home", name: "shelf" }]);
});

test("the first run has nothing to compare with", () => {
    assert.deepStrictEqual(compare(undefined, result()), { broken: [], anchors: [], notChecked: [] });
});

test("saving keeps the old entries of views and files that were not checked", () => {
    const saved = toBaseline(result({ views: home(client([".a", ".b"], [".a"])), skipped: { cart: "did not load" } }), baseline());
    assert.deepStrictEqual(saved, {
        steam: "2",
        app: 10,
        views: {
            home: { files: { "client.css": [".a"], "options/x.css": [".x"] }, anchors: ["shelf"] },
            cart: { files: { "store/browse.css": [".c"] }, anchors: [] },
        },
    });
});

// The home view with the Lumen setting files it was seen with.
const withSettings = (run, settings) => {
    run.views.home.settings = settings;
    return run;
};

test("a view whose Lumen settings differ from the baseline is not compared", () => {
    const now = withSettings(result({ views: home(client([".a", ".b"], []), { shelf: false }) }), ["options/hero-off.css"]);
    const report = compare(withSettings(baseline(), ["js/friends-dock.js", "options/friends-dock.css"]), now);
    assert.deepStrictEqual(report.broken, []);
    assert.deepStrictEqual(report.anchors, []);
    assert.deepStrictEqual(report.notChecked, [{
        view: "home",
        reason: "Lumen settings differ from the baseline (on: options/hero-off.css; off: js/friends-dock.js, options/friends-dock.css); run with --save",
    }]);
});

test("with the same settings a broken selector is still reported", () => {
    const settings = ["js/friends-dock.js"];
    const now = withSettings(result({ views: home(client([".a", ".b"], [".a"])) }), [...settings]);
    const report = compare(withSettings(baseline(), settings), now);
    assert.deepStrictEqual(report.broken, [{ view: "home", file: "client.css", selector: ".b" }]);
    assert.deepStrictEqual(report.notChecked, []);
});

test("saving records the settings each view was seen with", () => {
    const saved = toBaseline(withSettings(result(), ["js/library-home.js"]), baseline());
    assert.deepStrictEqual(saved.views.home.settings, ["js/library-home.js"]);
});
