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

## 1. Submission fields

The guidelines list the fields a submission must have. shipshape needs four of them, which are the ones about the project itself. The other fields describe the person or the time records and are out of scope (see the coverage table).

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `FIELD-CODE-URL` | A Code URL is given. | all | required | automated | The input is not empty after trimming. | F, table; C, criterion 8 |
| `FIELD-PLAY-URL` | A Playable URL is given. | all | required | automated | The input is not empty after trimming. | F, table; C, criterion 8 |
| `FIELD-SHOT` | A screenshot is given. | all | required | automated | The input is not empty after trimming. The CLI and the web app take the screenshot as a URL. | F, table; C, criterion 8 |
| `FIELD-DESC` | A description is given. | all | required | automated | The input is not empty after trimming. | F, table; C, criterion 8 |

## 2. Code URL

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `CODE-URL-VALID` | The Code URL is a well-formed link to a repository. | all | required | automated | The text parses as a URL with the scheme https (http is upgraded, with a note). The path has an owner and a repository name. A GitHub link with extra path (`/tree/main`, `/blob/...`, `/releases`, `/issues`) is cut back to `owner/repo`, with a note. A profile page (one path segment), a gist, a `github.io` site, a ZIP link and a `raw.githubusercontent.com` link fail, with advice. For type `contribution` a pull request link is valid. Browser: full. | F, Code URL, intro |
| `CODE-HOST` | The repository is on GitHub (preferred) or on another provider such as GitLab or Bitbucket. | all | required | automated | A known repository host (github.com, gitlab.com, bitbucket.org, codeberg.org, sr.ht, a self-hosted instance) passes. A page that is not a version-control repository (a cloud-storage folder, a ZIP link, a hosted-editor project) fails. Version 1 reads repository contents on GitHub only, so for other providers the rules that need contents (README, history, license, files) are shown as `review` with "shipshape reads GitHub only for now". Milestone 2: GitLab, Codeberg and Bitbucket contents. | F, Code URL, intro |
| `CODE-PUBLIC` | The repository is public and reachable without signing in. | all | required | automated | Anonymous `GET /repos/{owner}/{repo}`. 200 with `private: false` passes. 404 fails with "not found or not public": GitHub answers 404 for a private repository, so shipshape cannot tell a private repository from a misspelt name, and the advice names both. 301 is followed and passes with "the repository moved, update the link". `disabled: true` fails. A rate-limit 403 or 429 shows `review` with the reset time and the advice to add a token. If a token is set and the repository is private, the response says so and the rule fails. Browser: full (the API allows cross-origin reads). | F, Code URL, item 1; C, criterion 11 |
| `CODE-NOT-EMPTY` | The repository holds the project's files, not only a README or license. | all | required | automated | `GET /git/trees/{branch}?recursive=1`. After removing README, LICENSE, `.gitignore`, `.gitattributes` and `.github/`, at least one file must remain; for software types at least one recognised source file or build manifest; for `hardware` at least one design file (see the hardware rules). An empty repository (`size` 0, or 409 from the commits endpoint) fails. A truncated tree (more than 100,000 entries or 7 MB) passes this rule with a note. Browser: full. | S, Universal Ship Requirements, bullet 2; F, Code URL, item 3 |
| `CODE-FULL` | The full code is published, not a stub, compiled output or part of the code. | all except `contribution` | required | assisted | Evidence shown: counts of source files by language (languages API), repository size, each git submodule from `.gitmodules` with whether its URL is public (a missing or private submodule fails automatically), README links to code kept elsewhere (a second repository, "backend repo"), the share of bytes in binaries and archives. Question in the assisted table. Browser: full. | S, Universal Ship Requirements, bullet 2 |

## 3. README

All README rules read the Markdown syntax tree (headings, paragraphs, code blocks, images, links), not regular expressions on the raw text. The README is fetched with `GET /repos/{owner}/{repo}/readme`.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `README-PRESENT` | The repository has a README. | all | required | automated | The readme endpoint answers 200 (README.md, README.rst, README.txt, README, or one under `docs/` or `.github/`, which GitHub also finds, with a note). 404 fails. Browser: full. | F, Code URL, item 3; C, criterion 12 |
| `README-WHAT` | The README explains what the project is. | all | required | automated | After the title, badges and images, the first paragraph has at least 8 words and is not template boilerplate (see `README-NOT-TEMPLATE`), or a heading says about, overview, introduction, what is or description. Only a title and badges, or only a list: `warn`. No prose at all: `fail`. | F, Code URL, item 3; F, Reproducibility, software |
| `README-SETUP` | The README explains how to set the project up. | software | required | automated | A heading such as install, installation, setup, getting started, quick start, build, requirements or prerequisites, with a code block or numbered steps under it. A project whose setup is "open the link" (`web-app`, `game-web`, `browser-extension`, `mobile-app`, `bot` hosted by its author) passes when the README links to the Playable URL. Missing: `fail` for types that need local setup (`cli`, `library`, `desktop-app`, `game-download`, `mod-plugin`, `self-hosted`, `low-level`, `docker-image`), `warn` for the others. Whether the steps still work is asked under `REPRO-MINIMAL`. | F, Code URL, item 3; S, Universal Ship Requirements, bullet 4 |
| `README-RUN` | The README explains how to run or use the project. | software | required | automated | A heading such as usage, run, running, how to use, start, play, demo or commands; or a code block with a run command (`npm start`, `python`, `cargo run`, `docker run`, `./`, `java -jar`, a command with flags); or a link to the hosted project. Missing: `fail` for types that need a local run, `warn` for the others. | F, Code URL, item 3; F, Reproducibility, software |
| `README-TECH` | The README says what technology the project is made with. | software | recommended | automated | A heading such as built with, tech stack, technologies, made with or how it works; or at least two names from the languages API or the dependency manifest mentioned in the text. Neither: `warn`. The guidelines say "should" here and nowhere make this a reason for changes, so it never fails. | F, Reproducibility, software |
| `README-NOT-TEMPLATE` | The README is not an unchanged framework template. | all | required | automated | The normalised README text is compared with bundled fingerprints of the default READMEs of Vite, Create React App, Next.js, Vue, Svelte, Astro, Angular CLI, Expo, Flutter, Django and Rails starters and of GitHub's new-repository stub. At least 70 percent overlap, or no prose beyond fingerprint lines: `fail`. A fingerprint line (such as "bootstrapped with") next to real project text: `warn` with "leftover starter text". | F, Code URL, item 3 (what it is); C, criterion 12; G1 |
| `README-SUBSTANCE` | The README is more than a stub. | all | required | automated | Words of prose after removing headings, badges, link-only lines and code blocks. Fewer than 25: `fail` ("a one or two sentence README"). 25 to 59: `warn`. 60 or more: `pass`. | F, Code URL, item 3; G2 |
| `README-IMAGE` | The README shows the project with a screenshot, photo, diagram or recording. | all | recommended | automated | Image nodes and `<img>` tags. A relative path must exist in the tree; an absolute URL must return an image. None: `warn`. Browser: relative paths full, absolute image URLs checked by loading them. | G1; G2 |
| `README-DEMO-LINK` | The README repeats the Playable URL, near the top. | all except `hardware`, `contribution` | recommended | automated | The Playable URL, compared without scheme, `www.` and trailing slash, appears as a link or text in the README. Absent: `warn`. | G1 |

## 4. History

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `HIST-MULTI` | The repository has several commits that reflect how it was built. | all except `contribution` | required | automated | The commit count comes from `GET /commits?per_page=1` and the page number in the `rel="last"` link header (no last link means the first page is the only one). One commit: `fail`. The guidelines call a single commit unacceptable for projects that claim a lot of effort; shipshape does not know the effort (time records are out of scope), so it fails one commit always and says why. 2 to 4: `warn`. 5 or more: `pass`. For `contribution` the pull request's own commits are counted and any number passes. Browser: full (the `Link` header is exposed over CORS). | F, Code URL, item 4 |
| `HIST-SPREAD` | The commits are spread over time. | all except `contribution` | recommended | automated | The first and last pages of `GET /commits?per_page=100` give the dates. All commits on one UTC day: `warn` ("all N commits were made on one day"). Two or more days: `pass`. Commit dates are set by whoever commits and can be changed, so they are shown as evidence and never as proof. | F, Code URL, item 4 ("over time") |
| `HIST-STORY` | The history shows the project being built step by step. | all except `contribution` | recommended | assisted | Evidence shown: commit count, first and last dates, distinct days, the share of the final files that arrived in the oldest commit (one `GET /commits/{sha}` call), commits whose author date and committer date differ by more than a day (a sign of a rewritten history), the last ten commit subjects. Question in the assisted table. | F, Code URL, item 4; H1, Reason for Deflation 1, bullet 1 |
| `HIST-SIGNIFICANT` | Several commits are real changes, not only README or tiny edits. | all except `contribution` | recommended | automated | Milestone 2. For the last 30 commits `GET /commits/{sha}` counts those that touch a file other than README, LICENSE and docs, or change at least 5 lines. Fewer than 3: `warn`. | H2, Additional Justification, bullet 1 (neutral facts only) |

## 5. License

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `LIC-PRESENT` | The repository has a license. | all | recommended | automated | The `license` field of the repository response (an SPDX id), or a LICENSE, COPYING or UNLICENSE file in the tree. None: `warn` with "not required, but encouraged: MIT is the simplest choice". It never changes the verdict. | F, Code URL, item 2 |
| `LIC-OPEN` | A license that is present lets others view and modify the code. | all | required | automated | The SPDX id is in a bundled list of open-source licenses (MIT, Apache-2.0, the BSD family, ISC, MPL-2.0, GPL, LGPL, AGPL, Unlicense, 0BSD, CC0 and others): `pass`. A license that forbids changes ("all rights reserved", the no-derivatives Creative Commons licenses): `fail`. A non-commercial license: `warn` ("not open source by the usual definition"). `NOASSERTION` or custom text: `review` with the first lines of the text. No license at all: `na`, because the guidelines say a license is not required. | F, Code URL, item 2 |
| `LIC-CREDIT` | Work built on someone else's open-source project follows its license and credits it. | all | recommended | assisted | Asked only when the evidence shows an origin: `fork: true` with the `parent` repository, a template origin, or "based on", "forked from" or "inspired by" in the README. Also shown: a credits or acknowledgements heading, a NOTICE file. Question in the assisted table. | G2 |

<!-- next -->
