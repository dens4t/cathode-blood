# Contributing to Cathode Blood

## Report a playback issue

[Open an issue](https://github.com/dens4t/cathode-blood/issues/new) with the operating system, CPU architecture, browser or mpv version, and steps to reproduce. Include the expected result and what actually happened. On ARM, mention the board model, resolution and decoder if available.

A short synthetic playlist helps isolate parser problems. Replace account details, private stream URLs and signed query parameters before sharing logs or screenshots. For vulnerabilities, use the [private reporting process](SECURITY.md).

## Develop locally

Follow the [build instructions](README.md#watch-your-first-channel). The Blood parser and mpv launcher live in `main.blood`. The browser interface lives in `web/`. Edit these sources and rebuild generated assets with `make all`.

1. Fork the repository and create a branch from `main`.
2. Keep the change focused. Include a regression test for a parser fix.
3. Run `make test` and `make all` on Linux. For browser changes, run `./serve` and check channel search, playback and Stop.
4. Open a pull request describing the behavior, test results and platforms tested. Include a screenshot if the interface changed.

By contributing, you agree to distribute your contribution under the [project license](LICENSE). See the [code of conduct](CODE_OF_CONDUCT.md).
