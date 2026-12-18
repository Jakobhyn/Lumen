/* Browser preview for the installed Lumen theme, using the local dataset only. */
(() => {
    const data = window.lumenPreview;
    const view = document.querySelector("#view");
    const frame = document.querySelector("#frame");
    const rail = document.querySelector("#rail");
    const sheet = document.querySelector("#sheet");
    // The existing Lumen rail glyphs, independent of Steam's runtime.
    const navigation = [
        ["library", "Bibliothek", '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>'],
        ["store", "Store", '<path d="M5.5 8h13l-1 11.5a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'],
        ["community", "Community", '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="16.5" cy="8" r="2.6"/><path d="M16 13.2a4.6 4.6 0 0 1 4.5 4.8"/>'],
        ["profile", "Profil", '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'],
        ["downloads", "Downloads", '<path d="M12 4v11 M7.5 10.5l4.5 4.5 4.5-4.5 M5 19.5h14"/>'],
        ["friends", "Freunde & Chat", '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V15h0a2 2 0 0 1-2-2Z"/>'],
        ["settings", "Einstellungen", '<path d="M4 7h9 M17 7h3 M4 17h3 M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'],
    ];
    const icons = {
        back: "m14 5-7 7 7 7", next: "m10 5 7 7-7 7",
        search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 4 6 6",
        bell: "M5 17h14l-2-4V9A5 5 0 0 0 7 9v4z M10 20h4",
        menu: "M4 6h16M4 12h16M4 18h16",
        play: "m8 5 11 7-11 7z", close: "m6 6 12 12M18 6 6 18",
    };
    const settings = [
        ["Akzent", "accent", ["Windows", "Sky", "Violet", "Mint", "Amber", "Rose", "Custom"]],
        ["Fensterlayout", "layout", ["Classic", "Sidebar"]],
        ["Untere Leiste", "bottom", ["Floating", "Classic"]],
        ["Bibliotheksansicht", "library", ["Cinematic", "Classic"]],
        ["Bibliothekstrailer", "trailer", ["On", "Off"]],
        ["Weiterspielen", "continue", ["On", "Off"]],
        ["Store-Trailer", "store", ["Cinematic", "Still", "Classic"]],
        ["Startansicht", "startup", ["On", "Off"]],
    ];
    const optionLabels = { Classic: "Klassisch", Sidebar: "Seitenleiste", Floating: "Schwebend", On: "An", Off: "Aus" };
    const state = {
        filter: "", recommendation: 0, running: null, installed: new Set(data.owned.filter(game => game.installed).map(game => game.id)),
        cart: new Set(), wishlist: new Set(), paused: false, queue: data.queue, sorting: false, friend: null, messages: new Map(),
        signedIn: true, settings: Object.fromEntries(settings.map(([, key, values]) => [key, values[0]])),
        custom: "#60cdff", overlay: "", notice: "", news: null, issueResolved: false,
    };
    const positions = new Map();
    const number = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
    const percent = new Intl.NumberFormat("de-DE", { style: "percent", minimumFractionDigits: 1 });
    const euros = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
    const date = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "UTC" });
    const fullDate = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    const bytes = value => value >= 1e9 ? `${number.format(value / 1e9)} GB` : `${number.format(value / 1e6)} MB`;
    const playtime = value => value % 60 ? `${Math.floor(value / 60)} Std. ${value % 60} Min.` : `${value / 60} Std.`;
    const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    const vector = shape => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
    const symbol = path => vector(`<path d="${path}"/>`);
    // Same geometry as lumen-shell-mark.svg. Inline so file previews can render it too.
    const mark = `<svg class="lumen-mark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M5 4h4v11h10l-3 5H5z M12 4h7l-4 7h-3z"/>
        </svg>`;
    const initial = name => `<span class="initial" aria-hidden="true">${escape(name[0])}</span>`;
    const action = (label, cmd, { kind = "secondary", icon, value, disabled = false, expanded } = {}) =>
        `<button type="button" class="control ${kind}" data-action="${cmd}"${value === undefined ? "" : ` data-value="${escape(value)}"`}${disabled ? " disabled" : ""}${expanded === undefined ? "" : ` aria-expanded="${expanded}" aria-controls="sheet"`}>${icon ? symbol(icons[icon]) : ""}<span class="${kind === "icon-control" ? "sr-only" : ""}">${label}</span></button>`;
    const link = (label, href, kind = "secondary") => `<a class="control ${kind}" href="${href}"><span>${label}</span></a>`;
    const status = (label, tone = "neutral") => `<span class="badge ${tone}">${label}</span>`;
    const empty = message => `<p class="empty-note">${message}</p>`;
    const list = rows => `<ul class="entry-list">${rows.map(row => `<li>${row}</li>`).join("")}</ul>`;
    const row = (title, detail, end = "") => `<div class="entry"><div><strong>${title}</strong>${detail ? `<small>${detail}</small>` : ""}</div>${end}</div>`;
    const section = (id, title, contents, classes = "", headerAside = "") => {
        const heading = `<h2 id="${id}-title" tabindex="-1">${title}</h2>`;
        const header = headerAside ? `<header class="list-heading">${heading}${headerAside}</header>` : heading;
        return `<section class="${classes}" id="${id}" aria-labelledby="${id}-title">${header}${contents}</section>`;
    };
    const title = (name, subtitle = "", buttons = "") => `<header class="title-row"><div><h1 id="page-title" tabindex="-1">${name}</h1>${subtitle ? `<p class="sub">${subtitle}</p>` : ""}</div>${buttons && `<div class="actions">${buttons}</div>`}</header>`;
    const note = '<p class="sample">Sample data</p>';
    const href = (kind, game) => `#/${kind}/game/${game.slug}`;
    const storeUrl = game => `https://store.steampowered.com/app/${game.id}/`;
    const communityUrl = game => `https://steamcommunity.com/app/${game.id}`;
    const lastPlayed = game => game.sessions[0] ? date.format(new Date(game.sessions[0].date)) : "Noch nicht gespielt";
    const tags = game => `<ul class="tag-list">${game.tags.map(tag => `<li>${tag}</li>`).join("")}</ul>`;
    const gameButton = game => action(state.running === game.id ? "Beenden" : state.installed.has(game.id) ? "Spielen" : "Installieren", "play", { kind: "primary", icon: "play", value: game.id });

    function gameSummary(id, game, context, buttons) {
        const resume = id === "library-resume";
        const label = resume ? `${id}-title` : "page-title";
        const gameTitle = resume ? `<h2 id="${label}">${game.name}</h2>` : "";
        return `<section class="panel game-summary" id="${id}" data-component="game-summary" aria-labelledby="${label}"><div class="summary-copy">${gameTitle}${context}</div><div class="actions">${buttons}</div></section>`;
    }

    function library() {
        const game = data.resume;
        const active = state.running === game.id;
        const banner = state.settings.continue === "On" ? gameSummary("library-resume", game,
            `<p class="muted">Zuletzt gespielt am ${lastPlayed(game)} · <span class="num">${playtime(game.minutes)}</span> gespielt</p>`,
            gameButton(game) + link("Spieleseite", href("library", game))) : "";
        const listPanel = section("library-games", "Meine Spiele", '<div id="game-list"></div>', "list-block",
            '<p class="meta" id="game-count"></p>');
        const news = section("library-news", "Neuigkeiten", list(data.news.map((item, index) =>
            `<button type="button" class="entry-button" data-action="news" data-value="${index}">${row(data.getGame(item.game).name, item.title, `<span class="muted num">${date.format(new Date(item.date))}</span>`)}</button>`
        )), "list-block", action("Alle Neuigkeiten", "all-news"));
        return title("Bibliothek", active ? `${game.name} läuft.` : `${game.name} ist startbereit.`) + note +
            `<div class="flow">${banner}<div class="split">${listPanel}${news}</div></div>`;
    }

    function renderLibraryList() {
        const root = document.querySelector("#game-list");
        if (!root) return;
        const matching = data.owned.filter(game => game.name.toLowerCase().includes(state.filter.toLowerCase()));
        const installed = matching.filter(game => state.installed.has(game.id)).length;
        document.querySelector("#game-count").textContent = `${installed} von ${matching.length} Spielen installiert`;
        root.innerHTML = matching.length ? list(matching.map(game => `<a class="entry-button" href="${href("library", game)}">${row(
                game.name, lastPlayed(game), status(state.installed.has(game.id) ? "Installiert" : "Nicht installiert", state.installed.has(game.id) ? "positive" : "neutral")
            )}</a>`)) : empty("Keine passenden Spiele.");
    }

    function store() {
        const game = data.storeGames[state.recommendation];
        const recommendation = section("store-recommendation", "Spielvorschau",
            `<div class="panel store-selection"><img src="${game.screenshots[0].standard}" alt=""><h3>${game.name}</h3>
            <p class="hover_review_summary">${escape(game.periods[0].rating)}</p>${tags(game)}${link("Spiel öffnen", href("store", game))}</div>`,
            "list-block");
        return `<div class="store-browse-view">` + title("Store") + note + `<div class="split">${recommendation}${section("store-games", "Spiele", list(data.storeGames.map((item, index) =>
            `<button type="button" class="entry-button" aria-pressed="${index === state.recommendation}" data-action="recommend-select" data-value="${index}">${row(item.name, item.tags.join(" · "))}</button>`
        )), "list-block")}</div></div>`;
    }

    function storeGame(game) {
        const inCart = state.cart.has(game.id);
        const wished = state.wishlist.has(game.id);
        const developer = game.developer || "Valve";
        const price = game.price == null ? "" : euros.format(game.price / 100);
        const rows = game.periods.map((period, index) =>
            `<div class="user_reviews_summary_row" data-tooltip-html="${escape(period.detail || "")}">
                <span class="subtitle${index === 0 ? " all" : ""}">${escape(period.label)}</span>
                <span class="game_review_summary">${escape(period.rating)}</span>
                ${period.count == null ? "" : `<span class="responsive_hidden">(${number.format(period.count)})</span>`}
            </div>`).join("");
        const media = escape(JSON.stringify({ appName: game.name, screenshots: game.screenshots }));
        // Supply the same inputs Steam provides so the preview uses the installed renderer.
        return `<div class="page_content_ctn">
            <div class="page_top_area" hidden>
                <div class="gamehighlight_desktopcarousel" data-props="${media}"></div>
                <div class="game_page_background game">
                    <p class="game_description_snippet">${escape(game.description)}</p>
                    <div id="userReviews">${rows}</div>
                    <div id="game_area_purchase_section_add_to_cart_preview">
                        <span class="game_purchase_price">${price}</span>
                        <div class="btn_addtocart">${action(inCart ? "Aus Warenkorb entfernen" : "In den Warenkorb", "cart", { value: game.id, kind: "btn_green_steamui" })}</div>
                    </div>
                    <div id="add_to_wishlist_area" ${wished ? 'style="display:none"' : ""}><a href="#AddToWishlist">Auf die Wunschliste</a></div>
                    <div id="add_to_wishlist_area_success" ${wished ? "" : 'style="display:none"'}><a href="#RemoveFromWishlist">Auf der Wunschliste</a></div>
                </div>
                <div class="glance_ctn_responsive_left">
                    <div class="release_date"><span class="subtitle">Veröffentlichung</span><span class="date">${fullDate.format(new Date(game.date))}</span></div>
                    <div class="dev_row"><span class="subtitle">Entwickler</span><span class="summary">${escape(developer)}</span></div>
                    <div class="dev_row"><span class="subtitle">Herausgeber</span><span class="summary">${escape(developer)}</span></div>
                </div>
                <div class="apphub_OtherSiteInfo"><a href="${communityUrl(game)}">Community-Hub</a></div>
            </div>
            <section id="app_reviews_hash" class="store-preview-reviews">
                <h2 class="user_reviews_header">Nutzerrezensionen</h2>
                ${link("Rezensionen auf Steam", `${storeUrl(game)}#app_reviews_hash`)}
            </section>
        </div>`;
    }

    function classicStoreGame(game) {
        const developer = game.developer || "Valve";
        const facts = section("store-facts", "Spielinformationen",
            `<dl class="facts"><dt>Entwickler</dt><dd>${developer}</dd><dt>Herausgeber</dt><dd>${developer}</dd><dt>Veröffentlichung</dt><dd class="num">${fullDate.format(new Date(game.date))}</dd><dt>Tags</dt><dd>${tags(game)}</dd></dl>${link("Community-Hub", communityUrl(game))}`, "panel");
        const media = section("store-media", "Medien",
            `<div data-component="game-media-panel"><p class="muted">Offizielle Trailer und Screenshots zu ${game.name}.</p>${link("Medien auf Steam", storeUrl(game))}</div>`, "panel");
        return title(game.name, "Steam-Store") + note +
            gameSummary("store-game", game, `<p class="muted">${game.description}</p><p class="price num">${euros.format(game.price / 100)}</p>`,
                action(state.cart.has(game.id) ? "Aus Warenkorb entfernen" : "In den Warenkorb", "cart", { value: game.id, kind: "primary" })) +
            `<div class="details-grid">${media}${facts}</div>`;
    }

    function libraryGame(game) {
        const running = state.running === game.id;
        const context = `<p class="muted">${playtime(game.minutes)} gespielt · ${lastPlayed(game)}</p>`;
        const activities = game.sessions.length ? list(game.sessions.map(session =>
            row(date.format(new Date(session.date)), "", `<span class="num">${session.minutes} Min.</span>`)
        )) : empty("Noch keine Aktivitäten.");
        const achievements = game.achievements || [];
        return title(game.name, running ? "Spiel läuft." : state.installed.has(game.id) ? "Startbereit." : "Nicht installiert.") + note +
            gameSummary("library-game", game, context, gameButton(game) + action("Mehr", "more")) +
            `<div class="details-grid">${section("library-game-activity", "Aktivität", activities + action("Nach oben", "top"), "panel")}${section("library-game-achievements", "Errungenschaften",
                achievements.length ? `<p class="muted">${achievements.filter(item => item.unlocked).length} freigeschaltet · ${achievements.filter(item => !item.unlocked).length} offen im Ausschnitt</p>` +
                    list(achievements.map(item => row(item.name, "", status(item.unlocked ? "Freigeschaltet" : "Offen", item.unlocked ? "positive" : "neutral")))) + action("Alle Errungenschaften", "achievements", { value: game.id })
                    : empty("Keine Errungenschaften verfügbar."), "panel")}</div>`;
    }

    function downloads() {
        const { transfer } = data;
        const rate = state.paused ? 0 : transfer.rates.at(-1).bytes / 1e6;
        const progress = transfer.received / transfer.total;
        const queue = section("downloads-queue", "Warteschlange",
            `<p class="meta">${state.queue.length} Updates · ${bytes(state.queue.reduce((sum, item) => sum + item.bytes, 0))} ausstehend</p>` +
            list(state.queue.map(item => row(data.getGame(item.game).name, item.scheduled ? "Geplant" : "In Warteschlange", `<strong class="num">${bytes(item.bytes)}</strong>`))) +
            action(state.sorting ? "Wird sortiert…" : "Kleinste zuerst", "sort", { disabled: state.sorting }), "list-block");
        return title("Downloads", state.paused ? "Half-Life 2 ist pausiert." : "Half-Life 2 wird heruntergeladen.", action(state.paused ? "Fortsetzen" : "Pausieren", "pause", { kind: "primary" })) + note +
            `<div class="split"><div class="flow"><section class="panel" id="downloads-current" aria-labelledby="download-title"><h2 id="download-title">${data.getGame(transfer.game).name}</h2>
            <dl class="transfer-values"><div><dt>Fortschritt</dt><dd class="price num">${percent.format(progress)}</dd></div><div><dt>Geladen</dt><dd class="num">${bytes(transfer.received)} von ${bytes(transfer.total)}</dd></div><div><dt>Jetzt</dt><dd class="num">${rate} MB/s</dd></div></dl>
            <progress value="${transfer.received}" max="${transfer.total}" aria-label="Downloadfortschritt"></progress><p class="progress-labels num"><span>0 GB</span><span>${bytes(transfer.total)}</span></p></section>
            <section class="panel" aria-labelledby="rate-title"><h2 id="rate-title">Downloadrate</h2><div class="chart" id="rate-chart"></div></section></div>${queue}</div>`;
    }

    function friends() {
        const selected = data.friends.find(friend => friend.name === state.friend);
        const contacts = section("friends-list", "Freunde", list(data.friends.map(friend =>
            `<button class="entry-button" type="button" data-action="friend" data-value="${friend.name}" aria-pressed="${selected === friend}">${row(initial(friend.name) + friend.name, "", status(friend.online ? "Online" : "Offline", friend.online ? "positive" : "neutral"))}</button>`
        )), "list-block");
        const chat = selected ? section("friend-chat", selected.name,
            (state.messages.get(selected.name)?.length ? list(state.messages.get(selected.name).map(message => row(data.account.name, escape(message)))) : empty("Noch keine Nachrichten.")) +
            '<form id="chat-form" class="field-stack"><label for="chat-message">Nachricht</label><input id="chat-message" name="message" required maxlength="500"><button class="control primary" type="submit"><span>Senden</span></button></form>' + action("Zur Freundesliste", "friend-back"), "panel") : "";
        return title("Freunde & Chat") + note + `<div class="split${selected ? " has-chat" : ""}">${contacts}${chat}</div>`;
    }

    function profile() {
        return title("Profil") + note + `<div class="panel compact-card">${state.signedIn ? row(initial(data.account.name) + data.account.name, "Persönliches Steam-Profil") + link("Konto wechseln", "#/signin") : empty("Kein Konto ausgewählt.") + link("Anmelden", "#/signin")}</div>`;
    }

    function settingsPage() {
        return title("Lumen-Einstellungen", "", action("Oberfläche neu laden", "apply-settings", { kind: "primary" })) +
            `<p class="feedback" aria-live="polite">${state.notice}</p><div class="details-grid settings-grid">
            <section class="panel settings-example"><h2>${mark} Lumen</h2><p class="muted">Farben, Fenster und Spielmedien</p></section>
            <section class="panel settings-fields" aria-label="Darstellungsoptionen">${settings.map(([label, key, values]) =>
                `<div class="setting"><label for="setting-${key}">${label}</label><select id="setting-${key}" data-setting="${key}">${values.map(value =>
                    `<option value="${value}"${state.settings[key] === value ? " selected" : ""}>${optionLabels[value] || value}</option>`).join("")}</select></div>`
            ).join("")}${state.settings.accent === "Custom" ? `<div class="setting"><label for="custom-accent">Eigene Farbe</label><input type="color" id="custom-accent" value="${state.custom}"></div>` : ""}</section></div>`;
    }

    function signIn() {
        return title("Steam-Anmeldung") + note + section("saved-accounts", "Gespeicherte Konten",
            list([`<button class="entry-button" type="button" data-action="sign-in">${row(initial(data.account.name) + data.account.name, state.signedIn ? "Aktives Konto" : "Gespeichertes Konto")}</button>`]) +
            action("Anderes Konto", "account-form"), "panel compact-card");
    }

    const simpleViews = {
        library, store, downloads, friends, profile, settings: settingsPage, signin: signIn,
        community: () => title("Community") + section("community-hub", "Spiele-Hubs", '<p class="muted">Spiele-Hubs und Diskussionen auf Steam.</p>' + link("Portal 2 Community-Hub", communityUrl(data.resume)), "panel compact-card"),
        startup: () => title("Steam-Start") + `<div class="panel compact-card startup">${mark}<p role="status">Steam wird gestartet.</p>${link("Zur Bibliothek", "#/library")}</div>`,
    };

    function current() {
        if (!location.hash) return { route: "store", nested: "game", game: data.storeGames[0] };
        const [route, nested, slug] = location.hash.slice(2).split("/");
        const game = nested === "game" && (route === "store" ? data.storeGames.find(item => item.slug === slug) : data.getGame(slug));
        return { route: route || "library", game, nested };
    }

    function navLinks(compact = false, includeAll = true) {
        const { route } = current();
        return navigation.slice(0, includeAll ? navigation.length : 4).map(([id, label, icon]) =>
            `<a class="control nav-link${compact ? " rail-link" : ""}" href="#/${id}"${id === route ? ' aria-current="page"' : ""}${compact ? ` title="${label}"` : ""}>${vector(icon)}<span class="${compact ? "sr-only" : ""}">${label}</span></a>`
        ).join("");
    }

    function renderFrame() {
        const useRail = document.documentElement.dataset.layout === "Sidebar";
        const menu = `<button type="button" data-action="menu" class="control brand" aria-label="Steam-Menü" aria-expanded="${state.overlay === "menu"}" aria-controls="sheet">${mark}<span>Lumen</span><span class="menu-indicator" aria-hidden="true">${symbol(icons.menu)}</span></button>`;
        const history = action("Zurück", "back", { kind: "icon-control", icon: "back" }) +
            action("Vorwärts", "forward", { kind: "icon-control", icon: "next" });
        const compactTitle = escape(view.querySelector("h1")?.textContent || "Bibliothek");
        frame.innerHTML = menu + `<div class="history">${history}</div><span class="compact-title">${compactTitle}</span>` +
            `<nav class="frame-nav" aria-label="Steam-Navigation">${navLinks(false, false)}</nav>` +
            '<div class="frame-tools">' + action("Spiele suchen", "search", { kind: "icon-control", icon: "search", expanded: state.overlay === "search" }) +
            action("Benachrichtigungen", "notifications", { kind: "icon-control", icon: "bell", expanded: state.overlay === "notifications" }) +
            `<a href="#/profile" class="control account" aria-label="Profil: ${data.account.name}">${initial(data.account.name)}<span>${state.signedIn ? data.account.name : "Konto"}</span></a></div>` +
            `<nav class="quick ${document.documentElement.dataset.bottom === "Classic" ? "classic" : ""}" aria-label="Schnellzugriffe">${navigation.slice(4).map(([id, label, icon]) =>
                `<a class="control nav-link rail-link" href="#/${id}" aria-label="${label}" title="${label}">${vector(icon)}</a>`).join("")}</nav>`;
        rail.hidden = !useRail;
        if (useRail) rail.innerHTML = navLinks(true);
    }

    function exerciseState() {
        const params = new URLSearchParams(location.search);
        const mode = params.get("state");
        if (!["empty", "loading", "error"].includes(mode) || state.issueResolved) return;
        const requested = params.get("block");
        const block = requested ? document.getElementById(requested) : view.querySelector("section, .game-summary");
        if (!block || !view.contains(block)) return;
        const heading = block.querySelector("h2, h3");
        const name = heading?.textContent || view.querySelector("h1").textContent;
        block.replaceChildren(...(heading ? [heading] : []));
        if (mode === "loading") {
            block.setAttribute("aria-busy", "true");
            block.insertAdjacentHTML("beforeend", '<p role="status" class="sr-only">Wird geladen</p><div class="skeleton" aria-hidden="true"></div>');
        } else {
            block.removeAttribute("aria-busy");
            block.insertAdjacentHTML("beforeend", mode === "empty" ? empty(`${name}: Keine Einträge.`) :
                `<p class="empty-note" role="status">${name} konnten nicht geladen werden.</p>${action("Erneut versuchen", "retry")}`);
        }
    }

    let closeStoreDetails;
    function render({ restore } = {}) {
        const { route, game, nested } = current();
        const root = document.documentElement;
        const cinematic = route === "store" && Boolean(game) && state.settings.store !== "Classic";
        root.toggleAttribute("data-preview-store", route === "store");
        root.classList.remove("lumen-hero-on", "lumen-hero-off");
        view.classList.toggle("store-preview", cinematic);
        closeStoreDetails?.();
        closeStoreDetails = undefined;
        applyAppearance();
        let contents;
        if (nested === "game") {
            if (route === "store" && game) contents = cinematic ? storeGame(game) : classicStoreGame(game);
            if (route === "library" && game?.owned) contents = libraryGame(game);
            contents ||= title("Spiel nicht gefunden") + link("Zur Bibliothek", "#/library");
        } else {
            contents = Object.hasOwn(simpleViews, route) ? simpleViews[route]() : title("Ansicht nicht gefunden") + link("Zur Bibliothek", "#/library");
        }
        view.innerHTML = contents;
        if (cinematic) {
            const add = view.querySelector("#add_to_wishlist_area");
            const on = view.querySelector("#add_to_wishlist_area_success");
            for (const [area, wished] of [[add, true], [on, false]]) {
                area.firstElementChild.onclick = event => {
                    event.preventDefault();
                    if (wished) state.wishlist.add(game.id); else state.wishlist.delete(game.id);
                    add.style.display = wished ? "none" : "";
                    on.style.display = wished ? "" : "none";
                };
            }
            closeStoreDetails = window.renderLumenStoreHero();
            view.querySelector(".lumen-hero").insertAdjacentHTML("afterbegin", note);
            view.querySelector("h1").tabIndex = -1;
        }
        document.title = `${view.querySelector("h1").textContent} · Lumen`;
        renderLibraryList();
        renderFrame();
        exerciseState();
        const chart = document.querySelector("#rate-chart");
        if (chart) document.fonts.ready.then(() => {
            if (!chart.isConnected) return;
            const rates = data.transfer.rates;
            window.Charts.line(chart, { labels: rates.map(item => item.time),
                series: [{ name: "Downloadrate", values: rates.map(item => item.bytes / 1e6) }],
                format: value => `${number.format(value)} MB/s`, tickFormat: number.format, height: 180, yTicks: [0, 10, 20, 30] });
        });
        restore?.();
    }

    let returnFocus;
    let activeSearch = 0;
    function searchResults(input = sheet.querySelector("input")) {
        const matches = data.games.filter(game => game.name.toLowerCase().includes(input.value.trim().toLowerCase())).slice(0, 5);
        const result = sheet.querySelector("#search-results");
        activeSearch = Math.max(0, Math.min(activeSearch, matches.length - 1));
        result.innerHTML = matches.length ? list(matches.map((game, index) =>
            `<a class="entry-button" href="${href(game.owned ? "library" : "store", game)}" id="search-game-${game.id}"${index === activeSearch ? ' data-selected="true"' : ""}>${row(game.name, game.owned ? "Bibliothek" : "Store")}</a>`
        )) : empty("Keine Spiele gefunden.");
    }

    function openSheet(kind, element, value) {
        if (!sheet.open) returnFocus = element;
        state.overlay = kind;
        returnFocus?.setAttribute("aria-expanded", "true");
        const news = state.news;
        const game = data.getGame(value);
        const views = {
            menu: ["Steam-Menü", `<nav class="sheet-nav" aria-label="Steam-Ziele">${navLinks()}${link("Konto wechseln", "#/signin")}</nav><div class="actions">
                ${action("Benachrichtigungen", "notifications", { icon: "bell" })}${action("Zurück", "back", { icon: "back" })}${action("Vorwärts", "forward", { icon: "next" })}</div>`],
            search: ["Spiele suchen", '<label for="game-search">Spielname</label><input type="search" id="game-search" autocomplete="off" aria-controls="search-results"><div id="search-results" aria-live="polite"></div>'],
            notifications: ["Benachrichtigungen", empty("Keine neuen Benachrichtigungen.")],
            news: [news?.title, news ? `<p class="muted">${data.getGame(news.game).name}</p><p>${news.body}</p>` : ""],
            "all-news": ["Neuigkeiten", list(data.news.map(item => row(data.getGame(item.game).name, item.title + " · " + item.body)))],
            achievements: ["Errungenschaften", list((game?.achievements || []).map(item => row(item.name, item.unlocked ? "Freigeschaltet" : "Offen")))],
            "account-form": ["Anderes Konto", link("Steam-Anmeldung öffnen", "https://store.steampowered.com/login/")],
        };
        const [label, body] = views[kind];
        sheet.classList.toggle("navigation-sheet", kind === "menu");
        sheet.innerHTML = `<header class="sheet-header"><h2 id="sheet-title">${label}</h2>${action("Schließen", "close", { kind: "icon-control", icon: "close" })}</header><div class="sheet-content">${body}</div>`;
        if (!sheet.open) sheet.showModal();
        if (kind === "search") {
            const input = sheet.querySelector("input");
            if (current().route === "library") input.value = state.filter;
            activeSearch = 0;
            searchResults(input);
            input.focus();
        } else sheet.querySelector('[data-action="close"]').focus();
    }

    function applyAppearance() {
        const root = document.documentElement;
        const storeRoute = root.hasAttribute("data-preview-store");
        root.dataset.layout = storeRoute && !state.layoutChosen ? "Sidebar" : state.settings.layout;
        root.dataset.bottom = state.settings.bottom;
        root.dataset.accent = storeRoute && !state.accentChosen ? "Violet" : state.settings.accent;
        root.style.setProperty("--custom-accent", state.custom);
    }

    function change(actionName, value) {
        switch (actionName) {
        case "play": {
            const id = Number(value);
            if (!state.installed.has(id)) state.installed.add(id);
            else state.running = state.running === id ? null : id;
            break;
        }
        case "recommend": state.recommendation = (state.recommendation + 1) % data.storeGames.length; break;
        case "recommend-select": state.recommendation = Number(value); break;
        case "cart": {
            const id = Number(value);
            if (state.cart.has(id)) state.cart.delete(id); else state.cart.add(id);
            break;
        }
        case "pause": state.paused = !state.paused; break;
        case "sort":
            if (state.sorting) return false;
            state.sorting = true;
            setTimeout(() => {
                state.queue = data.sortedQueue(state.queue);
                state.sorting = false;
                if (current().route === "downloads") render({ restore: () => view.querySelector('[data-action="sort"]')?.focus() });
            }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 167);
            break;
        case "friend": state.friend = value; break;
        case "friend-back": state.friend = null; break;
        case "apply-settings": state.notice = "Oberfläche aktualisiert."; applyAppearance(); break;
        case "retry": state.issueResolved = true; break;
        default: return false;
        }
        return true;
    }

    document.addEventListener("click", event => {
        if (sheet.open && event.target.closest("a[href^='#/']")) sheet.close();
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const { action: cmd, value } = button.dataset;
        if (["menu", "search", "notifications", "news", "all-news", "achievements", "account-form"].includes(cmd)) {
            if (cmd === "news") state.news = data.news[Number(value)];
            openSheet(cmd, button, value);
            return;
        }
        if (cmd === "close") { sheet.close(); return; }
        if (cmd === "back" || cmd === "forward") {
            if (sheet.open) sheet.close();
            history[cmd]();
            return;
        }
        if (cmd === "sign-in") { state.signedIn = true; location.hash = "/library"; return; }
        if (cmd === "more" || cmd === "top") {
            const target = document.querySelector(cmd === "more" ? "#library-game-activity-title" : "#page-title");
            target.focus({ preventScroll: true });
            target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
            return;
        }
        if (change(cmd, value)) render({ restore: () => {
            if (cmd === "cart" && view.classList.contains("store-preview")) {
                view.querySelector(".lumen-btn--accent")?.focus({ preventScroll: true });
                return;
            }
            const same = [...view.querySelectorAll("button[data-action]")].find(node => node.dataset.action === cmd && node.dataset.value === value);
            if (same && !same.disabled) same.focus({ preventScroll: true });
            if (cmd === "friend") document.querySelector("#chat-message")?.focus({ preventScroll: true });
            if (cmd === "friend-back") view.querySelector('[data-action="friend"]')?.focus();
            if (cmd === "retry") view.querySelector("h1")?.focus({ preventScroll: true });
        } });
    });

    document.addEventListener("input", event => {
        if (event.target.id !== "game-search") return;
        activeSearch = 0;
        if (current().route === "library") {
            state.filter = event.target.value;
            renderLibraryList();
        }
        searchResults(event.target);
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && sheet.open) {
            event.preventDefault();
            sheet.close();
            return;
        }
        if (event.target.id !== "game-search") return;
        const results = [...sheet.querySelectorAll("#search-results a")];
        if (event.key === "Enter" && results[activeSearch]) { event.preventDefault(); results[activeSearch].click(); }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            activeSearch += event.key === "ArrowDown" ? 1 : -1;
            searchResults(event.target);
        }
    });
    sheet.addEventListener("close", () => {
        state.overlay = "";
        returnFocus?.setAttribute("aria-expanded", "false");
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });

    document.addEventListener("change", event => {
        const key = event.target.dataset.setting;
        if (!key && event.target.id !== "custom-accent") return;
        if (key) state.settings[key] = event.target.value; else state.custom = event.target.value;
        if (key === "accent") state.accentChosen = true;
        if (key === "layout") state.layoutChosen = true;
        if (key === "accent" || !key) applyAppearance();
        if (key === "accent") render({ restore: () => document.querySelector("#setting-accent")?.focus() });
    });
    view.addEventListener("submit", event => {
        if (event.target.id !== "chat-form") return;
        event.preventDefault();
        const message = new FormData(event.target).get("message").trim();
        if (!message) return;
        state.messages.set(state.friend, [...(state.messages.get(state.friend) || []), message]);
        render({ restore: () => document.querySelector("#chat-message")?.focus() });
    });

    let oldHash = location.hash;
    window.addEventListener("hashchange", () => {
        positions.set(oldHash, window.scrollY);
        oldHash = location.hash;
        if (sheet.open) sheet.close();
        state.filter = "";
        state.notice = "";
        state.issueResolved = false;
        render();
        view.querySelector("h1")?.focus({ preventScroll: true });
        window.scrollTo(0, positions.get(oldHash) || 0);
    });

    applyAppearance();
    render();
})();
