// js/lumen-settings.js: Lumen's own settings page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const CONDITIONS = {
    Accent: { tab: "Colors", default: "Windows", values: { Windows: {}, Sky: {}, Violet: {}, Custom: {} } },
    Header: { tab: "Window", description: "Compact or Classic.", default: "Compact", values: { Compact: {}, Classic: {} } },
    "Startup screen": { tab: "Window", default: "On", values: { On: {}, Off: {} } },
    "Store trailer": { tab: "Store", default: "Cinematic", values: { Cinematic: {}, Still: {}, Classic: {} } },
    "Bottom bar": { tab: "Window", default: "Floating", values: {
        Floating: { TargetCss: { affects: ["^(Steam|Steam Games List)$"], src: "options/bottom-floating.css" } },
        Classic: {},
    } },
    "Continue banner": { tab: "Library", default: "On", values: {
        On: { TargetJs: { affects: ["^(Steam|Steam Games List)$"], src: "js/library-home.js" } },
        Off: {},
    } },
};

function client(chosen = { Accent: "Violet", Header: "Classic" }) {
    const w = page(`<div class="TopBar"><div class="TitleBarControls"><div class="bell"></div></div></div>`,
        { url: "https://steamloopback.host/index.html?LANGUAGE=english" });
    w.document.title = "Steam";
    for (const src of ["options/bottom-floating.css", "tokens.css", "client.css"]) {
        const l = w.document.createElement("link");
        l.rel = "stylesheet";
        l.href = "https://millennium.host/v1/themes/Lumen/" + src;
        w.document.head.append(l);
    }
    const calls = [];
    Object.defineProperty(w, "opener", {
        value: {
            Millennium: {
                callServerMethod: async (plugin, method, args) => {
                    calls.push([method, args]);
                    if (method === "Core_GetActiveTheme") return JSON.stringify({ data: { Conditions: CONDITIONS } });
                    if (method === "Core_GetStartConfig") return JSON.stringify({ conditions: { Lumen: chosen } });
                    return JSON.stringify({ success: true });
                },
            },
            SteamClient: { User: { StartRestart: () => calls.push(["restart"]) } },
            location: { reload: () => calls.push(["reload"]) },
        },
    });
    return { w, calls };
}

const $ = (w, s) => w.document.querySelector(s);
const $$ = (w, s) => [...w.document.querySelectorAll(s)];

test("adds a header button that opens the page with every option", async () => {
    const { w } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    const btn = $(w, ".TitleBarControls > .lumen-settings-btn");
    assert.ok(btn);
    btn.click();
    await tick(30);
    assert.ok($(w, ".lumen-settings"));
    assert.ok($(w, ".lumen-settings .lumen-settings__panel"));
    assert.deepStrictEqual($$(w, ".lumen-settings__card > .lumen-settings__title").map(e => e.textContent), ["Accent color", "Window", "Store", "Library"]);
    assert.strictEqual($$(w, ".lumen-settings__swatch").length, 4);
    assert.strictEqual($(w, '.lumen-settings__swatch[aria-checked="true"]').title, "Violet");
    // Saved values win over defaults; two-state On/Off options are switches.
    assert.strictEqual($(w, '.lumen-settings__seg[aria-checked="true"]').textContent, "Classic");
    assert.strictEqual($(w, ".lumen-settings__toggle").getAttribute("aria-checked"), "true");
});

test("a CSS option applies right away in this window", async () => {
    const { w } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    const seg = v => $$(w, ".lumen-settings__row[data-name='Bottom bar'] .lumen-settings__seg").find(b => b.textContent === v);
    seg("Classic").click();
    await tick(10);
    assert.strictEqual($(w, 'link[href$="options/bottom-floating.css"]'), null, "stylesheet removed");
    seg("Floating").click();
    await tick(10);
    const link = $(w, 'link[href$="options/bottom-floating.css"]');
    assert.ok(link, "stylesheet back");
    assert.ok(link.nextElementSibling.href.endsWith("tokens.css"), "before the base CSS");
    assert.ok(!$(w, ".lumen-settings").classList.contains("has-pending"), "no reload needed");
});

test("a choice is saved through Millennium and asks for a reload", async () => {
    const { w, calls } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    $$(w, ".lumen-settings__seg").find(b => b.textContent === "Still").click();
    await tick(10);
    assert.deepStrictEqual({ ...calls.find(c => c[0] === "Core_ChangeCondition")[1] }, { theme: "Lumen", newData: "Still", condition: "Store trailer" });
    assert.strictEqual($$(w, ".lumen-settings__seg").find(b => b.textContent === "Still").getAttribute("aria-checked"), "true");
    assert.ok(!$(w, ".lumen-settings").classList.contains("has-pending"));
    // Turning off a script that can't switch itself off needs a reload.
    $(w, ".lumen-settings__row[data-name='Continue banner'] .lumen-settings__toggle").click();
    await tick(10);
    assert.ok($(w, ".lumen-settings").classList.contains("has-pending"));
    $(w, ".lumen-settings__btn--accent").click();
    assert.ok(calls.some(c => c[0] === "reload"));
});

test("the accent previews right away", async () => {
    const { w, calls } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    $$(w, ".lumen-settings__swatch").find(b => b.title === "Sky").click();
    await tick(10);
    assert.strictEqual(w.document.documentElement.style.getPropertyValue("--lumen-accent-preset"), "#60CDFF");
    assert.ok(calls.some(c => c[0] === "Core_ChangeCondition" && c[1].condition === "Accent" && c[1].newData === "Sky"));
});

test("Escape closes the page", async () => {
    const { w } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape" }));
    assert.strictEqual($(w, ".lumen-settings"), null);
});

test("shows a retry instead of hanging when Millennium does not answer", async () => {
    const w = page(`<div class="TopBar"><div class="TitleBarControls"></div></div>`, { url: "https://steamloopback.host/index.html?LANGUAGE=english" });
    Object.defineProperty(w, "opener", { value: {} });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    assert.match($(w, ".lumen-settings__loading").textContent, /Couldn't load/);
    assert.ok($(w, ".lumen-settings__loading button"));
    $(w, ".lumen-settings-btn").click();
    assert.strictEqual($(w, ".lumen-settings"), null, "the button closes it again");
});

test("opened from a store page, it switches to the library first", async () => {
    const w = page(`<div class="TopBar"><div class="TitleBarControls"></div></div><div class="LocalContentContainer" style="display: none"></div>`,
        { url: "https://steamloopback.host/index.html?LANGUAGE=english" });
    const went = [];
    Object.defineProperty(w, "opener", { value: { SteamUIStore: { Navigate: p => went.push(p) } } });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    assert.deepStrictEqual(went, ["/library/home"]);
});

test("Left rail is unavailable with the Classic header", async () => {
    const { w } = client({ Header: "Classic" });
    CONDITIONS.Navigation = { tab: "Window", default: "Top", values: { Top: {}, "Left rail": {} } };
    try {
        load(w, "js/lumen-settings.js");
        await tick(30);
        w.LumenSettings.open();
        await tick(30);
        const rail = $$(w, ".lumen-settings__row[data-name='Navigation'] .lumen-settings__seg").find(b => b.textContent === "Left rail");
        assert.ok(rail.disabled);
        assert.match($(w, ".lumen-settings__row[data-name='Navigation'] .lumen-settings__hint").textContent, /Compact/);
    } finally {
        delete CONDITIONS.Navigation;
    }
});
