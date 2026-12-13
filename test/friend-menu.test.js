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

test("Trading's rows are told apart by their props, not their position", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const inventory = { key: null, type: "St", props: { friend: {} } };
    const offer = { key: null, type: "L", props: { onSelected() {}, children: "x" } };
    const extra = { key: null, type: "L", props: { somethingElse: true } };
    for (const rows of [[inventory, offer], [offer, inventory]]) {
        const { proto, instance } = fakeSubMenu(rows, [{ key: "trading" }]);
        w.__lumenFriendMenu.patchSubMenu(proto);
        const keys = Object.fromEntries(Array.from(instance.render(), c => [c.type, c.key]));
        assert.deepStrictEqual(keys, { St: "lumen-inventory", L: "lumen-tradeoffer" });
    }
    const { proto, instance } = fakeSubMenu([inventory, extra, offer], [{ key: "trading" }]);
    w.__lumenFriendMenu.patchSubMenu(proto);
    assert.deepStrictEqual(Array.from(instance.render(), c => c.key), ["lumen-inventory", null, "lumen-tradeoffer"]);
});

test("the patch can be undone and is then installed again from a live window", () => {
    const w = page("", { url: URL_EN });
    load(w, "js/friend-menu.js");
    const { proto, instance } = fakeSubMenu([el("setnickname")]);
    const original = proto.render;
    w.__lumenFriendMenu.patchSubMenu(proto);
    w.__lumenFriendMenu.restore();
    assert.strictEqual(proto.render, original);
    assert.strictEqual(instance.render(), "orig");
    assert.strictEqual(w.__lumenFriendMenu.patchSubMenu(proto), true);
    assert.strictEqual(instance.render().length, 1);
});

test("the styles key on the data attribute, which React never rewrites, not on a class", () => {
    const css = fs.readFileSync(path.join(__dirname, "..", "client.css"), "utf8");
    const section = css.slice(css.indexOf("/* ---- Friend menu"), css.indexOf("/* ---- Friends list and chat"));
    assert.ok(section.length > 500);
    assert.strictEqual(/\.lumen-fm(?![-\w])/.test(section), false);
    const { menu } = menuPage();
    menu.className = "contextMenu visible ready";
    assert.ok(menu.hasAttribute("data-lumen-fm"));
});

test("an offline friend's flat menu has the closing divider only", () => {
    const w = page(fixture("friend-menu-offline.html"), { url: URL_EN });
    w.document.querySelector(".contextMenuContents").insertAdjacentHTML(
        "beforeend",
        '<div role="menuitem" class="contextMenuItem" data-key="setnickname">Add Nickname</div>' +
            '<div role="menuitem" class="contextMenuItem" data-key="block">Block</div>',
    );
    load(w, "js/friend-menu.js");
    const menu = w.document.querySelector(".contextMenu");
    w.__lumenFriendMenu.build(menu);
    assert.deepStrictEqual(Array.from(menu.querySelectorAll(".lumen-fm-divider"), d => d.dataset.lumenAfter), ["rest"]);
});

test("flatten patches the submenu class found from a live row and redraws each instance once", () => {
    const w = page(
        '<div class="contextMenu"><div class="contextMenuContents"><div class="SubMenu" role="menuitem"></div></div></div>',
        { url: URL_EN },
    );
    load(w, "js/friend-menu.js");
    const proto = { render() { return "orig"; } };
    let redraws = 0;
    const instance = Object.create(proto);
    instance.constructor = { prototype: proto };
    instance.forceUpdate = () => { redraws++; };
    instance.props = { label: "Manage", children: [] };
    const row = w.document.querySelector(".SubMenu");
    row["__reactFiber$x"] = { tag: 5, return: { tag: 1, memoizedProps: instance.props, stateNode: instance, return: null } };
    const menu = w.document.querySelector(".contextMenu");
    assert.strictEqual(w.__lumenFriendMenu.flatten(menu), true);
    assert.strictEqual(w.__lumenFriendMenu.flatten(menu), true);
    assert.strictEqual(redraws, 1);
    assert.ok(proto.__lumenOriginalRender);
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
