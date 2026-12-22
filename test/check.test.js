// tools/check.js against the real theme and against small broken fixtures.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const check = path.join(__dirname, "..", "tools", "check.js");
const run = (root, ...args) => spawnSync(process.execPath, [check, ...args], {
    env: { ...process.env, ...(root ? { LUMEN_ROOT: root } : {}) },
    encoding: "utf8",
});

function fixture(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lumen-check-"));
    for (const [name, content] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
        fs.writeFileSync(path.join(dir, name), typeof content === "string" ? content : JSON.stringify(content));
    }
    return dir;
}

const skin = extra => ({ name: "T", author: "a", description: "d", version: "1.0.0", RootColors: "root.css", Patches: [], ...extra });

test("the theme itself passes", () => {
    const r = run(null);
    assert.strictEqual(r.status, 0, r.stderr);
});

test("a missing file referenced by a patch fails", () => {
    const r = run(fixture({
        "skin.json": skin({ Patches: [{ MatchRegexString: ".*", TargetCss: "nope.css" }] }),
        "root.css": ":root { --a: #112233; }",
    }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /missing file: nope\.css/);
});

test("a condition whose default is not one of its values fails", () => {
    const r = run(fixture({
        "skin.json": skin({ Conditions: { X: { default: "C", values: { A: {}, B: {} } } } }),
        "root.css": ":root { --a: #112233; }",
    }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /default "C" is not one of its values/);
});

test("non-hex RootColors fail (they break Steam's start)", () => {
    const r = run(fixture({ "skin.json": skin(), "root.css": ":root { --a: rgba(0, 0, 0, 0.3); }" }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /opaque #rrggbb/);
});

test("a CSS url() to a missing file fails", () => {
    const r = run(fixture({
        "skin.json": skin(),
        "root.css": ":root { --a: #112233; }",
        "a.css": "@import url(\"./missing.css\");",
    }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /a\.css: url\(\) points at missing file/);
});

test("a script with a syntax error fails", () => {
    const r = run(fixture({ "skin.json": skin(), "root.css": ":root { --a: #112233; }", "x.js": "function (" }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /x\.js: syntax error/);
});

test("an option rule that the base CSS silently overrides fails", () => {
    const r = run(fixture({
        "skin.json": skin(),
        "root.css": ":root { --a: #112233; }",
        "client.css": ".Bar { background: red; border-top: 1px solid red; }",
        "options/floating.css": ".Bar { background: none; border: 0; } .Bar.Bar { color: red; }",
    }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /options\/floating\.css: "\.Bar" is overridden .* for background, border/);
});

test("a more specific option rule passes", () => {
    const r = run(fixture({
        "skin.json": skin(),
        "root.css": ":root { --a: #112233; }",
        "client.css": ".Bar { background: red; }",
        "options/floating.css": ".Bar.Bar { background: none; }",
    }));
    assert.strictEqual(r.status, 0, r.stderr);
});

test("a :has() rule that ends in, or looks for, only tags and positions fails (it slows every DOM change)", () => {
    const slow = [
        ".Bar > div:not(:has(.Q)) > *",
        ".Section:has(.Day) > div:first-child",
        ".Bar:has(.Q) .Icon > svg",
        "div:has(> div > input + img)",
        ".Card > div:has(> div:nth-child(3)) .Header",
        ".Card:has(.Q, > button) .Header",
    ];
    for (const sel of slow) {
        const r = run(fixture({
            "skin.json": skin({ Patches: [{ MatchRegexString: "^Steam$", TargetCss: "x.css" }] }),
            "root.css": ":root { --a: #112233; }",
            "x.css": `${sel} { color: red; }`,
        }));
        assert.strictEqual(r.status, 1, sel);
        assert.match(r.stderr, /x\.css: .*slows down every change/, sel);
    }
});

test("a :has() rule that names a class, id or attribute at both ends passes", () => {
    const r = run(fixture({
        "skin.json": skin({ Patches: [{ MatchRegexString: "^Steam$", TargetCss: "x.css" }] }),
        "root.css": ":root { --a: #112233; }",
        "x.css": [
            "div:has(> .BottomBar)", ".Bar > div:has(.Q) .Icon", ".Bar > div:has(> button.Drop)", ".Bar > div:not(:has(.Q))",
            "html:has(img[alt='Steam']) #page", ".Item:has(.a, .b):hover > [role='row']", ".A > div > *", ".Btn:has(+ .Next)::before",
        ].map(sel => `${sel} { color: red; }`).join("\n"),
    }));
    assert.strictEqual(r.status, 0, r.stderr);
});

test("store pages allow no :has() rule that looks for attributes, wherever the file comes from", () => {
    const css = ".Card:has(> [role='list']) .Header { color: red; }";
    const url = "^https://store\\.steampowered\\.com/.*";
    const patch = { Patches: [{ MatchRegexString: url, TargetCss: "x.css" }] };
    const option = { Conditions: { Layout: { default: "On", values: { On: { TargetCss: { affects: ["^Steam$", url], src: "x.css" } } } } } };
    for (const manifest of [patch, option]) {
        const r = run(fixture({ "skin.json": skin(manifest), "root.css": ":root { --a: #112233; }", "x.css": css }));
        assert.strictEqual(r.status, 1);
        assert.match(r.stderr, /x\.css: .*store\/marks\.js/);
    }
    const r = run(fixture({
        "skin.json": skin(patch),
        "root.css": ":root { --a: #112233; }",
        "x.css": ".Card:has(> .List) .Header { color: red; } .Card[data-lumen-is~='row'] > div { color: red; }",
    }));
    assert.strictEqual(r.status, 0, r.stderr);
});

test("a :has() inside :has() fails (Chromium drops the whole rule)", () => {
    const r = run(fixture({
        "skin.json": skin(),
        "root.css": ":root { --a: #112233; }",
        "options/x.css": ":root:has(.Bar > div:not(:has(.Q))) .Page { color: red; }",
    }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /options\/x\.css: .*:has\(\) inside :has\(\)/);
});

test("--tag must match the skin.json version", () => {
    const root = fixture({ "skin.json": skin(), "root.css": ":root { --a: #112233; }" });
    assert.strictEqual(run(root, "--tag", "v1.0.0").status, 0);
    const r = run(root, "--tag", "v2.0.0");
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /does not match/);
});

const scaled = css => fixture({
    "skin.json": skin({ Patches: [{ MatchRegexString: ".*", TargetCss: "a.css" }] }),
    "root.css": ":root { --a: #112233; }",
    "a.css": css,
});

test("values on Lumen's scales pass", () => {
    const r = run(scaled(".a { font: 600 var(--lumen-fs-body)/20px x; padding: 4px 12px; gap: 2px 24px; margin: -6px 0 56px; transition: color var(--lumen-dur-fast) ease; animation: spin 1.8s linear infinite; letter-spacing: 0; }"));
    assert.strictEqual(r.status, 0, r.stderr);
});

test("raw font sizes, off-grid spacing, raw durations and tracked caps fail", () => {
    const r = run(scaled(".a { font-size: 13px; padding: 6px 10px; transition: opacity 250ms ease; letter-spacing: 0.04em; text-transform: uppercase; }"));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /font-size: 13px.*type scale/);
    assert.match(r.stderr, /off the 4px spacing grid \(6, 10px\)/);
    assert.match(r.stderr, /raw duration/);
    assert.match(r.stderr, /without tracking/);
    assert.match(r.stderr, /uppercase.*sentence case/);
});

// Steam renames its generated classes with every build.
const generated = files => fixture({ "skin.json": skin(), "root.css": ":root { --a: #112233; }", ...files });

test("a new generated class name fails", () => {
    const r = run(generated({ "a.css": ".Abc12defGHi- { color: red; }" }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /a\.css: generated class name \.Abc12defGHi-/);
});

test("a listed generated name passes", () => {
    const r = run(generated({ "a.css": ".Abc12defGHi- { color: red; }", "tools/generated-names.json": ["Abc12defGHi-"] }));
    assert.strictEqual(r.status, 0, r.stderr);
});

test("a listed name that is gone fails, so the list only shrinks", () => {
    const r = run(generated({ "tools/generated-names.json": ["Abc12defGHi-"] }));
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /Abc12defGHi- is no longer used/);
});
