/* Local examples for the Lumen preview. The installed theme continues to use Steam's data. */
window.lumenPreview = (() => {
    const games = [
        { id: 620, slug: "portal-2", name: "Portal 2", owned: true, installed: true, minutes: 720,
            date: "2011-04-18", price: 999, tags: ["Rätsel", "Koop"],
            description: "Rätsel aus der Egoperspektive mit Einzelspieler- und Koop-Modus.",
            sessions: [{ date: "2026-12-03", minutes: 45 }, { date: "2026-12-01", minutes: 30 }],
            achievements: [{ name: "Aufgewacht", unlocked: true }, { name: "Massen- und Volumenerhaltung", unlocked: true }, { name: "Schiff über Bord", unlocked: false }] },
        { id: 220, slug: "half-life-2", name: "Half-Life 2", owned: true, installed: true, minutes: 315,
            date: "2004-11-16", tags: ["Action", "Einzelspieler"], description: "Als Gordon Freeman durch City 17.",
            sessions: [{ date: "2026-11-28", minutes: 25 }] },
        { id: 550, slug: "left-4-dead-2", name: "Left 4 Dead 2", owned: true, installed: false, minutes: 0,
            date: "2009-11-17", tags: ["Action", "Koop"], description: "Kooperative Kampagnen für Überlebende.", sessions: [] },
        { id: 400, slug: "portal", name: "Portal", owned: false, installed: false,
            date: "2007-10-10", price: 819, tags: ["Rätsel", "Einzelspieler"],
            description: "Löse die Testkammern von Aperture Science mit der Portalkanone.", sessions: [] },
    ];
    const account = { name: "Nordlicht" };
    // Review fixtures only. The local stills mirror the listed Steam CDN URLs for offline captures.
    const storeGames = [
        { id: 1942280, slug: "brotato", name: "Brotato", price: 249, tags: ["Roguelite", "Arena"],
            description: "Arena-Shooter aus der Vogelperspektive mit kurzen Roguelite-Runden.", developer: "Blobfish", date: "2023-06-23",
            periods: [
                { label: "Alle Rezensionen", rating: "Sehr positiv", count: 98765 },
                { label: "Neueste Rezensionen", rating: "Ausgeglichen", count: 1204, detail: "Letzte 30 Tage" },
            ],
            images: ["ss_79be0eea0299da76bc50cef160fb669509f74e0b", "ss_61ad3d242282311207828c1a7d87c1c9d7b4d8bf"] },
        { id: 620, periods: [
            { label: "Rezensionen (Deutsch)", rating: "Äußerst positiv", count: 8768 },
            { label: "Neueste Rezensionen", rating: "Äußerst positiv", count: 1552 },
        ], images: ["ss_f3f6787d74739d3b2ec8a484b5c994b3d31ef325", "ss_6a4f5afdaa98402de9cf0b59fed27bab3256a6f4"] },
        { id: 400, periods: [
            { label: "Rezensionen (Deutsch)", rating: "Äußerst positiv", count: 3558 },
            { label: "Neueste Rezensionen", rating: "Äußerst positiv", count: 868 },
        ], images: ["0000002582", "0000002583"] },
    ].map(record => ({
        ...games.find(game => game.id === record.id),
        ...record,
        screenshots: record.images.map((name, index) => {
            const file = `preview/store-media/${record.id}-${index + 1}.jpg`;
            const source = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${record.id}/${name}.1920x1080.jpg`;
            return { full: file, standard: file, source };
        }),
    }));
    const friends = [{ name: "Kiesel", online: true }, { name: "Mondfalter", online: false }];
    const news = [
        { game: 620, title: "Community-Beitrag", date: "2026-12-03", body: "Eine Runde Koop für das Wochenende." },
        { game: 220, title: "Update-Hinweis", date: "2026-12-01", body: "Ein Blick zurück auf City 17 und die Kapitel der Kampagne." },
    ];
    const transfer = { game: 220, received: 3_000_000_000, total: 8_000_000_000,
        rates: [{ time: "18:20", bytes: 12_000_000 }, { time: "18:21", bytes: 18_000_000 },
            { time: "18:22", bytes: 19_000_000 }, { time: "18:23", bytes: 24_000_000 }] };
    const queue = [{ game: 550, bytes: 1_200_000_000, scheduled: false }, { game: 620, bytes: 600_000_000, scheduled: true }];
    const getGame = id => games.find(game => game.id === Number(id) || game.slug === id);
    const owned = games.filter(game => game.owned);
    const resume = owned.filter(game => game.installed && game.sessions.length)
        .sort((a, b) => b.sessions[0].date.localeCompare(a.sessions[0].date))[0];
    const recommendations = [620, 400].map(getGame);
    const sortedQueue = rows => rows.map(row => ({ ...row, scheduled: false })).sort((a, b) => a.bytes - b.bytes);
    console.assert(owned.length === 3 && owned.filter(game => game.installed).length === 2, "Library totals");
    console.assert(resume.id === 620 && games.every(game => game.sessions.every((row, i, rows) => !i || row.date <= rows[i - 1].date)), "Most recent session");
    console.assert(owned.every(game => game.sessions.reduce((sum, row) => sum + row.minutes, 0) <= game.minutes), "Session duration reconciles with total");
    console.assert(resume.achievements.filter(row => row.unlocked).length === 2 && resume.achievements.length === 3, "Achievements reconcile");
    console.assert(transfer.total - transfer.received === 5_000_000_000 && transfer.received / transfer.total === 0.375 && transfer.rates.at(-1).bytes === 24_000_000, "Transfer totals");
    console.assert(queue.reduce((sum, row) => sum + row.bytes, 0) === 1_800_000_000 && sortedQueue(queue)[0].game === 620, "Queue totals and order");
    console.assert(storeGames[0].periods[1].count <= storeGames[0].periods[0].count, "Brotato recent reviews are part of the total");
    console.assert(storeGames.every(game => game.name && game.periods.length === 2 && game.screenshots.length === 2), "Store review fixtures");
    return { games, owned, resume, recommendations, getGame, account, friends, news, transfer, queue, sortedQueue, storeGames };
})();
