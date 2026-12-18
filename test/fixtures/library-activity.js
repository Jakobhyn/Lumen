// Representative Steam records for the local preview and tests.
function sampleActivity(now, online = "Online") {
    const friends = [
        ["Juno", "How They Built the Pyramids"], ["Komet", "Dice Hoarder"],
        ["MiraK", ""], ["Moos", ""], ["Zimt", ""],
    ].map(([display_name, current_game_name], index) => ({
        accountid: index + 1, display_name, current_game_name, localized_online_status: online,
    }));
    const waiting = [[1145360, "Hades"], [367520, "Hollow Knight"], [504230, "Celeste"], [413150, "Stardew Valley"]];
    const completed = [
        [251570, "7 Days to Die", 26], [381210, "Dead by Daylight", 49],
        [960090, "Bloons TD 6", 50], [2141910, "Magic: The Gathering Arena", 51],
    ];
    const names = new Map([...waiting, ...completed, [620, "Portal 2"]]);
    const transfers = waiting.map(([appid]) => ({ appid }));
    const downloadsStore = {
        CurrentViewingDownloadOverview: { update_appid: 0, update_state: "None" },
        QueuedTransfers: transfers.slice(0, 3),
        ScheduledTransfers: transfers.slice(3),
        RecentlyCompleted: completed.map(([appid, , hours]) => ({ appid, completed: true, completed_time: now - hours * 3600 })),
    };
    const activeTransfer = {
        update_appid: 620, update_state: "Downloading", paused: false,
        overall_percent_complete: 0.55, update_network_bytes_per_second: 24 * 2 ** 20,
    };
    console.assert(friends.length === 5 && friends.filter(f => f.current_game_name).length === 2, "Online and playing friend counts agree");
    const queue = [...downloadsStore.QueuedTransfers, ...downloadsStore.ScheduledTransfers];
    console.assert(queue.length === 4 && new Set(queue.map(row => row.appid)).size === queue.length, "Waiting and scheduled downloads add up");
    const history = downloadsStore.RecentlyCompleted;
    console.assert(history.length === 4 && history.every((row, i) => !i || history[i - 1].completed_time > row.completed_time), "Completed downloads are newest first");
    console.assert(Math.round(activeTransfer.overall_percent_complete * 100) === 55 && activeTransfer.update_network_bytes_per_second / 2 ** 20 === 24, "Portal 2 progress and transfer rate agree");
    return { friends, downloadsStore, activeTransfer, names };
}

if (typeof module === "object") module.exports = sampleActivity;
else globalThis.lumenSampleActivity = sampleActivity;
