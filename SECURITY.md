# Security policy

## Report a vulnerability privately

Use [GitHub private vulnerability reporting](https://github.com/dens4t/cathode-blood/security/advisories/new) for issues that could expose provider credentials, access private data or run unintended commands.

Include the affected release or commit, platform, steps to reproduce with synthetic data, and likely impact. Remove real playlists, passwords, session cookies and signed URLs. Keep details private while maintainers investigate and coordinate disclosure.

Please check whether the issue affects the latest release or the current main branch. Include older affected versions if known.

## Running the player

The built-in web server defaults to loopback. LAN mode accepts unauthenticated HTTP requests, including playlist uploads. Use it only on a trusted network. Treat exported catalogs as sensitive because stream URLs can contain account credentials.
