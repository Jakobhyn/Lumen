// tools/selectors.js: the doctor's and check.js's view of the theme's selectors.
const { test } = require("node:test");
const assert = require("node:assert");
const { cssSelectors, probeSelector, generatedNames } = require("../tools/selectors");

test("splits rules, skipping comments, keyframes and at-rule preludes", () => {
    const css = `/* .no {} */ .a, .b:is(.c, .d) { x: 1 } @media (max-width: 9px) { .e { x: 1 } }
        @keyframes k { from { x: 1 } to { x: 2 } }`;
    assert.deepStrictEqual(cssSelectors(css), [".a", ".b:is(.c, .d)", ".e"]);
});

test("braces and commas inside strings do not split rules, and repeats are listed once", () => {
    const css = `@import url("x.css"); .a::before { content: "{ .no, }" } .a::before { x: 1 } [title="x, y"] { x: 1 }`;
    assert.deepStrictEqual(cssSelectors(css), [".a::before", `[title="x, y"]`]);
});

test("the probe drops interaction states and pseudo-elements", () => {
    const cases = {
        ".a:hover > .b::before": ".a > .b",
        ".a:focus-visible": ".a",
        ".a:not(:hover)": ".a",
        ".a:not(:hover, .x)": ".a:not(.x)",
        ".a:not(.x:hover)": ".a",
        ".a:is(:hover, :focus-within) .b": ".a .b",
        ".a > :hover": ".a > *",
        ".a:has(> b:active)": ".a:has(> b)",
        ".a:not(:disabled)": ".a:not(:disabled)",
        ".a ::-webkit-scrollbar": ".a",
        ".a:before": ".a",
        '[data-x=":hover"]:hover': '[data-x=":hover"]',
        "::-webkit-scrollbar-thumb:hover": null,
    };
    for (const [input, out] of Object.entries(cases)) assert.strictEqual(probeSelector(input), out, input);
});

test("finds Steam's generated names and leaves readable ones", () => {
    assert.deepStrictEqual(
        generatedNames("#x .DFhzzTUhoEs- :is(input), ._6-rISlJoUe0-:hover, .-IN79XL9SlI- {}", ".css"),
        ["DFhzzTUhoEs-", "_6-rISlJoUe0-", "-IN79XL9SlI-"]);
    assert.deepStrictEqual(generatedNames(".PagedSettingsDialog_PageListItem, .lumen-card__action-label, .two_column {}", ".css"), []);
    assert.deepStrictEqual(generatedNames('// .Ts7QPz3pNsA-\nq(".Abc12defGHi-"); c.contains("Zyx98wvuTSr-");', ".js"),
        ["Abc12defGHi-", "Zyx98wvuTSr-"]);
});

test("a class name built up in pieces is not mistaken for a generated one", () => {
    assert.deepStrictEqual(generatedNames('el.className = "lumen-shelf-" + n; v = "--accent-ab-";', ".js"), []);
});
