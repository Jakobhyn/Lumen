// js/lumen-settings.js: Lumen's own settings page.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load, tick } = require("./helpers");

const CONDITIONS = {
    Accent: { tab: "Colors", default: "Game", values: { Game: {}, Windows: {},
        Sky: { TargetCss: { affects: ["^Steam$"], src: "options/accent-sky.css" } },
        Violet: { TargetCss: { affects: ["^Steam$"], src: "options/accent-violet.css" } },
        Custom: {} } },
    Header: { tab: "Window", description: "Compact or Classic.", default: "Compact", values: { Compact: {}, Classic: {} } },
    "Startup screen": { tab: "Window", default: "On", values: { On: {}, Off: {} } },
    "Trailer autoplay": { tab: "Window", default: "On", values: {
        On: {},
        Off: { TargetCss: { affects: [".*"], src: "options/autoplay-off.css" } },
    } },
    Animations: { tab: "Window", default: "On", values: {
        On: { TargetCss: { affects: ["^(Steam|Steam Games List)$"], src: "options/animations.css" } },
        Off: {},
    } },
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
    for (const src of ["options/accent-violet.css", "tokens.css", "client.css"]) {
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
                    if (method === "Core_GetThemeColorOptions") return JSON.stringify([{ color: "--lumen-user-accent", hex: "#112233", type: 5 }]);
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

test("adds a header button that opens the page with the accent colors only", async () => {
    const { w } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    const btn = $(w, ".TitleBarControls > .lumen-settings-btn");
    assert.ok(btn);
    btn.click();
    await tick(30);
    assert.ok($(w, ".lumen-settings .lumen-settings__panel"));
    assert.strictEqual($(w, ".lumen-settings__heading").textContent, "Accent color");
    assert.deepStrictEqual($$(w, ".lumen-settings__swatch").map(e => e.title), ["Game", "Windows", "Sky", "Violet", "Custom"]);
    assert.strictEqual($(w, ".lumen-settings__name").textContent, "Violet");
    // The saved color wins over the default.
    assert.strictEqual($(w, '.lumen-settings__swatch[aria-checked="true"]').getAttribute("aria-label"), "Violet");
    assert.deepStrictEqual($$(w, ".lumen-settings button").map(b => b.className).filter(c => !/swatch|close|well|switch/.test(c)), []);
});

test("a color is saved and its stylesheet swapped right away", async () => {
    const { w, calls } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    $(w, '.lumen-settings__swatch[aria-label="Sky"]').click();
    await tick(10);
    assert.deepStrictEqual({ ...calls.find(c => c[0] === "Core_ChangeCondition")[1] }, { theme: "Lumen", newData: "Sky", condition: "Accent" });
    const link = $(w, 'link[href$="options/accent-sky.css"]');
    assert.ok(link, "new stylesheet");
    link.dispatchEvent(new w.Event("load"));
    assert.strictEqual($(w, 'link[href$="options/accent-violet.css"]'), null, "old one gone once the new one is in");
    assert.ok(link.nextElementSibling.href.endsWith("tokens.css"), "before the base CSS");
});

test("the accent previews right away", async () => {
    const { w, calls } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    $(w, '.lumen-settings__swatch[aria-label="Sky"]').click();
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

test("the Game accent has its own swatch and previews the light accent", async () => {
    const { w } = client({ Accent: "Game" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    const game = $(w, '.lumen-settings__swatch[aria-label="Game"]');
    assert.ok(game.classList.contains("is-game"));
    assert.strictEqual(game.getAttribute("aria-checked"), "true");
    game.click();
    assert.strictEqual(w.document.documentElement.style.getPropertyValue("--lumen-accent-preset"), "#ececec");
});

// ---- the own color ----

async function opened(chosen) {
    const c = client(chosen);
    load(c.w, "js/lumen-settings.js");
    await tick(30);
    c.w.LumenSettings.open();
    await tick(30);
    return c;
}
const colorCalls = calls => calls.filter(c => c[0] === "Core_ChangeColor").map(c => ({ ...c[1] }));
const type = (w, text, event = "input") => {
    const field = $(w, ".lumen-settings__hex");
    field.value = text;
    field.dispatchEvent(new w.Event(event));
    return field;
};

test("the hex field shows the saved color", async () => {
    const { w } = await opened();
    assert.strictEqual($(w, ".lumen-settings__hex").value, "#112233");
    assert.ok($(w, ".lumen-settings__picker").hidden);
    $(w, ".lumen-settings__well").click();
    assert.ok(!$(w, ".lumen-settings__picker").hidden);
});

test("a typed hex value is saved and selects Custom", async () => {
    const { w, calls } = await opened();
    type(w, "#FF8800");
    assert.strictEqual(w.document.documentElement.style.getPropertyValue("--lumen-user-accent"), "#ff8800");
    await tick(500);
    assert.deepStrictEqual(colorCalls(calls), [{ theme: "Lumen", color_name: "--lumen-user-accent", new_color: "#ff8800", color_type: 5 }]);
    assert.ok(calls.some(c => c[0] === "Core_ChangeCondition" && c[1].newData === "Custom"));
    assert.strictEqual($(w, '.lumen-settings__swatch[aria-checked="true"]').title, "Custom");
});

test("only a full hex color is saved; a short one is completed on enter", async () => {
    const { w, calls } = await opened();
    // RootColors accepts opaque #rrggbb only; anything else breaks Steam's start.
    for (const bad of ["#12", "#12345", "red", "#12345678", "#ggg"]) type(w, bad);
    type(w, "#abc");
    await tick(500);
    assert.deepStrictEqual(colorCalls(calls), []);
    type(w, "abc", "change");
    await tick(500);
    assert.deepStrictEqual(colorCalls(calls).map(c => c.new_color), ["#aabbcc"]);
    assert.strictEqual($(w, ".lumen-settings__hex").value, "#aabbcc");
    assert.strictEqual(type(w, "nonsense", "change").value, "#aabbcc", "back to the last color");
});

test("the hue slider and the keyboard pick a color, saved once when it settles", async () => {
    const { w, calls } = await opened();
    type(w, "#ff0000");
    await tick(500);
    calls.length = 0;
    const hue = $(w, ".lumen-settings__hue");
    for (const v of ["60", "120"]) { hue.value = v; hue.dispatchEvent(new w.Event("input")); }
    assert.strictEqual($(w, ".lumen-settings__hex").value, "#00ff00");
    $(w, ".lumen-settings__area").dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await tick(500);
    assert.deepStrictEqual(colorCalls(calls).map(c => c.new_color), ["#00f200"]);
});

test("the own color shows only while Custom is chosen", async () => {
    const { w } = await opened();
    const own = $(w, ".lumen-settings__custom");
    const dot = title => $(w, `.lumen-settings__swatch[title="${title}"]`);
    assert.ok(own.hidden);
    dot("Custom").click();
    await tick(10);
    assert.ok(!own.hidden && !$(w, ".lumen-settings__picker").hidden);
    dot("Game").click();
    await tick(10);
    assert.ok(own.hidden);
});

test("a preset picked right after an own color stays", async () => {
    const { w, calls } = await opened();
    type(w, "#ff8800");
    $(w, '.lumen-settings__swatch[title="Sky"]').click();
    await tick(500);
    assert.strictEqual($(w, '.lumen-settings__swatch[aria-checked="true"]').title, "Sky");
    assert.strictEqual(calls.filter(c => c[0] === "Core_ChangeCondition").at(-1)[1].newData, "Sky");
    assert.strictEqual(colorCalls(calls).length, 1, "the own color is still saved");
});

// ---- the old "Windows" default moves to "Game" once ----

test("a saved Windows accent moves to Game once", async () => {
    const { w, calls } = client({ Accent: "Windows" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.deepStrictEqual({ ...calls.find(c => c[0] === "Core_ChangeCondition")[1] }, { theme: "Lumen", newData: "Game", condition: "Accent" });
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), "1");
});

test("a chosen color is left alone", async () => {
    const { w, calls } = client({ Accent: "Mint" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.ok(!calls.some(c => c[0] === "Core_ChangeCondition"));
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), "1");
});

test("the switch happens only once", async () => {
    const { w, calls } = client({ Accent: "Windows" });
    w.localStorage.setItem("lumen.accentMigrated", "1");
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.ok(!calls.some(c => c[0] === "Core_ChangeCondition"));
});

test("no flag when Millennium does not answer", async () => {
    const w = page("", { url: "https://steamloopback.host/index.html" });
    w.document.title = "Steam";
    Object.defineProperty(w, "opener", { value: {} });
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), null);
});

test("Windows waits while Millennium does not know Game yet", async () => {
    const saved = CONDITIONS.Accent.values.Game;
    delete CONDITIONS.Accent.values.Game;
    try {
        const { w, calls } = client({ Accent: "Windows" });
        load(w, "js/lumen-settings.js");
        await tick(30);
        assert.ok(!calls.some(c => c[0] === "Core_ChangeCondition"));
        assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), null);
    } finally {
        CONDITIONS.Accent.values = { Game: saved, ...CONDITIONS.Accent.values };
    }
});

test("the switch tries again in the same session when Millennium comes up late", async () => {
    const { w, calls } = client({ Accent: "Windows" });
    const ready = w.opener.Millennium;
    delete w.opener.Millennium;
    load(w, "js/lumen-settings.js");
    await tick(30);
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), null);
    w.opener.Millennium = ready;
    await tick(2100);
    assert.ok(calls.some(c => c[0] === "Core_ChangeCondition" && c[1].newData === "Game"));
    assert.strictEqual(w.localStorage.getItem("lumen.accentMigrated"), "1");
});

test("the page has a switch for trailer autoplay, on by default", async () => {
    const { w } = client();
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    const sw = $(w, ".lumen-settings__switch");
    assert.strictEqual(sw.getAttribute("role"), "switch");
    assert.strictEqual(sw.getAttribute("aria-checked"), "true");
    assert.match($(w, ".lumen-settings__row").textContent, /Autoplay trailers/);
});

test("the switch saves Off, applies it here at once and switches back", async () => {
    const { w, calls } = client({ Accent: "Violet" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    $(w, ".lumen-settings__switch").click();
    await tick(10);
    const save = calls.filter(c => c[0] === "Core_ChangeCondition").at(-1)[1];
    assert.deepStrictEqual({ ...save }, { theme: "Lumen", newData: "Off", condition: "Trailer autoplay" });
    assert.ok($(w, 'link[href$="options/autoplay-off.css"]'), "stylesheet added");
    assert.strictEqual($(w, ".lumen-settings__switch").getAttribute("aria-checked"), "false");
    $(w, ".lumen-settings__switch").click();
    await tick(10);
    const back = calls.filter(c => c[0] === "Core_ChangeCondition").at(-1)[1];
    assert.strictEqual(back.newData, "On");
    assert.strictEqual($(w, ".lumen-settings__switch").getAttribute("aria-checked"), "true");
});

test("a saved Off shows the switch off", async () => {
    const { w } = client({ Accent: "Violet", "Trailer autoplay": "Off" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    assert.strictEqual($(w, ".lumen-settings__switch").getAttribute("aria-checked"), "false");
});

test("the switch speaks German", async () => {
    const { w } = client();
    w.history.replaceState(null, "", "/index.html?LANGUAGE=german");
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    assert.match($(w, ".lumen-settings__row").textContent, /Trailer automatisch abspielen/);
});

// The second row of the page, under trailer autoplay.
const animations = w => $$(w, ".lumen-settings__row")[1];

test("the page has a switch for animations too, on by default", async () => {
    const { w, calls } = client({ Accent: "Violet" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    const sw = animations(w).querySelector("[role=switch]");
    assert.strictEqual(sw.getAttribute("aria-label"), "Animations");
    assert.strictEqual(sw.getAttribute("aria-checked"), "true");
    sw.click();
    await tick(10);
    const save = calls.filter(c => c[0] === "Core_ChangeCondition").at(-1)[1];
    assert.deepStrictEqual({ ...save }, { theme: "Lumen", newData: "Off", condition: "Animations" });
    assert.strictEqual(sw.getAttribute("aria-checked"), "false");
});

test("switching animations back on adds the stylesheet ahead of the theme", async () => {
    const { w } = client({ Accent: "Violet", Animations: "Off" });
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    animations(w).querySelector("[role=switch]").click();
    await tick(10);
    const links = $$(w, "link[rel=stylesheet]").map(l => l.getAttribute("href"));
    const at = name => links.findIndex(href => href.endsWith(name));
    assert.ok(at("options/animations.css") >= 0, "added");
    assert.ok(at("options/animations.css") < at("client.css"), "before the base CSS");
});

test("the animations switch speaks German", async () => {
    const { w } = client();
    w.history.replaceState(null, "", "/index.html?LANGUAGE=german");
    load(w, "js/lumen-settings.js");
    await tick(30);
    w.LumenSettings.open();
    await tick(30);
    assert.match(animations(w).textContent, /Animationen/);
});
