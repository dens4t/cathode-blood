# Cathode for Linux ARM64 and web

A lightweight port of [Cathode](https://github.com/kaiserbh/cathode/tree/2466a4823fd0354e54d400b5c53a8b86712bff1a), GPLv3. Blood handles M3U imports and the native mpv launcher. BusyBox serves the web app and starts Blood on demand through CGI. The JavaScript interface plays media directly from the provider. Node is only used to install the browser libraries during builds.

## Run the prebuilt archive

Use a 64-bit Linux system with glibc 2.34 or newer and a BusyBox build with httpd and CGI support. Debian 12 and Ubuntu 22.04 or newer are suitable. In the extracted folder run

```sh
sudo apt install busybox
./serve
```

Open http://127.0.0.1:8080 on the same machine. For other devices on a trusted LAN, run `LISTEN=0.0.0.0:8080 ./serve` and open the ARM machine's LAN address at port 8080. This server has no login or TLS. Uploaded playlist contents go to the CGI process on this host.

The supplied MPWTV playlist opens automatically. Try UGTV or Magna Channel. Use Change source to choose another URL, local M3U file (up to 32 MiB), or Xtream live, movie or series catalog. Attach optional XMLTV or XMLTV.gz for now/next. Favorites and recent entries are browser-local. Private sessions skip watch history.

Browser playback depends on provider CORS, codecs and transport security. Browsers restrict custom referer and user-agent headers. Protected channels requiring a license are unsupported. The web client uses hls.js or dash.js on demand, with native HLS on browsers without MediaSource. A series opens its episode selector on demand.

## Native playback

Install mpv and curl. The Blood binary doubles as a CLI. Run these from the extracted archive directory. The number is the one-based channel position in the parsed list.

```sh
curl -fL https://cdn.jsdelivr.net/gh/cupcupthai/cungcung@refs/heads/main/mpwtv.m3u8 -o tv.m3u
./dist/cgi-bin/catalog < tv.m3u
./dist/cgi-bin/catalog 31 < tv.m3u
```

Native mode needs absolute HTTP(S) channel URLs. It passes playlist header options to mpv, requests safe hardware decoding and sets a 12 MiB forward cache limit, 1 MiB back cache and two software video threads. The browser and native decoder use additional RAM.

## Rebuild from source

Install Blood 0.0.24, Clang 19, Make, Node 22 and npm. Put blood and clang on PATH. Run `make test`, then `make all` and `./serve`. To cross-compile from x86-64 Ubuntu, install gcc-aarch64-linux-gnu and run `make arm64`. Copy dist-arm64 as dist alongside serve on the target. The Makefile defaults BLOOD_CPU to generic.

This port uses a CLI and browser interface. The original Tauri desktop shell, embedded libmpv surface, SQLite catalog, saved account management, timeline grid and settings/log panels are outside this build. XMLTV is imported manually. Browser providers and media URLs must be reachable from the client.
