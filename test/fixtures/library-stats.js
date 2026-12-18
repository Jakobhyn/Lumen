// Sample Steam records for tests and browser previews. The theme reads the active account.
function sampleLibrary(now) {
    const gibibyte = 2 ** 30;
    const day = 86400;
    const recentTitles = [
        [1627720, "Lies of P"], [1911610, "Windblown"], [880940, "Pummel Party"],
        [381210, "Dead by Daylight"], [1458140, "Pacific Drive"], [632360, "Risk of Rain 2"],
        [1145360, "Hades"], [367520, "Hollow Knight"], [504230, "Celeste"],
        [413150, "Stardew Valley"], [620, "Portal 2"], [550, "Left 4 Dead 2"],
        [588650, "Dead Cells"],
    ];
    const played = Array.from({ length: 208 }, (_, index) => {
        const [appid, name] = recentTitles[index] ?? [3_000_000 + index];
        const minutes = [252, 174][index] ?? 0;
        const installed = index < 48;
        return {
            appid, display_name: name, app_type: 1, installed,
            rt_last_time_played: now - (index < 2 ? index + 2 : index + 14) * day,
            minutes_playtime_last_two_weeks: minutes,
            minutes_playtime_forever: index === 0 ? 1074 : minutes || 60,
            size_on_disk: installed ? (index === 0 ? 51 : 24) * gibibyte : 0,
        };
    });
    const unplayed = Array.from({ length: 251 }, (_, index) => ({
        appid: 4_000_000 + index, app_type: 1, rt_last_time_played: 0,
        installed: index < 12, size_on_disk: index < 12 ? 19 * gibibyte : 0,
    }));
    unplayed[12].size_on_disk = 32 * gibibyte;
    const visible = [...played, ...unplayed];
    const installed = visible.filter(app => app.installed);
    console.assert(visible.length === 459 && played.length + unplayed.length === visible.length, "Library counts agree");
    console.assert(installed.length === 60 && installed.reduce((sum, app) => sum + app.size_on_disk, 0) === 1407 * gibibyte, "Installations agree with disk use");
    console.assert(played.reduce((sum, app) => sum + app.minutes_playtime_last_two_weeks, 0) === 426, "Recent playtime adds up");
    return [...visible,
        { appid: 5_000_001, app_type: 1, visible_in_game_list: false, installed: true },
        { appid: 5_000_002, app_type: 4, installed: true },
    ];
}

if (typeof module === "object") module.exports = sampleLibrary;
else globalThis.lumenSampleLibrary = sampleLibrary;
