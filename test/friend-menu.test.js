const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { page, load, tick } = require("./helpers");

const fixture = name => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const URL_EN = "https://steamloopback.host/index.html?LANGUAGE=english";
const URL_DE = "https://steamloopback.host/index.html?LANGUAGE=german";
const URL_FR = "https://steamloopback.host/index.html?LANGUAGE=french";

function menuPage(name = "friend-menu.html", url = URL_EN) {
    const w = page(fixture(name), { url });
    load(w, "js/friend-menu.js");
    const menu = w.document.querySelector(".contextMenu");
    w.__lumenFriendMenu.build(menu);
    return { w, menu };
}

const bar = menu => [...menu.querySelectorAll(".lumen-fm-bar .lumen-fm-btn")];

test("a friend menu gets a bar with Message, Voice and Profile in that order", () => {
    const { menu } = menuPage();
    assert.deepStrictEqual(bar(menu).map(b => b.dataset.lumenKind), ["message", "voice", "profile"]);
    assert.deepStrictEqual(bar(menu).map(b => b.textContent.trim()), ["Message", "Voice", "Profile"]);
});

test("the Launch row is marked as the launch kind", () => {
    const { menu } = menuPage();
    assert.strictEqual(menu.querySelector('[data-key="launchgame"]').dataset.lumenKind, "launch");
});

test("a row with an unknown key stays in the menu, visible and unchanged", () => {
    const w = page(fixture("friend-menu.html"), { url: URL_EN });
    const rows = w.document.querySelector(".contextMenuContents");
    rows.insertAdjacentHTML("beforeend", '<div role="menuitem" class="contextMenuItem" data-key="brandnew">Brand new</div>');
    load(w, "js/friend-menu.js");
    w.__lumenFriendMenu.build(w.document.querySelector(".contextMenu"));
    const row = rows.querySelector('[data-key="brandnew"]');
    assert.ok(row, "row kept");
    assert.strictEqual(row.textContent, "Brand new");
    assert.strictEqual(row.dataset.lumenKind, undefined);
    assert.strictEqual(row.hidden, false);
});

test("a menu that is not a friend menu is left alone", () => {
    const w = page(
        '<div class="contextMenu"><div class="contextMenuContents">' +
            '<div role="menuitem" class="contextMenuItem" data-key="store">Store</div>' +
            '<div role="menuitem" class="contextMenuItem" data-key="library">Library</div>' +
            "</div></div>",
        { url: URL_EN },
    );
    load(w, "js/friend-menu.js");
    const menu = w.document.querySelector(".contextMenu");
    w.__lumenFriendMenu.build(menu);
    assert.strictEqual(menu.querySelector(".lumen-fm-bar"), null);
    assert.strictEqual(menu.innerHTML.includes("lumen-fm"), false);
});

test("building twice leaves exactly one bar and one hint per row", () => {
    const { w, menu } = menuPage();
    w.__lumenFriendMenu.build(menu);
    assert.strictEqual(menu.querySelectorAll(".lumen-fm-bar").length, 1);
    assert.strictEqual(menu.querySelectorAll('[data-lumen-kind="together"] .lumen-fm-hint').length, 1);
});

test("the bar speaks German when Steam does, and falls back to English otherwise", () => {
    assert.strictEqual(bar(menuPage("friend-menu.html", URL_DE).menu)[0].textContent.trim(), "Nachricht");
    assert.strictEqual(bar(menuPage("friend-menu.html", URL_FR).menu)[0].textContent.trim(), "Message");
});

test("an offline friend has no game rows and no stray divider", () => {
    const { menu } = menuPage("friend-menu-offline.html");
    assert.strictEqual(bar(menu).length, 3);
    const rows = [...menu.querySelector(".contextMenuContents").children];
    rows.forEach((el, i) => {
        if (!el.classList.contains("lumen-fm-divider")) return;
        assert.ok(i > 0 && i < rows.length - 1, "divider at an edge");
        assert.ok(!rows[i + 1].classList.contains("lumen-fm-divider"), "two dividers in a row");
    });
});

test("a menu rendered after load is rebuilt by the observer", async () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    w.document.body.innerHTML = fixture("friend-menu.html");
    await tick(80);
    assert.strictEqual(w.document.querySelectorAll(".lumen-fm-bar").length, 1);
});

// ---- flattening Trading and Manage (the submenu class's render) ----

function fakeSubMenu(children, ancestors = []) {
    const proto = {
        render() { return "orig"; },
    };
    // a fiber chain: ancestors are listed from the nearest outward
    let fiber = null;
    for (const spec of [...ancestors].reverse()) fiber = { return: fiber, ...spec };
    const instance = Object.create(proto, {});
    instance.props = { label: "x", children };
    instance._reactInternals = { return: fiber };
    return { proto, instance };
}

const el = key => ({ key, type: "L", props: {} });

test("a submenu with Manage's rows renders its rows instead of itself", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const { proto, instance } = fakeSubMenu([el("setnickname"), el("removefriend")]);
    assert.strictEqual(w.__lumenFriendMenu.patchSubMenu(proto), true);
    assert.deepStrictEqual(Array.from(instance.render(), c => c.key), ["setnickname", "removefriend"]);
});

test("Trading's two rows get the keys inventory and trade offer", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const { proto, instance } = fakeSubMenu([el(null), el(null)], [{ key: "trading" }]);
    w.__lumenFriendMenu.patchSubMenu(proto);
    assert.deepStrictEqual(Array.from(instance.render(), c => c.key), ["lumen-inventory", "lumen-tradeoffer"]);
});

test("any other submenu keeps rendering as Steam draws it", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const { proto, instance } = fakeSubMenu([el("somethingelse")]);
    w.__lumenFriendMenu.patchSubMenu(proto);
    assert.strictEqual(instance.render(), "orig");
});

test("patching the same submenu class twice wraps it once", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const { proto, instance } = fakeSubMenu([el("setnickname")]);
    w.__lumenFriendMenu.patchSubMenu(proto);
    const once = proto.render;
    assert.strictEqual(w.__lumenFriendMenu.patchSubMenu(proto), true);
    assert.strictEqual(proto.render, once);
    assert.strictEqual(instance.render().length, 1);
});

test("with the rows already flat the bar shows all five blocks", () => {
    const w = page(fixture("friend-menu.html"), { url: URL_EN });
    w.document.querySelector(".contextMenuContents").insertAdjacentHTML(
        "beforeend",
        '<div role="menuitem" class="contextMenuItem" data-key="quickaccess">Favorite</div>' +
            '<div role="menuitem" class="contextMenuItem" data-key="removefriend">Remove</div>',
    );
    load(w, "js/friend-menu.js");
    w.__lumenFriendMenu.build(w.document.querySelector(".contextMenu"));
    assert.deepStrictEqual(
        bar(w.document.querySelector(".contextMenu")).map(b => b.dataset.lumenKind),
        ["message", "voice", "profile", "favorite", "remove"],
    );
});
