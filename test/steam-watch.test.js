// tools/steam-watch.js: which Steam client Valve ships, and whether that is news.
const { test } = require("node:test");
const assert = require("node:assert");
const { parseVersion, plan } = require("../tools/steam-watch");

test("reads the version from Valve's manifest, and refuses a page without one", () => {
    assert.equal(parseVersion('"win64"\n{\n\t"version"\t\t"1797451042"\n\t"tenfoot" {}\n}\n'), "1797451042");
    assert.throws(() => parseVersion("<html>503</html>"), /no version/);
});

test("a new client becomes an issue that replaces the open ones", () => {
    const next = plan("1797451042", [
        { number: 7, title: "Steam client update 2026-11-30 (1795000000): check Lumen", state: "OPEN" },
        { number: 5, title: "Steam client update 2026-11-02 (1793000000): check Lumen", state: "CLOSED" },
    ]);
    assert.equal(next.title, "Steam client update 2026-12-16 (1797451042): check Lumen");
    assert.match(next.body, /npm run doctor/);
    assert.deepEqual(next.close, [7]);
});

test("a client that was reported once stays quiet, even after its issue is closed", () => {
    const issues = [{ number: 9, title: "Steam client update 2026-12-16 (1797451042): check Lumen", state: "CLOSED" }];
    assert.equal(plan("1797451042", issues), null);
});
