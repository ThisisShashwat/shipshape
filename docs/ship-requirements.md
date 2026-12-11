# Ship requirements: the rule catalogue

Every requirement a reviewer applies when deciding whether a project is "shipped", written as a rule shipshape can check. Each rule has an id, says which kinds of project it applies to, says whether it is required or recommended, says whether data can decide it (automated) or a person must (assisted), and says exactly how shipshape decides it. The last section is the **coverage table**: every section and every bullet of Hack Club's public YSWS project submission guidelines, mapped to the rule ids that cover it, or to "out of scope" with the reason.

shipshape is an independent tool. It is not an official Hack Club product, and this catalogue is a reading of the public guidelines, written in neutral words. If this page and the guidelines disagree, the guidelines win, and a bug report here is welcome. The pages were read on 2026-12-12; they carry the dates March 2026 and June 2026.

## How to read this page

- **Required** rules come from wording such as "must", "cannot" and "not acceptable". A failed required rule means the project needs changes. **Recommended** rules come from "should", "preferably" and "encouraged", or from Hack Club's per-program guides (marked as such). A failed recommended rule is a warning and never blocks.
- **Automated** rules are decided by data: an API field, a file in the repository, the shape of a URL, an HTTP response. **Assisted** rules need judgement ("does the screenshot represent the project?"). shipshape gathers the evidence, shows it, and asks one yes or no question (see the assisted questions table). Nothing is silently skipped.
- **Browser limits.** The web app runs in a browser, which cannot read most third-party pages (see [architecture.md](architecture.md#what-a-browser-can-and-cannot-learn)). Where a rule behaves differently in the browser, the "How it is decided" column says so with "Browser:". A rule the browser cannot decide is shown as **review** with the reason, never as a pass. The CLI has no such limit.
- **Status** of one rule for one project: `pass`, `fail` (a required rule is not met), `warn` (a recommended rule is not met, or the evidence is borderline), `review` (a person must look: either an assisted question is open, or this environment could not read what the rule needs), `na` (the rule does not apply to this kind of project).
- **Milestone** is shown for rules that the first public version does not implement; they are in the catalogue so that nothing a reviewer checks is missing. Rules without a milestone note are planned for version 1.
- Thresholds quoted here (commit counts, word counts, seconds) are shipshape's own choices, written as constants in the catalogue data, and each can be changed in one place.
- A test keeps this page in step with the catalogue data: every id in the rule tables exists in the data, every data rule appears in a table, and every id in the coverage table exists.

## Sources

| Key | Page | URL |
|---|---|---|
| **I** | YSWS Project Submission Guidelines (the index page) | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/ysws-project-submission-guidelines |
| **F** | Required Submission Fields | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields |
| **S** | What Makes a Project "Shipped"? | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped |
| **E** | Project Exceptions | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/project-exceptions |
| **D** | Duplicate and Updated Submissions | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions |
| **C** | Spot-Checks | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks |
| **H1** | Override Hours Spent | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/override-hours-spent |
| **H2** | Override Hours Spent Justification | https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/override-hours-spent-justification |
| **Q** | Essay on Hack Club's Quality and Integrity process | https://news.hackclub.com/essays/quality-integrity-manager/ |

Recommended rules that come from a program's own public guide rather than from the universal guidelines cite one of these:

| Key | Guide | URL |
|---|---|---|
| **G1** | Stardance: writing a README | https://stardance.hackclub.com/guides/great_readme |
| **G2** | Macondo: what is shipping | https://macondo.hackclub.com/docs/what-is-shipping |
| **G3** | Macondo: submitting a design | https://macondo.hackclub.com/docs/submitting-design |
| **G4** | Stardance: shipping hardware | https://stardance.hackclub.com/resources/shipping-hardware |
| **G5** | Horizons shipping guide | https://guides.horizons.hackclub.com/guides/shipping-guide/ |

Sections of the pages are cited by their heading, for example "F, Code URL, item 3".

## Project types

Every project has one type, found by shipshape from the repository and the Playable URL and always overridable by the person running it (a project can also be given a second type, for example a bot that is also a web app). The rules below say which types they apply to. `software` means every type except `hardware`; `all` means every type.

| Type id | What it is | Signals shipshape looks at | Source |
|---|---|---|---|
| `web-app` | Website or web application | `index.html`, `package.json` with a web framework, `requirements.txt` with Flask or Django, a Playable URL on a web host | S, Software, Websites/Web Apps |
| `game-web` | Game played in the browser | HTML5 or WebGL export, Godot or Unity web build, Playable URL on itch.io or a web host, game keywords in the README | S, Games, Web playable |
| `game-download` | Game that is downloaded and run | Release assets with executables, `project.godot`, Unity or Unreal project files, an itch.io page with downloads | S, Games, Downloadable |
| `game-platform` | Game for a console, handheld or retro system | Sprig links, ROM or cartridge file types, retro-system names in the README | S, Games, Platform-specific |
| `game-roblox` | Roblox game | `roblox.com` links, `.rbxl`, `.rbxlx`, Rojo project files | S, Games, Special Cases, Roblox |
| `mobile-app` | Android or iOS app | `AndroidManifest.xml`, `build.gradle`, `*.xcodeproj`, `pubspec.yaml`, Expo or React Native config, `.apk` and `.ipa` assets, store links | S, Software, Mobile Apps |
| `desktop-app` | Windows, Mac or Linux application | Electron, Tauri, Qt, GTK, .NET, Flutter desktop, installer assets (`.exe`, `.msi`, `.dmg`, `.deb`, `.AppImage`) | S, Software, Desktop Apps |
| `cli` | Command-line tool | `bin` in `package.json`, `[project.scripts]` in `pyproject.toml`, `[[bin]]` or `src/main.rs` in `Cargo.toml`, `main` package in Go, "usage" examples with flags | S, Software, CLIs |
| `library` | Package other projects import | Package manifests without an application entry, `lib.rs`, an `index` export, docs generator config | S, Software, Libraries |
| `browser-extension` | Browser extension | `manifest.json` with `manifest_version`, `browser_action` or `action`, `content_scripts`, store links | S, Software, Browser Extensions |
| `bot` | Discord or Slack bot | `discord.js`, `discord.py`, `@slack/bolt`, `slack_bolt` dependencies, invite links | S, Software, Bots |
| `mod-plugin` | Mod or plugin for another program | `fabric.mod.json`, `mods.toml`, `plugin.yml`, `modrinth.index.json`, VS Code `contributes`, Modrinth and CurseForge links | S, Software, Mods/plugins |
| `docker-image` | Docker image | `Dockerfile` as the main artefact, Docker Hub links | S, Software, Docker Images |
| `low-level` | Operating system, firmware-level or emulated software | Bootloader or kernel files, linker scripts, QEMU commands, `.iso`, `.img` | S, Software, Platform-specific/Low-level |
| `contribution` | Pull request to someone else's project | A Code URL of the form `github.com/<owner>/<repo>/pull/<number>` | S, Software, Contributions |
| `self-hosted` | Software people run on their own server | `docker-compose.yml`, install script, "self-hosted" in the README | S, Software, Self-hosted |
| `hardware` | PCB, wiring, 3D-printed or electronics project | KiCad and other PCB files, STEP and STL files, a BOM, `.ino`, `platformio.ini`, microcontroller names | S, Hardware |

<!-- next -->
