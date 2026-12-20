# Security

Lumen runs inside Steam. Its scripts read and change the layout of client, store
and community pages. They request game metadata from the Steam Store and load
artwork and trailer streams from Steam content servers. These requests can
include the game ID. The friends dock also reads Steam's own client modules
to locate the friends list. Lumen saves theme preferences through Millennium.

Please report a vulnerability privately through
[GitHub's private vulnerability reporting](../../security/advisories/new) rather than an issue.

Every pull request runs CodeQL, dependency review, linting and tests; secret scanning with
push protection is on for the repository.
