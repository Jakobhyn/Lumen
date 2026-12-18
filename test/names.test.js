// shared/names.js: semantic class names for scripts, from Millennium's class map.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load } = require("./helpers");

function client(classMap) {
    const w = page(`<div class="Ts7QPz3pNsA-"><div class="plain"></div></div>`);
    if (classMap) Object.defineProperty(w, "opener", { value: { MILLENNIUM_API: { classMap } } });
    w.CSS = { escape: s => s.replace(/[^\w-]/g, c => "\\" + c) };
    load(w, "shared/names.js");
    return w;
}

test("a semantic name finds Steam's minified class too", () => {
    const w = client({ AppDetailsMain: "Ts7QPz3pNsA-" });
    assert.ok(w.document.querySelector(w.LumenSel(".AppDetailsMain")));
    assert.strictEqual(w.LumenSel(".AppDetailsMain .Other"), ":is(.AppDetailsMain,.Ts7QPz3pNsA-) .Other");
});

test("names that are not in the map stay as they are", () => {
    const w = client({ AppDetailsMain: "Ts7QPz3pNsA-" });
    assert.strictEqual(w.LumenSel(".lumen-more:not(.toString)"), ".lumen-more:not(.toString)");
});

test("without a class map the selector is unchanged", () => {
    const w = client(null);
    assert.strictEqual(w.LumenSel(".AppDetailsMain"), ".AppDetailsMain");
});
