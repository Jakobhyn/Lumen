// js/menu-motion.js: a menu Steam keeps ready fades in again each time it shows.
const { test } = require("node:test");
const assert = require("node:assert");
const { page, load } = require("./helpers");

// A menu window with its rows' finished fade and an animation of its own.
function menu() {
    const w = page("", { url: "about:blank?createflags=4538634" });
    const played = [];
    const animation = animationName => ({ animationName, play: () => played.push(animationName) });
    w.document.getAnimations = () => [animation("lumen-menu-in"), animation("spin")];
    let visibility = "hidden";
    Object.defineProperty(w.document, "visibilityState", { get: () => visibility });
    const become = state => {
        visibility = state;
        w.document.dispatchEvent(new w.Event("visibilitychange"));
    };
    return { w, played, become };
}

test("the fade starts over every time the menu window shows", () => {
    const { w, played, become } = menu();
    load(w, "js/menu-motion.js");
    become("visible");
    become("hidden");
    become("visible");
    assert.deepStrictEqual(played, ["lumen-menu-in", "lumen-menu-in"], "only the fade, once per appearance");
});

test("loading the script twice does not start the fade twice", () => {
    const { w, played, become } = menu();
    load(w, "js/menu-motion.js");
    load(w, "js/menu-motion.js");
    become("visible");
    assert.deepStrictEqual(played, ["lumen-menu-in"]);
});
