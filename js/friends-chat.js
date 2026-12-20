// Lumen: with the friends column (setting "Friends panel: Right side") a chat
// opens as a floating panel beside the column instead of in a window of its own.
// Steam's friends tree can draw chats itself ("single window"); the column is
// that tree, so it is Steam's real chat, and options/friends-dock.css floats it.
// The mode is on only while the panel holds chats. If Steam's internals have
// changed, nothing is touched and chats open as before.
(() => {
    if (window.__lumenFriendsChat) return;

    const root = document.documentElement;
    const de = (new URLSearchParams(location.search).get("LANGUAGE") || "english") === "german";
    const LABEL = de
        ? { minimize: "Chat minimieren", popout: "Chat in eigenem Fenster öffnen", close: "Chat schließen" }
        : { minimize: "Minimize chat", popout: "Open chat in its own window", close: "Close chat" };
    const NEEDED = ["GetRootChatPerContextData", "GetPerContextChatData", "GetTabSetByUniqueID", "CreateNewTabFromUniqueID",
        "ShowAndOrActivateTabByID", "CloseTab", "ConvertDefaultTabSetToPopup", "SerializePopupState"];
    let ui = null;
    let chats = null;   // Steam's chat data for the main window
    let host = null;    // the friends column
    const S = selector => window.LumenSel?.(selector) ?? selector;   // shared/names.js

    const inPopup = () => !!chats.GetPopupForTabSet(chats.default_tabset);
    const docked = () => chats.IsFriendsListSingleWindow() && !inPopup() ? chats.default_tabset.tabCount : 0;
    const minimize = on => root.classList.toggle("lumen-chat-min", on);

    // Steam marks the tab in front only with a generated class, so the theme
    // marks it itself for its accent.
    function markActive() {
        const { tabs, activeTab } = chats.default_tabset;
        host.querySelectorAll(S(".ChatTab")).forEach((tab, i) => tab.toggleAttribute("data-lumen-active", tabs[i] === activeTab));
    }

    function sync() {
        const open = docked() > 0;
        root.classList.toggle("lumen-chat-open", open);
        if (open) return markActive();
        minimize(false);
        if (chats.IsFriendsListSingleWindow() && !chats.default_tabset.tabCount) chats.SetFriendsListSingleWindowMode(false);
    }

    function close() {
        for (const tab of [...chats.default_tabset.tabs]) ui.CloseTab(chats.browser_context, tab);
        sync();
    }

    function popout() {
        const title = document.title;
        chats.SetFriendsListSingleWindowMode(false);
        ui.ConvertDefaultTabSetToPopup(chats.browser_context);
        document.title = title;   // Steam names the window after the friends list
        sync();
    }

    // Steam's one door for showing a chat, for friends and group chats alike.
    function wrap() {
        const original = ui.ShowAndOrActivateTabByID;
        const show = function (context, id, activate = true) {
            if (ui.GetPerContextChatData(context) !== chats || inPopup()) return original.apply(ui, [context, id, activate]);
            const found = ui.GetTabSetByUniqueID(chats, id);
            if (found && found.tabSet !== chats.default_tabset) return original.apply(ui, [context, id, activate]);
            const first = !docked();
            chats.SetFriendsListSingleWindowMode(true);
            let tab = found?.tab;
            if (tab) { if (activate) found.tabSet.ActivateTab(tab); }
            else tab = ui.CreateNewTabFromUniqueID(chats.default_tabset, id, activate);
            if (activate) {
                minimize(false);
                chats.responsive_window_state.SetActiveView(1);
            } else if (first) minimize(true);
            ui.SerializePopupState();
            sync();
            return tab;
        };
        ui.ShowAndOrActivateTabByID = show;
        window.addEventListener("pagehide", () => {
            if (ui.ShowAndOrActivateTabByID === show) ui.ShowAndOrActivateTabByID = original;
        });
    }

    function controls() {
        const bar = document.createElement("div");
        bar.className = "lumen-chat-controls";
        const actions = { minimize: () => minimize(!root.classList.contains("lumen-chat-min")), popout, close };
        for (const [name, action] of Object.entries(actions)) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "lumen-chat-" + name;
            button.title = LABEL[name];
            button.setAttribute("aria-label", LABEL[name]);
            button.addEventListener("click", action);
            bar.append(button);
        }
        host.append(bar);
        // a click on a tab of the minimized panel opens it again
        host.addEventListener("click", event => {
            if (event.target.closest?.(".multiChatDialog .ChatTabs")) minimize(false);
        });
        let queued = false;
        new MutationObserver(() => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => { queued = false; sync(); });
        }).observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }

    function attach() {
        const opener = window.opener;
        const dock = document.getElementById("lumen-friends-dock");
        const store = opener?.g_FriendsUIApp?.m_UIStore;
        if (!opener?.__lumenFriendsDockMounted || !dock || !store) return false;
        if (NEEDED.some(name => typeof store[name] !== "function")) return null;
        ui = store;
        host = dock;
        chats = ui.GetRootChatPerContextData();
        wrap();
        controls();
        sync();
        return true;
    }

    // The column mounts after Steam's friends app is ready, so wait for it.
    function wait({ timeout = 130000 } = {}) {
        return new Promise(resolve => {
            const start = performance.now();
            (function poll() {
                let done;
                try { done = attach(); } catch { return resolve(false); }   // Steam changed: leave chats alone
                if (done === true) resolve(true);
                else if (done === null || performance.now() - start > timeout) resolve(false);
                else setTimeout(poll, 250);
            })();
        });
    }

    window.__lumenFriendsChat = { ready: wait(window.__lumenFriendsChatOptions) };
})();
