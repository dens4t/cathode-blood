![Cathode Blood — IPTV for Linux ARM64 and x86-64 with a web player](docs/cathode.png)

<p align="center">
  <strong>Run IPTV on a small Linux box. Watch from any browser on your home network.</strong>
</p>

<p align="center">
  <a href="#watch-your-first-channel">Quick start</a> ·
  <a href="#bring-your-own-playlist">Playlists &amp; guides</a> ·
  <a href="#play-with-mpv">Native playback</a> ·
  <a href="#performance">Benchmarks</a> ·
  <a href="#build-for-arm64">ARM64 build</a>
</p>

Cathode Blood puts your channels, movies and series in a searchable web player. Run it on a Linux machine, open the player on your phone or laptop, and tune in. For a TV connected directly to the Linux box, launch a channel in **mpv**.

**1.63 MiB of idle server RAM** in our Linux x86-64 test. BusyBox serves the interface and starts [Blood](https://github.com/anomalyco/blood) only when you import a playlist. Your browser streams video directly from the provider, so the server can stay small.

## Watch your first channel

Build on Linux ARM64 or x86-64 with [Blood 0.0.24](https://github.com/anomalyco/blood#get-started), Clang 19, Make, Node.js 22 and npm. Make sure `blood` and `clang` are on your PATH. Node.js installs the browser libraries at build time.

```sh
git clone https://github.com/dens4t/cathode-blood.git
cd cathode-blood
sudo apt install busybox
make serve
```

Open **[the player](http://127.0.0.1:8080)** on the same machine. The [sample playlist](https://cdn.jsdelivr.net/gh/cupcupthai/cungcung@refs/heads/main/mpwtv.m3u8) loads automatically. Search for **UGTV** or **Magna Channel**, select it, then click **Favorite** to keep it handy. Live channel availability varies.

<details>
<summary><strong>Watch on your phone or another device</strong></summary>

Stop the local server with Ctrl+C. From the project directory, run

```sh
LISTEN=0.0.0.0:8080 ./serve
hostname -I
```

On the same Wi-Fi network, open the Linux machine’s LAN address at port 8080, for example `http://192.168.1.25:8080`. Use a trusted network. The built-in server accepts playlist uploads and serves plain HTTP without authentication.

</details>

<details>
<summary><strong>Already have a prebuilt archive?</strong></summary>

Extract the archive for your CPU on Linux with glibc 2.34 or newer, such as Debian 12 or Ubuntu 22.04. Install BusyBox with HTTP and CGI support. From the extracted directory, run `./serve` and open [the player](http://127.0.0.1:8080).

</details>

## Bring your own playlist

Choose **Change source** to switch providers or add a guide.

| Source | What you can do |
| --- | --- |
| **M3U / M3U8** | Paste a URL or open a local playlist up to 32 MiB. Search by channel name or filter by group. |
| **Xtream Codes** | Choose live TV, movies or series. Enter your server and account details. Select a series to load its episodes. |
| **XMLTV / XMLTV.gz** | Attach a guide to see what’s on now and what’s next for matching channel IDs. |

**Favorites** and **Recent** stay in the current browser. Turn on **Private session** to skip watch history.

The web player loads hls.js or dash.js on demand and uses native HLS on browsers without MediaSource. Each device needs direct access to the provider. Browser codec support, CORS, mixed content and provider header requirements can affect playback. Streams requiring a DRM license are unsupported.

## Play with mpv

The same Blood executable works as a command-line player. List the channels with their numbers, then pass a number to launch mpv.

```sh
sudo apt install mpv curl jq
curl -fL https://cdn.jsdelivr.net/gh/cupcupthai/cungcung@refs/heads/main/mpwtv.m3u8 -o tv.m3u
./dist/cgi-bin/catalog < tv.m3u | jq -r '.channels | to_entries[] | "\(.key + 1)  \(.value.name)"'
./dist/cgi-bin/catalog 31 < tv.m3u
```

Channel numbers start at 1 and follow playlist order. Replace `31` with your choice. Native mode uses absolute HTTP(S) URLs and passes supported playlist headers to mpv. It requests safe hardware decoding, limits forward and back caches to 12 MiB and 1 MiB respectively, and uses two threads for software video decoding.

## Performance

We tested a 54-channel playlist on Linux x86-64. Each memory figure covers a different process or playback mode.

| Measurement | Result |
| --- | ---: |
| Idle BusyBox server, resident memory | **1.63 MiB** |
| Blood playlist parser, peak resident memory | **2 MiB** |
| Local web import, median of 50 requests excluding download | **1.34 ms** |
| Headless mpv playback of UGTV, peak resident memory | **110 MiB** |

Chrome reported zero dropped frames in short playback samples of UGTV and Magna Channel. Browser memory is additional. The ARM64 build produced the same catalog under QEMU and launched host mpv. Playback speed and memory on physical ARM hardware remain unmeasured.

## Build for ARM64

On an ARM64 Linux machine, use the [quick start](#watch-your-first-channel). To cross-compile on x86-64 Ubuntu, install the build tools above and run

```sh
sudo apt install gcc-aarch64-linux-gnu
make arm64
tar -czf cathode-arm64.tar.gz serve dist-arm64
```

Copy the archive to the ARM64 machine with BusyBox installed, then run

```sh
tar -xzf cathode-arm64.tar.gz
./serve dist-arm64
```

The build defaults to `BLOOD_CPU=generic`. Run `make test` to execute Blood tests, type checks and lint.

## Project and license

Cathode Blood is a [GPLv3](LICENSE) port of [Cathode by kaiserbh](https://github.com/kaiserbh/cathode/tree/2466a4823fd0354e54d400b5c53a8b86712bff1a). It pairs a Blood playlist parser and mpv launcher with a JavaScript web interface. The upstream desktop app also offers a Tauri shell, embedded libmpv, SQLite caching, saved accounts, a full guide timeline and settings and log panels.

Tried it on an ARM board? [Share your results](https://github.com/dens4t/cathode-blood/issues/new) with the board model, operating system, video resolution and decoder so other users can see how it performs.
