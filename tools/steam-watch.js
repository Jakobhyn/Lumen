// Opens an issue when Valve ships a new Steam client, so someone checks whether Lumen still fits.
// .github/workflows/steam-watch.yml runs it daily; --dry-run only prints what it would do.
const { execFileSync } = require("child_process");

const MANIFEST = "https://client-update.steamstatic.com/steam_client_win64";
const LABEL = "steam-update";

function parseVersion(manifest) {
    const match = /"version"\s+"(\d+)"/.exec(manifest);
    if (!match) throw new Error("no version in Valve's manifest");
    return match[1];
}

// issues: every issue with the label, open or closed. The issues are the only memory of what was reported.
function plan(version, issues) {
    if (issues.some(issue => issue.title.includes(`(${version})`))) return null;
    // The version is the client's build time in seconds.
    const day = new Date(Number(version) * 1000).toISOString().slice(0, 10);
    return {
        title: `Steam client update ${day} (${version}): check Lumen`,
        body: [
            `Valve ships Steam client ${version} (${day}). An update can rename what Lumen styles.`,
            "",
            "- [ ] Let Steam install the update.",
            "- [ ] Create the empty file `Steam/.cef-enable-remote-debugging`, quit Steam (Steam → Exit) and start it again.",
            "- [ ] In the theme folder run `npm run doctor`.",
            "- [ ] Fix what it lists and save the new state with `npm run doctor -- --save`.",
            "- [ ] Restart Steam once more, which closes the debugging port, and close this issue.",
            "",
            "Store and community pages can also change without a client update; this watch does not see that.",
        ].join("\n"),
        close: issues.filter(issue => issue.state === "OPEN").map(issue => issue.number),
    };
}

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();

async function main(args) {
    const response = await fetch(MANIFEST, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Valve answered ${response.status}`);
    const version = parseVersion(await response.text());
    const issues = JSON.parse(gh("issue", "list", "--label", LABEL, "--state", "all", "--limit", "1000", "--json", "number,title,state"));
    const next = plan(version, issues);
    if (!next) return console.log(`Steam client ${version} was reported already.`);
    if (args.includes("--dry-run")) return console.log(`Would open: ${next.title}\n\n${next.body}\n\nWould close: ${next.close.join(", ") || "nothing"}`);
    gh("label", "create", LABEL, "--force", "--color", "1b2838", "--description", "Steam shipped a new client");
    const owner = process.env.GITHUB_REPOSITORY_OWNER;
    // Assigning is what notifies: it reaches the owner whether or not they watch the repository.
    const url = gh("issue", "create", "--title", next.title, "--body", next.body, "--label", LABEL, ...(owner ? ["--assignee", owner] : []));
    for (const number of next.close) gh("issue", "close", String(number), "--comment", `Replaced by ${url}`);
    console.log(url);
}

module.exports = { parseVersion, plan };

if (require.main === module) {
    main(process.argv.slice(2)).catch(e => {
        console.error(e.message);
        process.exitCode = 1;
    });
}
