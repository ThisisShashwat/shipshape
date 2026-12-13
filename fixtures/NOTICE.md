# Fixtures

Each folder here holds responses recorded from a code host's REST API about one real public repository (GitHub, or, for the folders named `<host>__<owner>__<name>`, GitLab at gitlab.com and Codeberg at codeberg.org, recorded with `node scripts/record-host.ts <project url>`: a whole check run over a recording transport, with each commit cut to its hash, dates and message and each diff to one `+` or `-` for each changed line), so that the tests run on real data and never touch the network. The text in them (README files, commit messages, file names) was written by the authors of those repositories. Eight of them are published under the MIT license, which allows copying provided its copyright and permission notices stay with the copies; they are reproduced below. The ninth, `ThisisShashwat__shipshape`, is this project's own repository: its files are the project's own, so no third-party notice applies, and the project has chosen no license.

Recorded with `node scripts/record-fixture.ts owner/repo`. Only headers that matter to the checks were kept (`content-type`, `link`, `etag` and `x-ratelimit-*`). A README is cut at 20,000 characters, and `meta.json` says so when that happens. The package manifests of some of them (`package.json`, `pom.xml`, `manifest.json`: the files named `10-raw-*.json`) were added later from raw.githubusercontent.com with `node scripts/record-files.ts owner/repo path...`, because a project's type is detected from them. `ednanf__react-swiftstacks` also holds its entry file and the three files that one re-exports (`src/index.ts`, `src/VStack.tsx`, `src/HStack.tsx`, `src/ZStack.tsx`), recorded the same way, because the documentation rule for a library reads the names it exports. `Durburz__interphase` also holds the repository's KiCad 5 schematic (`interphase.sch`, 49,177 characters, recorded whole with `--max-chars 60000`), because the hardware rules read the values of a KiCad 5 schematic, its `.gitmodules` and, in the files named `11-submodule-*.json`, the public GitHub metadata of the three repositories it names as submodules (their names and that they are public: no code or text of theirs), so that the check on submodules can be tested. `draarivpatel-ui__hackpad` also holds the repository's bill of materials (`pcb/bom.csv`) its KiCad schematic (`pcb/aarivpad.kicad_sch`, 26,195 characters, recorded whole with `--max-chars 40000`) and its CircuitPython firmware (`firmware/code.py`), because the hardware rules read them. `ThisisShashwat__shipshape` was recorded with `node scripts/record-fixture.ts ThisisShashwat/shipshape --own`: the flag skips the license check (this is the only recording it is used for) and keeps of each commit only its hash, its two dates and its message, so that no name or address of a person is stored; `meta.json` lists those files under `reduced`. Its `package.json` was added with `node scripts/record-files.ts`.

| Folder | Repository | License | Recorded | What it covers |
|---|---|---|---|---|
| `Durburz__interphase` | [Durburz/interphase](https://github.com/Durburz/interphase) | MIT | 2026-12-12 | Hardware: a KiCad keyboard PCB with a git submodule, no bill of materials |
| `pod4g__hiper` | [pod4g/hiper](https://github.com/pod4g/hiper) | MIT | 2026-12-12 | A command-line tool published to npm, with a `bin` entry and tests |
| `ramazancetinkaya__snake-game` | [ramazancetinkaya/snake-game](https://github.com/ramazancetinkaya/snake-game) | MIT | 2026-12-12 | A static web game: `index.html`, one script, one stylesheet |
| `FIXITPIXEL__Trendify` | [FIXITPIXEL/Trendify](https://github.com/FIXITPIXEL/Trendify) | MIT | 2026-12-12 | README only: the default Create React App text, never edited |
| `Yogesh-9680__Todo-app` | [Yogesh-9680/Todo-app](https://github.com/Yogesh-9680/Todo-app) | MIT | 2026-12-12 | README only: the default Create React App text with a few lines about the project added on top |
| `SydX-pages__tuido` | [SydX-pages/tuido](https://github.com/SydX-pages/tuido) | MIT | 2026-12-12 | README only: a very short one (a heading, a code block of commands, a link) |
| `ednanf__react-swiftstacks` | [ednanf/react-swiftstacks](https://github.com/ednanf/react-swiftstacks) | MIT | 2026-12-12 | README only: a library README with install commands, feature lists and a long API reference |
| `draarivpatel-ui__hackpad` | [draarivpatel-ui/hackpad](https://github.com/draarivpatel-ui/hackpad) | MIT | 2026-12-12 | Hardware: a macropad with a KiCad 8 project, a CSV bill of materials, CircuitPython firmware, three STL files with an OpenSCAD source, and a bill of materials table in the README |
| `codeberg.org__yanzoro__ttt` | [codeberg.org/yanzoro/ttt](https://codeberg.org/yanzoro/ttt) | MIT | 2026-12-13 | A project on Codeberg: a small command line game in C, 64 commits (a page of 50 and a second one), no license field in the API answer (the license file is read), a Makefile |
| `gitlab.com__BENDER_5000__wp-posts-export` | [gitlab.com/BENDER_5000/wp-posts-export](https://gitlab.com/BENDER_5000/wp-posts-export) | MIT | 2026-12-13 | A project on GitLab: a Python command line tool with a .NET Windows version and an Android folder, 86 files, 14 commits, two releases whose files are named links with no size, the license named by GitLab; only the first commits are opened (GitLab's limit is 500 an hour) |
| `ThisisShashwat__shipshape` | [ThisisShashwat/shipshape](https://github.com/ThisisShashwat/shipshape) | none (the project's own files) | 2026-12-12 | This project itself, as published: a web app and command-line tool in TypeScript, recorded for the check of the project by itself |

## Recorded web pages (`fixtures/pages`)

The folder `fixtures/pages` is different: it holds how eight public web addresses answered, so that the checks on a Playable URL (status, redirects, time to the first byte, a page that asks for a sign-in, a bot-protection page) run on real answers and never touch the network. Recorded with `node scripts/record-pages.ts <url>...` on 2026-12-12; `meta.json` lists each page and how much of its text was cut (a body is kept up to 6,000 characters, the bot-protection page up to 600, before the one-time tokens it carries). Only the headers that say who answered were kept.

- `https://ramazancetinkaya.github.io/snake-game/` (and `http://ramazancetinkaya.github.io/snake-game`, which redirects to it twice): the GitHub Pages site of the `ramazancetinkaya/snake-game` repository above. Its page is that project's `index.html`, so the MIT license and the copyright notice below apply to the recorded text.
- `https://ramazancetinkaya.github.io/snake-game/nothing-here`: the "Page not found" answer GitHub Pages gives for a missing page (a status 404). The text is GitHub's own error page.
- `https://www.npmjs.com/package/hiper`: the answer npmjs.com gave a command-line client on 2026-12-12, a Cloudflare challenge page (status 403, header `cf-mitigated: challenge`, title "Just a moment..."). Only the start of the page is kept.
- `https://thisisshashwat.github.io/shipshape/`: the demo page of this project itself (the page of `ThisisShashwat__shipshape` above), a status 200 answer from GitHub Pages.
- `https://ninja-muffin24.itch.io/funkin/data.json`, recorded on 2026-12-13: the public data itch.io gives for a game, here Friday Night Funkin' (a status 200 JSON answer: its title, price, tags, pictures and authors, which are facts about a published game; its code is Apache-2.0 on GitHub). This is the one address of itch.io a browser may read (`src/catalogue/cors.ts`).
- `https://ninja-muffin24.itch.io/no-such-game-xq/data.json` and `https://shipshape-no-such-creator-xq.itch.io/no-such-game/data.json`, recorded on 2026-12-13: itch.io's answers for a game and for a creator that do not exist (status 404, `{"errors":["invalid game"]}` and `{"errors":["invalid user"]}`). The names were made up for the recording.

## Recorded images (`fixtures/images`)

The folder `fixtures/images` holds the bytes three real images answered with, so that the screenshot checks (the format, the size, whether an image moves, that it loads) run on real files and never touch the network. Recorded with `node scripts/record-images.ts <url>...` on 2026-12-12; `meta.json` lists each file and its size. The first two are files of the `Durburz/interphase` repository above and come under its MIT license and copyright notice:

- `https://raw.githubusercontent.com/Durburz/interphase/master/layout.png`: a PNG of 300 by 278 pixels (18,781 bytes), the keyboard layout.
- `https://raw.githubusercontent.com/Durburz/interphase/master/yt2j71jr8lw01.jpg`: a JPEG of 960 by 421 pixels (80,588 bytes), a photograph of the build.

The third is this project's own file, from the `ThisisShashwat/shipshape` repository above (no third-party notice applies to the picture itself):

- `https://raw.githubusercontent.com/ThisisShashwat/shipshape/main/docs/screenshot.png`: a PNG of 1200 by 900 pixels (65,196 bytes), the screenshot the project's README shows. It is a picture of the app checking the recorded `ramazancetinkaya/snake-game` example above, so a few words of that repository's recorded text appear in it, under its MIT license and copyright notice.

### Pictures a README shows (`12-picture-*` files in a repository folder)

A check loads the first pictures a README shows from a web address, so the folder of a recorded project also holds how those pictures answered on 2026-12-12 (listed under `pictures` in its `meta.json`). Recorded with `node scripts/record-readme-pictures.ts <owner__repo>...`.

- `pod4g__hiper`: the three pictures its README loads from `7xt9n8.com2.z0.glb.clouddn.com`. That host answers "not found" for each today, so they are recorded as that failure (no picture is kept).
- `Yogesh-9680__Todo-app`: the README's picture at `github.com/aman8440/TodoTask-App/assets/...`, a PNG of 1920 by 1020 pixels (65,116 bytes) that GitHub redirects to a signed storage address. The recording keeps the file and the address without the signature, which expires within minutes. The address belongs to the [aman8440/TodoTask-App](https://github.com/aman8440/TodoTask-App) repository (MIT, checked on 2026-12-12; its copyright holder is the one named in the notice listed for `Yogesh-9680/Todo-app` below), so that project's MIT license and copyright notice apply to the picture.

### The files of the newest commits (`13-commit-*` and `14-since-*` files in a repository folder)

The history rules open the newest ten commits of a project to see which files each changed, and the update rule compares the repository now with an earlier day, so the folder of each recorded project also holds the detail of its newest commits (`13-commit-*`; the oldest commit's detail was recorded with the project, in `07-commit-oldest.json`) as they answered on 2026-12-13 (listed under `changes` in its `meta.json`). `pod4g__hiper` also holds the two answers for the earlier day 2019-11-05 (`14-since-2019-11-05-before.json`, the newest commit made on or before that day, and `14-since-2019-11-05-compare.json`, its comparison with `master`: one merge commit and no changed file), and `Durburz__interphase` the same two for 2018-06-01 (recorded on 2026-12-13 after the rest: two commits, a README edit and a picture). Recorded with `node scripts/record-changes.ts owner/repo [--since 2019-11-05]...`. Every response is cut to what the rules read: the hash, the two dates and the message of each commit and each file's name and its added and removed line counts. No name or address of a person and no patch text is kept, and `meta.json` lists the files under `reduced`.

## Recorded registry answers (`fixtures/registries`)

The folder `fixtures/registries` holds how six public registries answered when asked about a name, so that the checks on a package, an add-on, a mod and an image run on real answers and never touch the network. Recorded with `node scripts/record-registries.ts <service>:<name>...` on 2026-12-12. **Only the few fields the rules read were kept** (a name, a version, the repository and homepage links, the commands a package declares, a listing status, whether an add-on is disabled or an image is private; `meta.json` lists them for each answer). No description, readme, file list or the name of anyone who made or maintains an entry is stored. For each service there is one entry that exists and one that does not (a name made up for the purpose, which really answered "not found"):

- npm: `hiper` (the package of the `pod4g/hiper` repository above, MIT), and a missing name.
- PyPI: `six`, and a missing name.
- crates.io: `hexyl` (a command-line tool), `itoa` (a library) and a missing name.
- Firefox Add-ons: `ublock-origin`, and a missing name.
- Modrinth: `sodium`, and a missing name.
- Docker Hub: `library/nginx`, and a missing name.

## Recorded answers about a link (`fixtures/standings`)

The folder `fixtures/standings` holds how TestFlight, Apple's public lookup, Google Play and Discord's public invite endpoint answered on 2026-12-13 when asked about a link, so that the checks on a store listing, a beta link and a server invite run on real answers and never touch the network. Recorded with `node scripts/record-standings.ts <service>:<id>...`. **Only what the reader uses was kept** (`meta.json` says which answers were cut): a page's title and the one sentence that says a beta takes no testers, an app's name and kind, an invite's code, its end date and its server's name. No description, rating, screenshot, count or the name of the person who made an invite is stored. Each service has one entry that exists and at least one that does not (a code or package made up for the purpose, which really answered "not found"):

- TestFlight: a beta that invites you to join (`1Arf1UKR`, linked from the README of a public project), one that takes no new testers (`kZU2j445`), and a made-up code.
- Apple's lookup: an app listed in the United States store (`6746388723`), asked for the US and the German store, and a made-up id (`9999999999`) asked the same two ways.
- Google Play: `moe.kopuz.kopuz` (an open source music player, listed) and a made-up package name.
- Discord: the invite `elixir` of a community server (it never expires), `epjZXhukK` (an invite that ends on a date), `NHgNh7HJ6M` (expired) and a made-up code (unknown).
- The Chrome Web Store: the page of `ddkjiahejlhfcafbddmgiahcphecmpfh` (uBlock Origin Lite, listed) and of a made-up id (`aaaa...`, for which the store answers 200 with its empty page). Roblox: the page of the game `2848381272` and of the place `1` (which Roblox ends in its 404 error page). Each page is cut to its `<title>`, which is all the reader uses; the real page of the Chrome Web Store is about a megabyte.
- The Steam Workshop: the page of the item `131759821` (an old, widely used Garry's Mod add-on) and of a made-up id (`99999999999`, which Steam answers with a 500 and its bare page). Each page is cut to its `<title>`. Steam refuses a client that asks more than about twenty pages a minute, so the recording is paced at two seconds.

## Copyright notices

- Durburz/interphase: Copyright (c) 2017 Ulrich Fink
- pod4g/hiper: Copyright (c) 2018 liyanfeng(pod4g)
- ramazancetinkaya/snake-game: Copyright (c) 2026 Ramazan Çetinkaya
- FIXITPIXEL/Trendify: Copyright (c) 2026 FIXITPIXEL
- Yogesh-9680/Todo-app: Copyright (c) 2024 Aman Gupta
- aman8440/TodoTask-App: Copyright (c) 2024 Aman Gupta
- SydX-pages/tuido: Copyright (c) 2025 SydX-pages
- ednanf/react-swiftstacks: Copyright (c) 2025 Ednan Rogério Frizzera Filho
- draarivpatel-ui/hackpad: Copyright (c) 2026 Aariv Patel
- codeberg.org/yanzoro/ttt: Copyright (C) 2026 yanzoro
- gitlab.com/BENDER_5000/wp-posts-export: Copyright (c) 2026 BENDER35

## Permission notice (MIT)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
