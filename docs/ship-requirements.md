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

shipshape scores each type from the signals in the last column (each signal adds points, a few take points away) and detects the types that score enough. The report lists every signal that fired and how sure the detection is; when nothing scores enough, the person is asked.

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
| `CODE-HOST` | The repository is on GitHub (preferred) or on another provider such as GitLab or Bitbucket. | all | required | automated | A known repository host (github.com, gitlab.com, bitbucket.org, codeberg.org, sr.ht) passes. A host that is not on the list is taken to be a self-hosted instance and gets `warn` ("could not be confirmed"). A page that is not a version-control repository (a cloud-storage folder, a ZIP link, a hosted-editor project) fails. Version 1 reads repository contents on GitHub only, so for other providers the rules that need contents (README, history, license, files) are shown as `review` with "shipshape reads GitHub only for now". Milestone 2: GitLab, Codeberg and Bitbucket contents. | F, Code URL, intro |
| `CODE-PUBLIC` | The repository is public and reachable without signing in. | all | required | automated | Anonymous `GET /repos/{owner}/{repo}`. 200 with `private: false` passes. 404 fails with "not found or not public": GitHub answers 404 for a private repository, so shipshape cannot tell a private repository from a misspelt name, and the advice names both. 301 is followed and passes with "the repository moved, update the link". `disabled: true` fails. A rate-limit 403 or 429 shows `review` with the reset time and the advice to add a token. If a token is set and the repository is private, the response says so and the rule fails. Browser: full (the API allows cross-origin reads). | F, Code URL, item 1; C, criterion 11 |
| `CODE-NOT-EMPTY` | The repository holds the project's files, not only a README or license. | all | required | automated | `GET /git/trees/{branch}?recursive=1`. After removing README, LICENSE, `.gitignore`, `.gitattributes` and `.github/`, at least one file must remain, and at least one of the remaining files must be a recognised source file, build manifest or design file (a PCB, model or firmware file, see the hardware rules). If files remain but none is recognised: `warn`, with the file names. An empty repository (409 from the tree endpoint) fails; the `size` field is not used, because a very small repository reports 0. A truncated tree (more than 100,000 entries or 7 MB) passes this rule with a note. Browser: full. | S, Universal Ship Requirements, bullet 2; F, Code URL, item 3 |
| `CODE-FULL` | The full code is published, not a stub, compiled output or part of the code. | all except `contribution` | required | assisted | Evidence shown: counts of source files by language (and the share of bytes by language, from the languages API), each git submodule from `.gitmodules` (read from the raw host; the first five on GitHub are looked up, one request each) with whether it is public (a submodule that is private, missing, or has no address in `.gitmodules` fails automatically), and README links to other repositories (a second repository, "backend repo"). Question in the assisted table. Browser: full. | S, Universal Ship Requirements, bullet 2 |

## 3. README

All README rules read the Markdown syntax tree (headings, paragraphs, code blocks, images, links), not regular expressions on the raw text. The README is fetched with `GET /repos/{owner}/{repo}/readme`.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `README-PRESENT` | The repository has a README. | all | required | automated | The readme endpoint answers 200 (README.md, README.rst, README.txt, README, or one under `docs/` or `.github/`, which GitHub also finds, with a note). 404 on a repository that was read fails. Every other rule that reads the README is `na` when there is none ("see README-PRESENT"), so one missing file is one change in the review comment. A repository that could not be read at all is `review`, not a missing README. Browser: full. | F, Code URL, item 3; C, criterion 12 |
| `README-WHAT` | The README explains what the project is. | all | required | automated | After the title, badges and images (and any row of links, such as a language switcher), the first paragraph has at least 6 words and is not template boilerplate (see `README-NOT-TEMPLATE`), or a heading says about, overview, introduction, what is or description with at least 6 words under it. A README that is the unchanged text of a starter: `fail`. No prose at all (only a title, badges, images and links): `fail`. Some prose, but a first paragraph shorter than 6 words, or only a list: `warn`. (Six, not eight as first written: real READMEs open with a tagline of six or seven words that does say what the project is.) | F, Code URL, item 3; F, Reproducibility, software |
| `README-SETUP` | The README explains how to set the project up. | software | required | automated | A heading such as install, installation, setup, getting started, quick start, build, requirements or prerequisites, with a code block or at least two numbered steps under it. A code block with set-up commands (`npm install`, `pip install`, `uv sync`, `cargo build`, `git clone`, `make` and the like) counts wherever it sits in the README. A project whose setup is "open the link" (`web-app`, `game-web`, `browser-extension`, `mobile-app`, `bot` hosted by its author) passes when the README links to the Playable URL, unless it is also one of the types that need local setup. A README that is a starter's unchanged text (see `README-NOT-TEMPLATE`) has no steps of its own: its headings and commands are not counted. Missing, or a setup heading with only prose under it: `fail` for types that need local setup (`cli`, `library`, `desktop-app`, `game-download`, `mod-plugin`, `self-hosted`, `low-level`, `docker-image`), `warn` for the others and for a project of no known type. Whether the steps still work is asked under `REPRO-MINIMAL`. | F, Code URL, item 3; S, Universal Ship Requirements, bullet 4 |
| `README-RUN` | The README explains how to run or use the project. | software | required | automated | A heading such as usage, run, running, how to use, start, play, demo or commands with some text or code under it (a heading about tests does not count); or a code block with a run command (`npm start`, `python`, `cargo run`, `docker run`, `./`, `java -jar`, a command with flags); or, for the types that open by link (the list under `README-SETUP`), a link to the hosted project. A README that is a starter's unchanged text has no usage steps of its own, as under `README-SETUP`. Missing: `fail` for types that need a local run, `warn` for the others. | F, Code URL, item 3; F, Reproducibility, software |
| `README-TECH` | The README says what technology the project is made with. | software | recommended | automated | A heading such as built with, tech stack, technologies, made with or how it works; or at least two names mentioned in the text from the languages API and from the dependencies in `package.json` and `requirements.txt` (other manifests are not read for names; the language names that are ordinary words or single letters, such as C, R, Go and Shell, are not counted; a language and a package of the same name are one name). A README that is a starter's unchanged text names nothing of this project. Neither: `warn`. The guidelines say "should" here and nowhere make this a reason for changes, so it never fails. | F, Reproducibility, software |
| `README-NOT-TEMPLATE` | The README is not an unchanged framework template. | all | required | automated | The README is compared line by line with bundled copies of the default READMEs of the Create React App, Vite, Next.js, Vue, Svelte, Astro, Angular CLI, Expo, Flutter and Rails starters, in recent and older versions (Django's `startproject` and GitHub's new-repository stub write no text to match, so they have none: a README that is only a title is caught by `README-SUBSTANCE`). A starter is matched only when the README shares a sentence of five words or more with it. At least 70 percent overlap, or no prose beyond the starter's lines: `fail`. A fingerprint line (such as "bootstrapped with") next to real project text: `warn` with "leftover starter text". | F, Code URL, item 3 (what it is); C, criterion 12; G1 |
| `README-SUBSTANCE` | The README is more than a stub. | all | required | automated | Words of prose (paragraphs, list items and table rows) after removing headings, badges, link-only lines and code blocks. Fewer than 25: `fail` ("a one or two sentence README"). 25 to 59: `warn`. 60 or more: `pass`. The words of a starter's text count like any others: `README-NOT-TEMPLATE` is the rule that catches them. | F, Code URL, item 3; G2 |
| `README-IMAGE` | The README shows the project with a screenshot, photo, diagram or recording. | all | recommended | automated | Image nodes and `<img>` tags, not counting badges (build, coverage and version icons). A relative path must exist in the tree (paths are case-sensitive, as on GitHub). A picture at an absolute URL counts, and the evidence says shipshape did not load it: loading README pictures is not done yet. At least one working picture: `pass`, with a note naming the ones whose files are missing. None, only badges, or only pictures whose files are missing: `warn`. | G1; G2 |
| `README-DEMO-LINK` | The README repeats the Playable URL, near the top. | all except `hardware`, `contribution` | recommended | automated | The Playable URL, compared without scheme, `www.` and trailing slash, appears as a link or text in the README. A longer path or host is another page (`a.com/app-two` is not `a.com/app`, `docs.a.com` is not `a.com`). Absent: `warn`. No Playable URL that is a web address: `na`. | G1 |

## 4. History

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `HIST-MULTI` | The repository has several commits that reflect how it was built. | all except `contribution` | required | automated | Commits are read 100 per page, newest first. The page number in the `rel="last"` link header and the commits on that last page give the exact count (the last page number minus 1, times 100, plus the commits on the last page); the last page also holds the oldest commit. No last link means the first page is all there is. One commit: `fail`. The guidelines call a single commit unacceptable for projects that claim a lot of effort; shipshape does not know the effort (time records are out of scope), so it fails one commit always and says why. 2 to 4: `warn`. 5 or more: `pass`. For `contribution` the pull request's own commits are counted and any number passes. Browser: full (the `Link` header is exposed over CORS). | F, Code URL, item 4 |
| `HIST-SPREAD` | The commits are spread over time. | all except `contribution` | recommended | automated | The first and last pages of `GET /commits?per_page=100` (already fetched for `HIST-MULTI`) give the dates. All commits on one UTC day: `warn` ("all N commits were made on one day"). Two or more days: `pass`. Commit dates are set by whoever commits and can be changed, so they are shown as evidence and never as proof. | F, Code URL, item 4 ("over time") |
| `HIST-STORY` | The history shows the project being built step by step. | all except `contribution` | recommended | assisted | Evidence shown: commit count, first and last dates, distinct days, the share of the final files that arrived in the oldest commit (one `GET /commits/{sha}` call), commits whose author date and committer date differ by more than a day (a sign of a rewritten history), the last ten commit subjects. Question in the assisted table. | F, Code URL, item 4; H1, Reason for Deflation 1, bullet 1 |
| `HIST-SIGNIFICANT` | Several commits are real changes, not only README or tiny edits. | all except `contribution` | recommended | automated | Milestone 2. For the last 30 commits `GET /commits/{sha}` counts those that touch a file other than README, LICENSE and docs, or change at least 5 lines. Fewer than 3: `warn`. | H2, Additional Justification, bullet 1 (neutral facts only) |

## 5. License

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `LIC-PRESENT` | The repository has a license. | all | recommended | automated | The `license` field of the repository response (an SPDX id), or a LICENSE, COPYING or UNLICENSE file in the tree. None: `warn` with "not required, but encouraged: MIT is the simplest choice". It never changes the verdict. | F, Code URL, item 2 |
| `LIC-OPEN` | A license that is present lets others view and modify the code. | all | required | automated | The SPDX id is in a bundled list of open-source licenses (MIT, Apache-2.0, the BSD family, ISC, MPL-2.0, GPL, LGPL, AGPL, Unlicense, 0BSD, CC0 and others): `pass`. A license that forbids changes ("all rights reserved", the no-derivatives Creative Commons licenses): `fail`. A non-commercial license: `warn` ("not open source by the usual definition"). A license GitHub could not name (custom text, or `NOASSERTION`) or an id shipshape does not know: `warn` with a link to read it, because shipshape does not read the license text. No license at all: `na`, because the guidelines say a license is not required. | F, Code URL, item 2 |
| `LIC-CREDIT` | Work built on someone else's open-source project follows its license and credits it. | all | recommended | assisted | Asked only when the evidence shows an origin: `fork: true` with the `parent` repository, a template origin, or "based on", "forked from" or "inspired by" in the README. Also shown: a credits or acknowledgements heading, a NOTICE file. Question in the assisted table. | G2 |

## 6. Playable URL (all types)

The Playable URL is the link a reviewer opens to experience the project. These rules apply to every type; section 7 adds the rules of each type and section 8 the host rules.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `PLAY-URL-VALID` | The Playable URL is a well-formed web link. | all | required | automated | It parses as a URL with the scheme http or https (http gives a `warn`: use https), and is not a `javascript:`, `data:`, `file:` or `mailto:` link. An address with no `https://` in front fails and the report offers the https form. A host with no dot is not judged here: a bare name is a local address, which `PLAY-NOT-LOCAL` reports, so one fault is one change. No link at all is `FIELD-PLAY-URL`'s to report. In the browser an http link cannot be fetched from the https web app at all, so the rules that fetch it show `review` with that reason. *Built in run 007 (`src/checks/playable-link.ts`).* | F, Playable URL, intro; C, criterion 10 |
| `PLAY-NOT-LOCAL` | The link works from the public internet: it is not localhost, a private address or a local name. | all | required | automated | The host is `localhost`, `*.localhost`, `*.local`, `*.internal`, `*.lan`, `*.home.arpa`, `*.localdomain`, a bare name, or an address in 0.0.0.0/8, 127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16, 100.64.0.0/10, `::`, `::1`, fc00::/7, fe80::/10 or an IPv4 address written inside IPv6: `fail`. Pure text check, so the browser decides it fully. The CLI also never asks such an address, and its transport refuses a redirect into one, so a submitted link cannot send a reviewer's computer into their own network. *Built in run 007.* | F, Playable URL, intro ("publicly accessible"); C, criterion 10 |
| `PLAY-PUBLIC` | Anyone can open the link without signing in or asking for access. | all | required | automated and assisted | CLI: status 401, or a redirect (any hop after the first, or the final address) to a sign-in host (Google accounts, Microsoft login, GitHub login, an auth provider) or to a path with a `login` or `signin` segment: `fail`. A path like `/signing-day` is not a sign-in page, and a link that is itself a login page (no redirect) is not read as a wall. Everything else asks the question, with a sharing hint for Drive, Docs, Dropbox, OneDrive and Notion links ("set sharing to anyone with the link"). A status of 403 is not a `fail` by itself: many sites turn programs away with a 403 and let people in, so it asks the question and says so; a bot-protection page says that instead. Browser: it cannot see where a request ends up, so the rule is always `review` with the question. *Built in run 007 (`src/checks/playable-probe.ts`); the evidence is the two labels of the question, so the hint line carries what was found.* | F, Playable URL, intro; C, criterion 10 |
| `PLAY-REACHABLE` | The link loads and answers with a page, not an error. | all | required | automated | CLI: GET with up to 5 redirects and a 30 second timeout. 2xx: `pass`. 404 or 410: `fail`. 5xx: `fail` ("the server answered 503"). Another 4xx or a 3xx that says nowhere to go: `fail`. 401, 403 and 429: `review` ("the site refused the request": a sign-in wall, or a site that turns programs away while letting people in; `PLAY-PUBLIC` says which it is when it can). A redirect loop, DNS failure, refused connection, TLS error or no answer in 30 seconds: `fail` with the cause. A bot-protection challenge (the `cf-mitigated`, `x-amzn-waf-action` or `x-vercel-mitigated` header, or a challenge page's title in the page read; the signs are data in `catalogue/protection.ts`): `review` with the reason `bot-protection`, because shipshape cannot tell whether people can open it. *Built in run 007.* A real example is in the tests: npmjs.com answers a command-line client with a Cloudflare challenge, so a package page as the Playable URL shows `review` here, and the registry rules (`PKG-EXISTS`) are what check that the package exists. Evidence recorded: final URL, status, content type, time to the first byte. Browser: a plain `fetch` works only when the site sends CORS headers (GitHub Pages does). Otherwise a `no-cors` fetch only proves that the site answered (an opaque response, status 0; a 404 page also resolves), so the result is `review` "the site answered, open it to see what it says". If even that fails the result is `review` "this browser could not connect" (offline, DNS, mixed content or a blocked request look the same). | F, Playable URL; C, criterion 10 |
| `PLAY-NOT-REPO` | The Playable URL is not just the repository. | software | required | automated | The Playable URL equals the Code URL, or is the repository root, a `/tree/` or a `/blob/` page of the same repository: `fail` ("a link to the source is not a way to experience the project"). Not applied to `hardware` and `contribution`. Releases pages go through `PLAY-NOT-SOURCE-RELEASE`. Browser: full. *Built in run 007:* the Playable URL is read with the Code URL's own parser, so `github.com/O/R/`, `.../R.git` and a `/tree/` page are the same repository, whatever the case or the `www.`; a repository page of another repository is `PLAY-FORM`'s. A project that is only a contribution is `na`. | F, Playable URL, Not acceptable, bullet 2; G5 |
| `PLAY-NOT-SOURCE-RELEASE` | A GitHub release offered as the Playable URL carries a built file, not only source. | all | required | automated | For a `/releases`, `/releases/latest` or `/releases/tag/<tag>` link: `GET /releases` or `/releases/tags/{tag}`. A release with no uploaded `assets` (the automatic source archives are separate fields, `zipball_url` and `tarball_url`) or no releases at all: `fail`. A release whose only assets are named like source (`src`, `source`): `warn`. Browser: full (API). *Built in run 007 (`src/checks/playable-release.ts`):* `/releases/latest` is the newest release that is neither a draft nor a pre-release (as on GitHub, so a repository with only pre-releases has nothing there); `/releases` is the newest published release; a tag link is that tag; a link to a file is met when the file is uploaded. A release whose files are only checksums or notes (nothing that looks like something to run) is also a `warn`. The releases of another repository are not read: a `warn` that says so. GitLab releases are `review` (not read yet). | F, Playable URL, Not acceptable, bullet 1; S, Software, Desktop Apps |
| `PLAY-FORM` | The Playable URL is one of the accepted forms for the project's type. | all | required | automated | The URL is classified as `hosted` (a web host, GitHub Pages, itch.io, Hack Club Nest, an interactive prototype), `release` (a GitHub release with built assets), `package` (an npm, PyPI or crates.io page), `store` (an extension, app, mod, container or package store), `test-release` (TestFlight, a Play test track), `invite` (a Discord or Slack install link), `video`, `repo`, `notebook` or `unknown`. Each type lists its accepted forms in section 7; a form outside the list fails and the advice names the list. For `hardware` the accepted forms are `repo`, `hosted` and `video`. This rule covers the three accepted examples in the guidelines (a browser game or web app, a downloadable executable, a hosted demo or interactive prototype). Browser: full for the shape of the URL; a store page's contents are not read (see the type tables). *Built in run 007:* the forms are the table above as data (`src/catalogue/play-forms.ts`); with two types the forms of both are accepted and both lists are shown; a `hosted` link is accepted for `game-download` only on itch.io; with no type chosen the rule is `na` until the person chooses one. The same fault can fail this rule and a specific one (a video: `PLAY-NOT-VIDEO`; a notebook: `HOST-NOTEBOOK`; the repository: `PLAY-NOT-REPO`); the specific rule names the cause. | F, Playable URL, Acceptable examples, bullets 1 to 3; S, each type |
| `PLAY-NOT-VIDEO` | A video is not the Playable URL for software, games included. | software | required | automated | A `video` form (YouTube, Vimeo, Loom, a direct `.mp4` or `.webm` file) fails. The guidelines list the exceptions and shipshape allows exactly those: `game-platform` and `low-level` with no emulator, `mobile-app` as the last resort, `game-roblox` (the page must also link the game) and `hardware`. *Built in run 007:* not a video is `pass`; a video where every chosen type allows one is `pass` with the reason; a video for any other type fails; a video with no type chosen is a `warn` until the person chooses. | S, Games, warning box; S, Software, warning box |
| `PLAY-ONE-PLATFORM` | The project works on at least one platform, not necessarily all. | software | required | automated | Counts the platforms that have a hosted version or a built file: web, Windows, macOS, Linux, Android, iOS. One is enough. A missing platform is never a failure. Zero platforms is reported by the type's own rule and here too (`fail`: "no way to run the project was found"). *Built in run 007:* a hosted site is `web`; a package page or an image host is `any`; a store or test link is the platform of its store (Play: Android, App Store and TestFlight: iOS, Microsoft Store: Windows, Flathub and Snap: Linux); a release counts the platforms of its built files, and an archive that names no platform is "a built file (platform not named)", which counts as one. | F, Playable URL, last paragraph |
| `PLAY-NOT-ALGO` | The project is not LeetCode, competitive programming or algorithm challenge solutions. | all | required | automated and assisted | A Playable or Code URL on leetcode.com, codeforces.com, atcoder.jp, hackerrank.com, codechef.com, projecteuler.net, kattis.com or codewars.com: `fail`. A repository name or README title with "leetcode", "codeforces", "solutions", "dsa", "problem set" or "advent of code", or files named like problem numbers: `review` with the question. *Built in run 007 (`src/checks/playable-questions.ts`):* the word list is data (`src/catalogue/algo-words.ts`, with a few more sites: HackerRank, CodeChef, AtCoder, Kattis, Codewars, "competitive programming"); a word counts as a whole word, so "solutionsmith" does not; five or more source files (`.py`, `.js`, `.java`, `.cpp` and the like) named like `0001-two-sum`, `problem12`, `q7` or `day3` count as problem files. Nothing found: `pass`, with the three things looked at. | F, Playable URL, Not acceptable, bullet 4 |
| `PLAY-NO-BUILD` | The project can be experienced without compiling or building it from source. | software | required | automated and assisted | Automatic `fail` when the Playable URL is the repository or a source-only release. Otherwise the evidence shown is: the README's only way to run it is a build command (`cargo build`, `make`, `cmake`, `go build`, `mvn package`, `npm run build`) and no release, package or hosted version exists; then the question. *Built in run 007:* the repository's own releases page is not "the repository" (it is a way to download); a release with no built file fails; everything else asks, with the README's run and build commands and what the link and the releases offer. | F, Playable URL, Not acceptable, bullet 2 |
| `PLAY-NO-TECH` | Anyone can experience the project without significant technical knowledge. | all | required | assisted | Evidence shown: the form of the Playable URL (hosted, package and store are easy, a release needs a download), the number of commands in the README quick start, whether it needs an account, a key or a database (README mentions of API key, `.env`, Postgres, Redis, Docker). Question. *Built in run 007:* always asked, with the three pieces of evidence the question names; the word lists for accounts, keys and services are data (`src/catalogue/effort-words.ts`) and are shown as found, not judged. | F, Playable URL, intro; S, Universal Ship Requirements, bullet 3 |
| `PLAY-SETUP-TIME` | The project needs less than 2 minutes of setup. | all | required | assisted | Evidence shown: commands in the README quick start, required accounts, keys and services, the sizes of the release files. Question. *Built in run 007:* always asked; the sizes are those of the built files of the release the link shows (or the newest release); it is asked even when the Playable URL is missing, because the time is about the project. | S, Universal Ship Requirements, bullet 4 |
| `PLAY-WORKS` | The project works, as a minimum viable product even if unfinished. | all | required | assisted | Evidence shown: the reachability result, a link to open the project, the feature list from the README. Question. *Built in run 007:* the feature list is the list items under a "Features", "Highlights" or "What it does" heading (read from the Markdown tree, at most eight); a README with none shows how it opens instead; when the probe met a bot-protection page the reachability line says so. | S, Universal Ship Requirements, bullet 1; C, criterion 6 |

## 7. Playable URL by project type

The guidelines define what "shipped" means type by type. First the accepted forms of the Playable URL (the rule `PLAY-FORM` uses this table), then the rules of each type.

| Type | Accepted forms of the Playable URL |
|---|---|
| `web-app` | `hosted`: a public, non-ephemeral URL on an allowed host |
| `game-web` | `hosted` on an allowed web host, or an itch.io page that plays in the browser |
| `game-download` | `release` with a build for at least one operating system, or an itch.io page with a download |
| `game-platform` | `hosted` emulator link with the game loaded; or `release` with the build plus emulator link and run steps; or `video` of it working on the hardware when no emulator exists |
| `game-roblox` | `store`: the published Roblox game; or a page (README, game page or video page) that links both the 16+ game and a demo video |
| `mobile-app` | in order of preference: `store`; `test-release`; `release` with a signed APK or IPA and sideloading steps; `video` showing all features |
| `desktop-app` | `release` with an installer or executable, or `store` (Microsoft Store, Mac App Store, Homebrew, apt) |
| `cli` | `package` (PyPI, crates.io, npm and similar) or `release` with an executable |
| `library` | `package` |
| `browser-extension` | `store` (Firefox Add-ons, Chrome Web Store); `release` (ZIP or CRX) only while a store review is pending, with proof in the repository |
| `bot` | `invite` (and a link to a test server or channel); self-host instructions only when external cost is the sole blocker |
| `mod-plugin` | `store` (the platform's mod host); a built `release` with load steps only when the platform charges a publishing fee |
| `docker-image` | `store`: an image host, usually Docker Hub |
| `low-level` | `release` of a built version that runs in an emulator; or `video` when no emulator exists |
| `contribution` | Code URL: the pull request. Playable URL: the live project, or the specific part of it |
| `self-hosted` | a one-command install, or a `hosted` public demo instance |
| `hardware` | `repo`, `hosted` or `video` (the guidelines set no Playable URL form for hardware beyond the repository contents and the video host rules) |

### Websites and web apps, games

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `WEB-NO-LOGIN` | The app is not gated behind credentials, or demo login details are given. | `web-app`, `game-web`, `self-hosted` (demo) | required | automated and assisted | CLI: after redirects the page has a password field, a sign-in form, or status 401. Then the README and the description are searched for demo credentials ("demo account", "test account", a username with a password, "guest", a "try without signing in" path). Found: `pass` with "confirm that the demo login works". Not found, or only sign-in with a third-party account: `fail`. Browser: the page cannot be read, so the result is `review` with the question. Whether the app is public and non-ephemeral is covered by `PLAY-NOT-LOCAL`, `PLAY-PUBLIC`, `PLAY-REACHABLE` and `HOST-WEB-EPHEMERAL`; the host by `HOST-WEB-DISALLOWED` and `HOST-WEB-SLOW`. | S, Software, Websites/Web Apps, items 1 to 3 |
| `GAME-DL-BUILD` | A downloadable game has a build for at least one major operating system, not only source. | `game-download` | required | automated | `GET /releases`: at least one asset for Windows (`.exe`, `.msi`, a `.zip` with win in the name), macOS (`.dmg`, `.pkg`, a `.zip` with mac, osx or darwin) or Linux (`.AppImage`, `.deb`, `.rpm`, `.x86_64`, a `.tar.gz` with linux). Or an itch.io page with a download (CLI reads the page; the browser shows `review`). Only source archives: `fail`. Browser: releases full. | S, Games, Downloadable, item 1 |
| `INSTALL-STEPS` | Special install steps are explained in the README (or the itch.io description). | `game-download`, `game-platform`, `low-level` (required when steps are needed); `desktop-app` (recommended) | required | automated and assisted | Triggers found in the release assets or README: an unsigned installer or app (`.dmg`, `.pkg`, `.exe`), a sideloaded file (`.apk`, `.ipa`), a ROM or firmware image, "jailbreak" or third-party software. With a trigger, the README must contain a matching step: Gatekeeper, SmartScreen, "unidentified developer", right-click then Open, `xattr`, `chmod +x`, "unknown sources", sideload, an emulator name, or flashing. Found: `pass`. Trigger but no text: `review` with the question. No trigger: `na`. The itch.io description is read by the CLI only. | S, Games, Downloadable, item 2; S, Games, Platform-specific, item 3; S, Software, Platform-specific/Low-level, item 3 |
| `GAME-WEB-HOST` | A web game is on an allowed web host or is an itch.io game that plays in the browser. | `game-web` | required | automated | The host rules pass. For an itch.io page the CLI reads the page for the browser-play embed (a "Run game" or "Launch game" control, a web platform tag) and fails a page that has only downloads. itch.io sends no cross-origin headers, so in the browser this part is `review`. | S, Games, Web playable, item 1 |
| `GAME-EMU-LINK` | For a platform with an online emulator (such as Sprig), the link opens the emulator with the game loaded, or a releases page has the build, the emulator link and run steps. | `game-platform` | required | automated and assisted | The URL is on an emulator host listed in the catalogue data (Sprig's editor and gallery pages are listed): `pass` for the shape. Otherwise a release with a ROM or build asset (`.rom`, `.gb`, `.gbc`, `.gba`, `.nes`, `.sfc`, `.bin`) and a README that links an emulator and gives run steps. Question: does the link really have the game loaded? | S, Games, Platform-specific, item 1 (a and b) |
| `GAME-NO-EMU-VIDEO` | With no online emulator, a demo video on an allowed host clearly shows the project working on the hardware. | `game-platform`, `low-level` | required | automated and assisted | The Playable URL or a README link is a video on an allowed host and format (`HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED`). Question: does the video clearly show it working on the real hardware? | S, Games, Platform-specific, item 2; S, Software, Platform-specific/Low-level, item 2 |
| `GAME-ROBLOX` | A Roblox game is published for all ages; otherwise the Playable URL's page links the game published for 16+ and a demo video. | `game-roblox` | required | automated and assisted | A `roblox.com/games/` Playable URL passes for the shape, with the question "published for all ages, or for 16+, and is it open to the public?". A README, game page or video page: the CLI reads it and looks for a Roblox game link and a video on an allowed host; both present `pass`, one missing `fail` ("the page must link both"). All three valid layouts in the guidelines are accepted: a README with both links, the game with the video link in its description, the video with the game link in its description. Browser: cannot read the page, `review` with the question. | S, Games, Special Cases, Roblox |
| `GAME-HOWTO` | A game has instructions on how to play, and how to set it up or download it when that is needed. | `game-web`, `game-download`, `game-platform`, `game-roblox` | required | automated | The README has a controls or how-to-play heading, or names the keys or mouse actions (WASD, arrow keys, click, space). The hosting page counts too (an itch.io description): the CLI reads it, the browser does not. Not found in the README: `warn` in the browser (the page was not read), `fail` in the CLI when the page lacks it too. | F, Reproducibility, games |

### Mobile apps and desktop apps

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `MOB-DEMO-FORM` | A mobile app has a demo for Android or iOS in an accepted form, best first: store release, test release, signed APK or IPA with sideloading steps, demo video. | `mobile-app` | required | automated and assisted | Classified from the Playable URL: Play Store (`play.google.com/store/apps/details?id=`), App Store (`apps.apple.com/.../id<digits>`), TestFlight (`testflight.apple.com/join/<code>`), a Play test link (`play.google.com/apps/testing/<package>`), a release with an `.apk` or `.ipa`, or a video. The first three tiers `pass` with the tier named; a video is `warn` and asks `MOB-VIDEO-LAST-RESORT`; nothing: `fail`. Store pages are scripts that send no cross-origin headers, so shipshape checks the URL shape (and the HTTP status in the CLI) and asks whether the listing is live and public. | S, Software, Mobile Apps, item 1 (a to d) |
| `MOB-SIDELOAD-STEPS` | A signed APK or IPA comes with sideloading instructions. | `mobile-app` | required | automated | When the form is an APK or IPA: the README mentions install steps ("unknown sources", sideload, `adb install`, AltStore, Xcode). Present: `pass`. Absent: `fail`. | S, Software, Mobile Apps, item 1 (c) |
| `MOB-VIDEO-LAST-RESORT` | A mobile demo video is used only when no other form is possible, is on an allowed host, and shows all the app's features. | `mobile-app` (when the form is a video) | required | assisted | The host rules for video pass; question: was none of the store, test-release or APK/IPA forms possible, and does the video show every feature? | S, Software, Mobile Apps, item 1 (d) |
| `DESK-BUILD` | A desktop app has a build for at least one of Windows, macOS or Linux: a GitHub release with an installer or executable, or a release to an app host. | `desktop-app` | required | automated | Release assets with `.exe`, `.msi`, `.deb`, `.rpm`, `.x86_64`, `.AppImage`, `.dmg`, `.pkg`, or a `.zip` or `.tar.gz` whose name has a platform word: `pass`. Or a Playable URL on Microsoft Store, Mac App Store, Homebrew, Flathub, Snap or an apt page: shape `pass`. No built file: `fail`. Browser: releases full. | S, Software, Desktop Apps, item 1 (a and b) |

### Command-line tools and libraries

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `CLI-RELEASE` | A command-line tool is released as a package on a package host, or as an executable for at least one major platform. | `cli` | required | automated | The Playable URL is a package page (npmjs.com, pypi.org, crates.io, and also RubyGems, NuGet, pkg.go.dev, Maven Central, Homebrew formula, AUR) or a release with executable assets (same logic as `DESK-BUILD`). Neither: `fail`. | S, Software, CLIs, item 1 (a and b) |
| `LIB-RELEASE` | A library is released as a package on a package host. | `library` | required | automated | The Playable URL is a package page on a registry. A release or repository link: `fail`. | S, Software, Libraries, item 1 |
| `PKG-EXISTS` | The package named by the link exists on its registry. | `cli`, `library` | required | automated | npm: `GET registry.npmjs.org/<name>/latest`. PyPI: `GET pypi.org/pypi/<name>/json`. crates.io: `GET crates.io/api/v1/crates/<name>`. 200: `pass`. 404: `fail` ("no such package"). Other registries: shape only, plus `review`. In the browser these registries may not allow cross-origin reads; a failed read shows `review` "the browser could not read the registry, run the CLI". The CLI sends a `User-Agent` as crates.io requires. | S, Software, CLIs, item 1 (a); S, Software, Libraries, item 1 |
| `PKG-LINKED` | The package points back to the project's repository, so it is the project's package. | `cli`, `library` | recommended | automated | npm `repository` or `homepage`, PyPI `project_urls` or `home_page`, crates.io `repository`, compared with the Code URL. Match: `pass`. Missing or different: `warn` ("this package may not be yours: link the repository in the package metadata"). | S, Software, CLIs, item 1 (a) |
| `CLI-ENTRY` | A command-line package declares a command. | `cli` | recommended | automated | npm `bin`; `[project.scripts]` in `pyproject.toml` or `console_scripts` in `setup.cfg` or `setup.py`; `[[bin]]` or `src/main.rs` in `Cargo.toml`; `package main` in Go. None: `warn`. | S, Software, CLIs, item 1 |
| `LIB-DOCS` | A library has documentation that covers all its functions so that others can use it. | `library` | required | assisted | Evidence shown: a usage section with code, a docs folder or docs site link (Read the Docs, docs.rs, GitHub Pages), the exported names found in the package entry point (best effort for common layouts) and how many of them appear in the README or docs. Question: does the documentation cover all the functions? It does not have to be insanely detailed. | S, Software, Libraries, item 2 |

### Browser extensions, bots, mods and plugins

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `EXT-STORE` | A browser extension is published in the Firefox Add-ons store, the Chrome Web Store, or both. | `browser-extension` | required | automated and assisted | Firefox: `GET addons.mozilla.org/api/v5/addons/addon/<slug>/`. `status: public` and `is_disabled: false`: `pass`. 404: `fail`. 401 or 403 (unlisted or non-public add-ons need sign-in): `fail` ("not public"). Chrome: the id is 32 letters from a to p in `chromewebstore.google.com/detail/<slug>/<id>` (or the older `chrome.google.com/webstore/detail/`). Chrome has no public metadata API and its listing page is a script, so shipshape checks the shape (and the HTTP status in the CLI) and asks whether the listing is live and public. | S, Software, Browser Extensions, item 1 |
| `EXT-PENDING` | A ZIP or CRX release is accepted only while a store review is pending, with proof in the repository and instructions for loading it. | `browser-extension` (when the form is a release) | required | automated and assisted | The README has load steps ("Load unpacked", `chrome://extensions`, `about:debugging`): found `pass`, missing `fail`. Proof of the submission (words such as submitted, in review, pending, or an image of the store dashboard in the README or docs): found `pass`, missing `review`. Question: is the extension really in review, and is the proof in the repository? | S, Software, Browser Extensions, notes |
| `EXT-STORE-LINKS` | Once approved, the store links are in the repository. | `browser-extension` | recommended | automated | The README or a docs file contains the Firefox or Chrome store URL. Absent: `warn`. | S, Software, Browser Extensions, notes |
| `BOT-INVITE` | A bot has a working invite link with the proper scopes, for users to add it to their own servers. | `bot` | required | automated and assisted | Discord `https://discord.com/oauth2/authorize?client_id=<id>...`: `client_id` must be a number of 17 to 20 digits, `scope` should contain `bot` (or `applications.commands`), `permissions` an integer when present. A link with only `client_id` uses the install settings saved in the developer portal, which shipshape cannot read: `warn` plus the question. Slack `https://slack.com/oauth/v2/authorize?client_id=<id>&scope=<bot scopes>`: a `client_id` and a non-empty `scope`; an app that is not distributed cannot be installed outside its own workspace, so the question asks. Any other link: `fail`. Browser: the shape is checked fully; the link itself cannot be probed. | S, Software, Bots, item 1 |
| `BOT-TEST-SERVER` | A bot has an invite link to a test server or channel where people can see it working. | `bot` | required | automated and assisted | The README, description or Playable page has a Discord invite (`discord.gg/<code>`, `discord.com/invite/<code>`) or a Slack join or channel link. Found: `pass` for the shape plus the question "does the invite still work?" (invites expire, which shipshape cannot see). Absent: `fail`. | S, Software, Bots, item 2 |
| `BOT-SELFHOST-EXCEPTION` | Self-host instructions replace a hosted bot only when external cost is the only blocker; they are detailed, preferably one script. | `bot` (when not hosted) | required | assisted | Evidence shown: a self-host section, a `Dockerfile` or `docker-compose.yml`, a setup or install script, a `.env.example`, the number of manual steps. Question: is an outside cost (a paid API, for example) the only reason the bot is not hosted? | S, Software, Bots, notes |
| `MOD-PUBLISHED` | A mod or plugin is fully published on its platform's mod host. | `mod-plugin` | required | automated and assisted | The Playable URL is on Modrinth, CurseForge, Steam Workshop, the VS Code Marketplace, Open VSX, Hangar, Thunderstore or another host listed in the catalogue data. Modrinth: `GET api.modrinth.com/v2/project/<slug>`: `status: approved` `pass`; 404 or `draft`, `processing`, `rejected`: `fail` ("not published yet"); any other status: `review` (the exact status values are confirmed against the API reference when the check is written). Other hosts: shape `pass` and the question. Browser: Modrinth allows cross-origin reads, but it asks for a unique `User-Agent` that a browser cannot set, so a block shows `review`. | S, Software, Mods/plugins, item 1 |
| `MOD-FEE-FALLBACK` | A build plus load instructions replace publishing only when the platform charges a publishing fee. | `mod-plugin` (when the form is a release) | required | assisted | The README has load or sideload steps (evidence). Question: does the platform charge a publishing fee? Which one? | S, Software, Mods/plugins, notes |

### Containers, low-level software, contributions, self-hosted

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `DOCK-PUBLISHED` | A Docker image is published to an image host, usually Docker Hub. | `docker-image` | required | automated and assisted | The Playable URL is `hub.docker.com/r/<namespace>/<name>`, `ghcr.io/<owner>/<image>`, a GitHub container package page, `quay.io`, `gcr.io` or `public.ecr.aws`. Docker Hub: `GET hub.docker.com/v2/namespaces/<ns>/repositories/<name>`: 200 and not private `pass`, 404 `fail`. Other hosts: shape `pass` and the question. Browser: Docker Hub may not allow cross-origin reads, then `review`. | S, Software, Docker Images, item 1 |
| `DOCK-DOCKERFILE` | The repository has the Dockerfile and the README gives the run command. | `docker-image`, `self-hosted` | recommended | automated | A `Dockerfile` or `compose.yaml` in the tree and a README code block with `docker run` or `docker compose up`. Missing: `warn`. | S, Software, Docker Images, item 1; F, Reproducibility, software |
| `LOW-EMU-RELEASE` | If the project can be emulated (for example in QEMU), the Playable URL is a GitHub release with a built version that runs in the emulator with no extra steps. | `low-level` | required | automated and assisted | Release assets such as `.iso`, `.img`, `.bin`, `.elf`, `.qcow2`, `.vhd` or `.rom`; source only: `fail`. The README has an emulator command (`qemu-system-`, `bochs`, `v86`, `utm`) that names a release asset. Question: does the release run in the emulator with no building and no extra files? | S, Software, Platform-specific/Low-level, item 1 |
| `CONTRIB-LINK` | A contribution links to the pull request, open or merged. | `contribution` | required | automated | The Code URL is `github.com/<owner>/<repo>/pull/<n>`. `GET /repos/{owner}/{repo}/pulls/{n}`: `state: open` or `merged: true` `pass`; closed and not merged: `fail`; 404: `fail`. Browser: full. | S, Software, Contributions, item 1 |
| `CONTRIB-LIVE` | A contribution links to the live project, to the specific part when there is one. | `contribution` | required | automated and assisted | The Playable URL is reachable (`PLAY-REACHABLE`) and is not the pull request. The changed paths from `GET /pulls/{n}/files` are shown beside the link. Question: does the link go to the part of the project the contribution changed? | S, Software, Contributions, item 2 (and 2a) |
| `CONTRIB-DESC` | A description of what the contribution added or changed is in the pull request or is prominent in the ship. | `contribution` | required | automated | The pull request body, after removing template checklists and comments, has at least 10 words, or the submission description passes `DESC-CLEAR`. Both short: `fail`. | S, Software, Contributions, item 3 |
| `SELF-INSTALL-OR-DEMO` | A self-hosted project has a one-command install with no manual cloning, or a public demo instance. | `self-hosted` | required | automated | Install: a README code block with a single `docker run`, `docker compose up` on a published image, `curl ... \| sh`, `helm install`, `pip install` or `pipx`, `npm i -g` or `npx`, `brew install` or `apt install`. A README that says `git clone` first, with no image or package alternative: install `fail`. Demo: the Playable URL is reachable and hosted. Either one passes. | S, Software, Self-hosted, items 1 and 2 |

## 8. Hosts

The guidelines say which hosts a Playable URL and a demo video may use, and which they may not. The lists are data in the catalogue, not code, and each entry says whether it comes from the guidelines or is an addition by shipshape (the guidelines name a category, such as "any host with a long spin-up", and cannot name every host in it).

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `HOST-WEB-DISALLOWED` | A web project is not hosted on Streamlit or Render. | `web-app`, `game-web`, `bot` (demo), `self-hosted` (demo) | required | automated | The host of the typed link, and in the CLI of the final link after redirects, matches `*.streamlit.app`, `share.streamlit.io`, `*.onrender.com` or `render.com`: `fail`, with the hosts the guidelines suggest instead (Nest, Railway, Vercel, and GitHub Pages or Netlify for static sites). Browser: the typed link only; a redirect cannot be seen. *Built in run 007:* the evidence says whether the final address was checked too. | S, Hosts, Web hosts, Disallowed bullets 1 and 2 |
| `HOST-WEB-SLOW` | A web project does not take longer than about 30 seconds to start. | `web-app`, `game-web` | required | automated | CLI: seconds until the first byte of the first request. More than 30: `fail`. 10 to 30: `warn`. The report says this is one measurement, that a second visit may be faster, and that the guidelines count a visitor who arrives after the host has gone to sleep. Hosts known to sleep their free tiers (Hugging Face Spaces, Heroku Eco, Replit deployments, Koyeb, Fly.io with auto-stop) add a `warn` note even when the answer was fast. Browser: the time until the response headers arrive is measured around an opaque `fetch`; it includes the person's own network, so it is shown as "rough" and can only warn. *Built in run 007:* the limits are `startSeconds` in `src/catalogue/thresholds.ts` (a warning from 10 seconds, a failure above 30); the command line gives up at 30 seconds, so a site that slow is a timeout, which is also the failure; a probe that could not connect at all is `review` with the cause (`PLAY-REACHABLE` reports it). | S, Hosts, Web hosts, Disallowed bullet 3 and its reason |
| `HOST-WEB-EPHEMERAL` | The link is a lasting URL, not a temporary tunnel or development address. | `web-app`, `game-web`, `bot` (demo), `self-hosted` (demo) | required | automated | The host is a tunnel or a cloud-editor development URL: `*.ngrok.io`, `*.ngrok-free.app`, `*.ngrok.app`, `*.ngrok.dev`, `*.trycloudflare.com`, `*.loca.lt`, `*.localhost.run`, `*.lhr.life`, `serveo.net`, `bore.pub`, `*.devtunnels.ms`, `*.app.github.dev`, `*.gitpod.io`, `*.stackblitz.io`, `*.webcontainer.io`, `*.replit.dev`: `fail`. Pure text check, so the browser decides it fully. *Built in run 007.* | S, Software, Websites/Web Apps, item 1 (non-ephemeral) |
| `HOST-NOTEBOOK` | The Playable URL is not a hosted notebook. | all | required | automated | The host is Google Colab, Binder, the Jupyter "try" pages, nbviewer, a Kaggle notebook, Deepnote, Datalore or Observable: `fail` ("a development tool, not a deployable demo"). A project that is a notebook should publish a hosted app or a package instead. Browser: full. *Built in run 007.* A Kaggle dataset page is not a notebook; only `/code`, `/kernels` and `/notebooks` are. | F, Playable URL, Not acceptable, bullet 3 |
| `HOST-VIDEO-DISALLOWED` | A demo video is not on Google Drive and is not in an uncommon format. | all (any video link in the Playable URL, the README or the description) | required | automated | A link on `drive.google.com`, `drive.usercontent.google.com` or a `docs.google.com` file: `fail`. A direct video file: `.mp4` and `.webm` pass; `.mov` and `.m4v` `warn`; `.avi`, `.wmv`, `.mkv`, `.flv`, `.mpg`, `.3gp` fail ("formats that some devices cannot play without conversion"). Browser: full (a text check). *Built in run 007 (`src/analyse/video-links.ts`, `src/checks/video-hosts.ts`):* the video links are found in the Playable URL, the links of the README and the web addresses in the description (a link counts once). A Drive link is the demo when it is the Playable URL or says "demo", "video", "watch" and the like (on the link, in its address, or just before it in the description): that is the `fail`; a Drive link that says nothing of the kind may be a document, so it is a `warn`. A Discord or Slack file counts as a video only when it is named like one. With no video link anywhere the rule is `na`. | S, Hosts, Demo videos, Disallowed bullets 1 and 2 |
| `HOST-VIDEO-PREFERRED` | A demo video is on YouTube, on Vimeo, or is an `.mp4` on Hack Club's CDN or on GitHub. | all (any video link) | recommended | automated | `youtube.com`, `youtu.be`, `vimeo.com`, the Hack Club CDN hosts listed in the catalogue data, `github.com/user-attachments`, `raw.githubusercontent.com` and an `.mp4` under a repository `blob` or `raw` path: `pass`. Any other host (Loom, Dropbox, OneDrive, MEGA, Streamable): `warn`. Discord and Slack file links get a stronger note: they expire or need sign-in. *Built in run 007:* the links are found as for `HOST-VIDEO-DISALLOWED`; a Drive link that is only a file is not a video and is left out; with no video link the rule is `na`; the level is recommended, so a link not on a named host is a `warn`. | S, Hosts, Demo videos, Use Instead |

CAD hosts and tools are in the hardware rules (`HW-CAD-TOOL`).

| Category | Entries | Origin |
|---|---|---|
| Web hosts, not allowed | Streamlit, Render | guidelines |
| Web hosts, slow to start | any host over about 30 seconds (measured by `HOST-WEB-SLOW`); the sleeping free tiers named above get a note | guidelines (the rule), shipshape (the named examples) |
| Web hosts, suggested | Nest, Railway, Vercel | guidelines |
| Web hosts, also accepted | GitHub Pages, itch.io (named in the games rules), Netlify and Cloudflare Pages (static hosts with no spin-up) | guidelines for GitHub Pages and itch.io, shipshape for the others |
| Not lasting | tunnels and cloud-editor development URLs | shipshape (the guidelines require a non-ephemeral URL) |
| Notebooks, not allowed | Google Colab, Jupyter notebook runners and similar | guidelines (Colab and the category), shipshape (the other names) |
| Video, not allowed | Google Drive, uncommon formats | guidelines |
| Video, suggested | YouTube, Vimeo, `.mp4` on Hack Club's CDN or GitHub | guidelines |

A single program can be stricter than the universal guidelines. One public program guide, for instance, also turns away Railway, which the guidelines suggest. shipshape applies the universal guidelines. Program-specific rule packs are planned for milestone 2.

## 9. Screenshot

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `SHOT-IMAGE-TYPE` | The screenshot is an image file, not a video or another file type. | all | required | automated | CLI: the response has an `image/*` content type and its first bytes are a PNG, JPEG, GIF, WebP, AVIF or BMP signature. A video file (`.mp4`, `.webm`, `.mov`), a PDF, or an HTML page (a GitHub `blob` page, an image-host viewer page, a Drive viewer) fails with "link to the image file itself". An SVG gives a `warn` (it can contain animation, see `SHOT-STATIC`). Browser: judged by the file extension and by whether an `<img>` element can load it. *Built in run 008.* What a file is comes from its first bytes (never the content type or the name): a web page, a video, a PDF, something else, or an image with its format. Before anything is loaded, a link on a known viewer page (a GitHub `blob` page, a Google Drive viewer, an Imgur, Gyazo, Lightshot, ImgBB, Postimages, Dropbox preview or Google Photos page: data in `catalogue/screenshot-links.ts`) fails and says how to get the image itself, and so does a link ending in a video extension or `.pdf`; this works in a browser too. A TIFF, HEIC or other image that browsers cannot show, and an image the host labels with a content type that is not `image/*`, give a `warn`. An image that did not load steps aside: `SHOT-LOADS` reports that. | F, Screenshot, last paragraph; C, criterion 9 |
| `SHOT-STATIC` | The screenshot is not animated. | all | required | automated | Needs the bytes. A GIF with more than one frame fails; a GIF with one frame gives a `warn` (the guidelines name GIF as their example, a PNG or JPEG avoids the question). A PNG with an `acTL` chunk (APNG), a WebP with the animation flag, an AVIF image sequence and an SVG with `<animate>` or `@keyframes` fail. CLI: always readable. Browser: the bytes are readable only when the image host sends cross-origin headers (raw.githubusercontent.com does, to be confirmed in a browser test); otherwise a `.gif` extension fails with "could not read the file to see whether it has one frame" and any other file is `review`. *Built in run 008:* frames are counted by walking the file: GIF blocks, the APNG `acTL` chunk, the WebP `VP8X` flag and `ANMF` chunks, the AVIF `avis` brand, and SVG animation elements and CSS animation. An APNG that declares one frame is a still picture, because it needs more than one to move. A file that could not be read to the end gives a `warn`. | F, Screenshot, last paragraph |
| `SHOT-LOADS` | The screenshot link loads for anyone. | all | required | automated | CLI: status 200 and the image decodes; 404, 403 or 410, or a redirect to a sign-in page: `fail`. Browser: the image is loaded in an `<img>` element, which works across origins: loaded `pass`, error `fail` ("could not be loaded as an image"). Links on hosts that need a sign-in (Slack files, Drive, Notion pages) fail without trying: they may load in the submitter's signed-in browser and not in the reviewer's. *Built in run 008, with one change:* only Slack file links fail without trying, because they never open for anyone else. The CLI sends no cookies, so asking a Drive, Dropbox or Notion link is the true test: a private file answers with a refusal or a sign-in page and fails. (A browser may load such a link only because of the reader's own sign-in; that is not detected, and the reader opens the link in a private window.) A link that is no web address (a `blob:`, `data:` or `file:` link, or text) fails and says what it was, with a suggestion when one is clear. "Loads" means loads as an image: a page, a video or a PDF at the link does not, and this rule says so although `SHOT-IMAGE-TYPE` names what the file is. A redirect to a sign-in page is named. A failure to connect is `fail` in the CLI and `review` in a browser (offline, DNS and a blocked request look the same). An image over 10 MB is not read: `review`. The load is not a GitHub request and uses none of the API quota. | F, Screenshot; C, criterion 9 |
| `SHOT-STABLE` | The screenshot link will not expire. | all | recommended | automated | A Discord CDN link with expiry parameters (`ex=`, `hm=`), a Slack file link, a `blob:` or large `data:` URL: `warn` ("use an image in the repository or a permanent host"). An image served from the project's own repository: `pass`. *Built in run 008:* decided on the address alone, with no load. **Every** Discord CDN link is a `warn` (not only one with expiry parameters: Discord's links expire, and the parameters only show it); so is a Slack file link, a link signed for a limited time (the `X-Amz-Signature`, `X-Amz-Expires`, `X-Goog-*` parameters, or `Expires` with `Signature`), and any `blob:`, `data:` or `file:` link (not only a large `data:` one). A file of the project's own repository (`raw.githubusercontent.com/owner/repo/`, `github.com/owner/repo/raw/`, or the repository's own GitHub Pages site) is `pass` and says so; any other host that nothing says expires is `pass` too ("nothing suggests it expires"). | F, Screenshot (it must still be viewable when the project is reviewed); C, Disputing verdicts |
| `SHOT-SIZE` | The screenshot is big enough to see. | all | recommended | automated | The decoded size (CLI) or `naturalWidth` and `naturalHeight` (browser): a shorter side under 200 pixels, or a ratio more extreme than 4 to 1, gives `warn`. *Built in run 008:* the limits are `screenshotSize` in `src/catalogue/thresholds.ts`. An SVG has no pixel size of its own, so it passes ("it scales"); a file whose size cannot be read steps aside. | F, Screenshot ("a clear impression") |
| `SHOT-REPRESENTS` | The screenshot represents the project: the running app or game, a photo of the hardware or of the 3D model, or another image that gives a clear impression of what it looks and feels like. | all | required | assisted | The image is shown next to the title and description and the question is asked. Reminders shown with it: a logo, banner or stock image does not count; a dark-mode capture can look very different from the light mode and still be right; for hardware a photo of the build or a render of the model counts. Browser: the image can be displayed, so this rule works fully. *Built in run 008:* the evidence is the image's link (to open) with what the file is, the title (the README's first heading, else the repository's name) and the description. When the image did not load, or is not an image, the other screenshot rules say so and this rule steps aside (`na`); when it could not be loaded here for another reason (a rate limit, a size limit, a browser's block) the question is still asked, with the link to open. | F, Screenshot, intro and bullets; C, criterion 9; C, Disputing verdicts, bullet 1 |

## 10. Description

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `DESC-CLEAR` | The description says what the project is and what it is for, briefly. | all | required | automated | Words in the description: fewer than 6 `fail` ("too short to say what it is"); 6 to 9 `warn`; 10 or more `pass`; more than 200 `warn` ("a brief explanation, not a manual"). A description equal to the repository name or to the README title alone, or placeholder text ("test", "asdf", "my project", "lorem ipsum" and the like, a list in `src/catalogue/description-words.ts`), fails. No description: `na` (`FIELD-DESC` fails). Browser: full. | F, Description |
| `DESC-MATCHES` | The project works as the description says. | all | required | assisted | Evidence shown: the claims in the description (cut at commas, full stops, "and", "with" and "&", each reduced to the words that say something: little words and generic ones such as "app" and "simple" are left out), and for each word where it appears: the README, the declared packages (`package.json`, `requirements.txt`) or file names (camel case split). A word matches by form ("tracks" and "tracking" are "track"). A claim is found when all its words appear somewhere, partly found when some do, not found when none do (for example "Google login" with no mention of Google is partly found, and the missing word is named). The places that could not be read are named. No description: `na`. Question. | C, criteria 6 and 7 (the feature part); F, Description |

## 11. Hardware files

A hardware project is reproducible when its repository holds everything needed to build it from scratch. All hardware rules read the repository tree (`GET /git/trees/{branch}?recursive=1`) and the README and BOM text. Browser: all of them work fully, because they only use the GitHub API.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `HW-BOM` | A bill of materials is in the repository. | `hardware` (not for a project that is only a 3D model or print) | required | automated | A file named like `bom`, `bill-of-materials` or `parts` (`.csv`, `.md`, `.txt`, `.xlsx`, `.json`) anywhere in the tree, or a README section headed BOM, bill of materials, parts or components that holds a table or list. None: `fail`. | S, Hardware, Required Components, row 1; F, Reproducibility, hardware, bullet 3 |
| `HW-BOM-ALL` | The BOM lists every component used, whether or not the maker already owns it. | `hardware` | required | assisted | Evidence shown: the parts in the BOM, and parts that appear elsewhere (README text, the component values in KiCad schematic files, the pins named in firmware) but not in the BOM. Question. | S, Hardware, Required Components, row 1 (item 1) |
| `HW-BOM-SPECIFIC` | Each BOM entry has a specific part name, such as "Seeed Studio XIAO RP2040", not a generic word such as "microcontroller". | `hardware` | required | automated | The BOM is parsed as CSV or as a Markdown table, and the name column is found by its header (name, item, part, component, description, value, mpn). An entry is generic when it is only a category word (microcontroller, mcu, board, sensor, display, battery, switch, button, connector, chip, motor, speaker and similar) with no brand, model or number. Any generic entry: `fail`, listing each one. A value with a number ("10k resistor 0805") is specific. | S, Hardware, Required Components, row 1 (item 2) |
| `HW-BOM-DETAILS` | Each BOM line has a quantity, a price and a place to buy it. | `hardware` | recommended | automated | Columns named quantity or qty, price or cost, and link or url or supplier. A missing column: `warn`. | G3; G4 |
| `HW-PCB-FILES` | If the project uses a PCB, a schematic and all the PCB project files are in the repository. | `hardware` (with a PCB) | required | automated | A PCB is in use when a board file exists (`.kicad_pcb`, `.brd`, `.PcbDoc`, an EasyEDA project, Gerber files) or the README or BOM says so. KiCad needs all three of `.kicad_pro`, `.kicad_sch` and `.kicad_pcb`; Eagle `.sch` and `.brd`; Altium `.SchDoc` and `.PcbDoc`; EasyEDA the project export. Any missing: `fail`, naming it. Gerber files alone are a fabrication output, not the editable project: `fail`. | S, Hardware, Required Components, row 2; F, Reproducibility, hardware, bullet 1 |
| `HW-WIRING` | A wiring diagram is present if the project has electronics but no PCB and schematic, or has extra parts that are not on the PCB. | `hardware` (with electronics) | required | automated and assisted | Electronics are found from firmware files and microcontroller, sensor and LED words in the README or BOM. With no PCB project files, a diagram must exist: a file or README image named like wiring, schematic, circuit, diagram or Fritzing (`.fzz`), or a PDF with such a name. Found: `pass` and the question "does it show how everything is connected?". Missing: `fail`. With a PCB, the question is asked only when the BOM names off-board parts. | S, Hardware, Required Components, row 3; F, Reproducibility, hardware, bullet 1 |
| `HW-CAD-MODIFIABLE` | If the project has a 3D-printed part such as a case, the 3D models are in a modifiable format. An STL alone is not enough. | `hardware` (with printed parts) | required | automated | A printed part is found from `.stl`, `.3mf` or `.obj` files, or from case, enclosure or "3D print" in the README. A modifiable file must exist next to the mesh: `.step`, `.stp`, `.f3d`, `.f3z`, `.FCStd`, `.scad`, `.blend`, `.iges`, `.ipt`, `.sldprt`, `.3dm`, `.skp`, or an Onshape or Fusion link in the README. Mesh files only: `fail` ("a mesh cannot be edited"). | S, Hardware, Required Components, row 4; F, Reproducibility, hardware, bullet 2 |
| `HW-FIRMWARE` | If the project needs firmware for its main purpose, the firmware is in the repository. It can be basic and untested while the project is a design. | `hardware` (with a programmable part) | required | automated | A programmable part is found from the README or BOM (RP2040, RP2350, Pico, XIAO, ESP32, ESP8266, Arduino, ATmega, STM32, nRF52, Teensy, "microcontroller", a keyboard controller). Firmware source is `.ino`, `platformio.ini`, C, C++ or Rust files that include an MCU SDK, CircuitPython or MicroPython files (`code.py`, `main.py`, `boot.py`), QMK files (`keymap.c`, `rules.mk`), ZMK files (`.keymap`, `west.yml`) or KMK files. Parts but no firmware: `fail`. Only a compiled file (`.uf2`, `.hex`, `.bin`): `warn`, the source is needed. | S, Hardware, Required Components, row 5 |
| `HW-README-BUILD` | The README says what the project is and gives any special build instructions beyond soldering parts where they are labelled on the PCB. | `hardware` | required | automated and assisted | `README-WHAT` and `README-SUBSTANCE` pass, and the README has a build, assembly, steps or flashing section. Question: is anything needed to build it (wiring order, print settings, fasteners, flashing) not written down? | F, Reproducibility, hardware, bullet 4; G3 |
| `HW-3D-TECHNICAL` | A project that is only a 3D model is technical in content (a part of a hardware or engineering build) or in process (made in CAD software). | `hardware` (models only) | required | automated and assisted | A models-only project is one with model files and no electronics and no BOM. CAD source (`.f3d`, `.step`, `.FCStd`, an Onshape link) means technical in process: `pass`. Only `.blend`, `.stl` or `.obj` files: `review` with the question "is this a technical component, or an artistic model?". An artistic model made in Blender is not accepted. | S, Hardware, Note on 3D Models |
| `HW-CAD-TOOL` | CAD is not done in Tinkercad, and Blender alone does not make a model technical. Suggested instead: Onshape, or Fusion (free for students and hobbyists). | `hardware` | required | automated | A Tinkercad link (`tinkercad.com`) in the README or files: `fail`, naming Onshape and Fusion. `.blend` files only: see `HW-3D-TECHNICAL`. | S, Hosts, CAD; S, Hardware, Note on 3D Models |
| `HW-COMPLETE` | The repository has everything someone needs to build the project from scratch. | `hardware` | required | assisted | The results of the hardware rules above are shown together. Question: could someone with basic building skills make it from this repository alone? | F, Reproducibility, hardware, intro; C, criterion 12 |
| `HW-PHOTO` | The README shows the hardware or model: a photo, a render, a PCB view or a wiring diagram. | `hardware` | recommended | automated | `README-IMAGE` counted for hardware. None: `warn`. | G2; G4; F, Screenshot, bullet 2 |

Recognised file types by role (data in the catalogue; the lists grow when a worker meets a format that is missing):

| Role | Files |
|---|---|
| BOM | `bom*`, `*bill-of-materials*`, `parts*` as csv, md, txt, xlsx or json |
| PCB project | KiCad `.kicad_pro` `.kicad_sch` `.kicad_pcb`; Eagle `.sch` `.brd`; Altium `.SchDoc` `.PcbDoc`; EasyEDA project export |
| PCB output (not a project) | Gerber files and ZIPs (`.gbr`, `.gtl`, `.gbl`, `gerbers.zip`), drill files |
| Wiring | files or README images named wiring, schematic, circuit, diagram; Fritzing `.fzz` `.fzpz`; PDF |
| Modifiable 3D models | `.step` `.stp` `.f3d` `.f3z` `.FCStd` `.scad` `.blend` `.iges` `.ipt` `.sldprt` `.3dm` `.skp`; an Onshape or Fusion link |
| Meshes (not enough alone) | `.stl` `.3mf` `.obj` |
| Firmware | `.ino`, `platformio.ini`, MCU-SDK C, C++ and Rust, `code.py`, `main.py`, QMK, ZMK, KMK |
| Compiled firmware (not source) | `.uf2` `.hex` `.bin` |

## 12. Eligibility

Some projects cannot be submitted whatever their quality. Most of these facts are not visible in a repository, so most of these rules are assisted: shipshape shows the neutral evidence it has and asks. It never states that anyone did something wrong.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `ELIG-NOT-PAID-WORK` | The project was not built as part of paid work for Hack Club. A personal project made on unpaid time is fine. | all | required | assisted | Evidence shown: whether the repository belongs to the `hackclub` organization. Nothing else can be known. Question. A "no" makes the verdict `not eligible`. | E, Paid Hack Club work; C, criterion 5 |
| `ELIG-NOT-SCHOOL` | The project was not made as a school assignment. | all | required | assisted | Evidence shown, as plain keyword hits and nothing more: assignment, homework, coursework, "course project", "final project for", a course code, a university name in the README or description; a repository name in the form GitHub Classroom gives (`<assignment>-<username>`). Question. A "no" makes the verdict `not eligible`. | E, School Assignments; C, criterion 4 |
| `ELIG-NOT-EXT-HACKATHON` | The project was not made for a hackathon that is not Hack Club's, with two exceptions. | all | required | assisted | Evidence shown: a Devpost link, "hackathon" or "built at" in the README or description, a hackathon repository topic. Question with a follow-up: if it was made for such a hackathon, was it registered in a Hack Club program before the hackathon began (then it can be submitted in full), or continued after the hackathon (then only the work after it counts)? The follow-up is recorded; checking which work counts belongs to time records, which are out of scope. | E, External Hackathons, intro and items 1 and 2 |
| `ELIG-FORMAT` | The project is not in a disallowed format: block coding, Scratch included. | all | required | automated | Files `.sb3`, `.sb2`, `.sb`, `.mblock`, `.aia`; links to `scratch.mit.edu`, `turbowarp.org`, `snap.berkeley.edu` or `appinventor.mit.edu`: `fail`, with "if you believe you have a case for an exception, contact the Quality and Integrity team". A MakeCode link (a block editor that also edits text): `review`. A `fail` here makes the verdict `not eligible`. | E, Disallowed Formats |
| `ELIG-ORIGINAL` | The project is original work: not an unmodified tutorial, copied code, or a copy of a previous project with little or no change. | all | required | assisted | Neutral evidence shown: a fork and its parent repository, a template origin, "tutorial", "clone of", "following" or "course" in the name or README, a README that matches a framework template (`README-NOT-TEMPLATE`), the share of the final files in the first commit. Question: does the project show the submitter's own work beyond the tutorial or source it started from? shipshape never says a project is copied; it shows what is known and asks. A "no" makes the verdict `not eligible`. | C, criterion 3 |

## 13. Duplicates and updates

A project may be submitted again after a meaningful update, for example a portfolio site that was rebuilt. The same work may not be approved twice. shipshape cannot see the database of earlier submissions, so these rules find the signs it can (the same Code URL in one batch) and ask about the rest. Anything about hours in these pages is out of scope.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `DUP-SHARED-URL` | A Code URL shared with another project is flagged, because it needs a duplicate justification. | all | required (when shared) | automated (batch) | In a batch every Code URL is normalised (lower case, `.git`, trailing slash and `/tree/...` removed) and rows with the same key are flagged `review`: "N rows use this repository". A single check cannot see other projects. | F, Sometimes Required Fields, row 1; D, What is not allowed |
| `DUP-PREVIOUS` | The project, or this code, has not been submitted before here or in another program, unless a rule below allows it. | all | required | assisted | Evidence shown: `DUP-SHARED-URL` for a batch; the optional date of an earlier submission, when the person gives it. Question. The first program to approve a project is the one credited; that is bookkeeping and not checked. | D, intro; D, What is not allowed; D, Attribution |
| `DUP-JUSTIFIED` | A duplicate is legitimate (a team project, an update, or an approved cross-program submission) and the reason is written down. | all (when a duplicate) | required | assisted | Question: which of the three is it, and is the reason in the review notes? "None of these" makes the verdict `not eligible`; a legitimate duplicate with no reason written is `needs changes`. | C, criteria 1 and 13; D, What is not allowed |
| `DUP-UPDATE-NEW-WORK` | An update to an earlier submission is a new record that covers only the new work, and says it is an update, what changed, and that only the new work is counted. | all (when an update) | required | assisted | Milestone 2 adds the evidence: with the date of the earlier submission, the commits and changed files since then. Question: is this a meaningful update that is described as an update? The parts about hours (previously approved hours, the hours for the update) are out of scope. | D, Same-program updates; D, Cross-program updates; H1, Project Updates |

## 14. Reproducibility

The guidelines add one idea that is not a form field: a project is meant to be used, so someone with minimal technical knowledge should be able to recreate it from the submission alone. The README rules, the type rules and the hardware rules above cover the details by type; these rules cover the rest.

| Id | Requirement | Types | Level | Mode | How shipshape decides it | Source |
|---|---|---|---|---|---|---|
| `REPRO-MINIMAL` | Someone with minimal technical knowledge could recreate or experience the project using only the submission. | all | required | assisted | The command lines under the README's setup and usage headings (or, with no such heading, every set-up and run command in it, at most 15) are listed with the results of `README-SETUP`, `README-RUN`, `REPRO-DEPS` and `REPRO-ENV`. No README: `na` (`README-PRESENT` fails). Question. | F, Reproducibility, intro; S, Universal Ship Requirements, bullet 5; C, criterion 12 |
| `REPRO-DEPS` | The project's dependencies are declared. | software | recommended | automated | A manifest for the languages found in the repository: `package.json`, `requirements.txt` or `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml` or `build.gradle`, `Gemfile`, `composer.json`, a `.csproj`, `pubspec.yaml`, `CMakeLists.txt` or `Makefile`. None for a language that has such a convention: `warn` (the table is `src/catalogue/manifest-conventions.ts`; `manifest.json`, which describes a browser extension, is not a dependency file; Swift, Lua, GDScript, Arduino, assembly and shell scripts have no convention shipshape reads). Not applied to plain HTML, CSS and JavaScript pages (JavaScript files next to an HTML file need no `package.json`) or to hardware: `na` when no language of the repository needs a file. A file list cut by GitHub makes a missing file a `warn` with the caveat. | F, Reproducibility |
| `REPRO-ENV` | Required settings and keys are documented, with example values. | software | recommended | automated | The README mentions `.env`, an API key, a token or a secret and the tree has no `.env.example`, `.env.sample` or `config.example.*`, and no README code block shows a setting with an example value (a line like `API_KEY=your-key-here`): `warn`. A committed `.env` file is also a `warn`, and is named in the evidence so that it can be checked for secrets. | F, Reproducibility; G1 |

## 15. Verdicts and the report

The guidelines give a spot-check three outcomes: accepted, needs changes (it can be resubmitted after the changes) and rejected (it should not be resubmitted). shipshape's overall verdict mirrors them, with one honest extra state for a check that could not be finished. The mapping from each of the fifteen listed reasons to rules is in the coverage table.

| Id | Verdict | Mirrors | When |
|---|---|---|---|
| `VERDICT-READY` | ready | accepted: the project needs no changes | No rule failed, no required rule is `review` (no assisted question is open, nothing required could not be read) and the project's type is known. Any rule may still `warn`, whatever its level; warnings are listed as suggestions and never change the verdict (assumption 11). |
| `VERDICT-CHANGES` | needs changes | needs changes: it can be resubmitted after the changes | At least one required rule is `fail` and the verdict is not `not eligible`. The reasons 6 to 13 in the spot-check list end here. |
| `VERDICT-NOT-ELIGIBLE` | not eligible | rejected: it should not be resubmitted | `ELIG-FORMAT` fails, or a person answers "no" to `ELIG-NOT-PAID-WORK`, `ELIG-NOT-SCHOOL`, `ELIG-NOT-EXT-HACKATHON` (with no exception), `ELIG-ORIGINAL`, or `DUP-JUSTIFIED` with "none of these". The reasons 1, 3, 4 and 5 in the spot-check list end here. |
| `VERDICT-OPEN` | undecided | not in the guidelines | No required rule failed, but at least one required rule is `review`: an assisted question is unanswered or something could not be read in this environment. Answering the questions, or running the CLI, finishes it. Also shown while the project's type is not known (choose one), and, until every rule has a check, while a rule has none yet (the report lists them under `notImplemented`). Shown instead of "ready", never as a pass. |

Order of precedence: not eligible, then needs changes, then undecided, then ready. A `review` never counts as a pass.

Two rules describe shipshape's own output rather than the project:

| Id | Requirement | Mode | How shipshape does it | Source |
|---|---|---|---|---|
| `REPORT-EVIDENCE` | Every result carries evidence someone else can check: links, numbers and concrete observations, so that a person who was not involved can follow the links and reach the same conclusion. | automated | Each result has an evidence list; each item has a label, a value and, where there is one, a URL, with the source and the time it was read (for example "GitHub API, read at ..."). A test fails if a rule can return a result with no evidence. The report is also the record needed to dispute a verdict with evidence. | H2, intro (the standard only; the hours part is out of scope); C, Disputing verdicts |
| `REPORT-COMMENT` | A review comment for the submitter is written: kind, specific, one item per change needed with the fix, a separate list of suggestions, and what a person still needs to check. | automated | Markdown to paste. Structure: what is already good; numbered changes needed (rule title, what was found, how to fix it); suggestions; open questions; the resubmission line that matches the verdict (needs changes: it can be resubmitted after the changes; not eligible: it should not be resubmitted unless a spot-checker allows it). It never mentions hours or money. It is a message to the submitter, unlike the internal justification note, which the guidelines say must not hold encouragement. | C, Resubmitting Projects; H2 (what an internal record is not) |

## 16. Assisted questions

Every question is phrased so that "yes" means the rule is met. The answers are yes, no, unsure (the rule stays `review`) and not applicable, with the keyboard keys `y`, `n`, `u`, `a`. The evidence column says what is shown above the question.

| Rule | Question | Evidence shown |
|---|---|---|
| `CODE-FULL` | Is all of the project's code in this repository, with nothing important kept elsewhere or private? | Source files by language, submodules and whether each is public, links to other repositories in the README |
| `HIST-STORY` | Does the commit history show the project being built step by step? | Commit count, dates, distinct days, first-commit share, author and committer date differences, the last ten subjects |
| `LIC-CREDIT` | Does the project follow the license of the work it builds on, and credit it? | Fork parent, template origin, README credits, a NOTICE file |
| `PLAY-PUBLIC` | In a private window, does the link open without signing in or asking for access? | The link (opens in a new tab), a sharing hint for known hosts |
| `PLAY-NOT-ALGO` | Is this a real project and not a set of LeetCode, competitive programming or algorithm challenge solutions? | Repository name, README title, file names that look like problem numbers |
| `PLAY-NO-BUILD` | Can the project be experienced without building it from source? | The README's run path, any release, package or hosted version found |
| `PLAY-NO-TECH` | Could someone without technical knowledge experience the project from the link? | Form of the link, quick-start command count, accounts and keys needed |
| `PLAY-SETUP-TIME` | Does it take less than 2 minutes to get going? | Quick start, accounts, keys, file sizes |
| `PLAY-WORKS` | When you try it, does the main thing the project is meant to do work? | A link to open it, the reachability result, the README feature list |
| `WEB-NO-LOGIN` | Does the app open without signing in, or are working demo login details given? | Sign-in markers found, demo credentials found |
| `INSTALL-STEPS` | If running it needs special steps (an unsigned app, an emulator, flashing), are they written in the README or on the game page? | Triggers found, matching README text found |
| `GAME-EMU-LINK` | Does the link open the emulator with the game already loaded, or a release with the build, the emulator link and the steps? | Emulator host matched, release files |
| `GAME-NO-EMU-VIDEO` | Does the video clearly show the project working on the real hardware? | The video link and the host check |
| `GAME-ROBLOX` | Is the Roblox game published (for all ages, or for 16+ with a demo video linked from the same page)? | The Roblox link, the video link, what the page holds |
| `MOB-DEMO-FORM` | Is the store listing or test release live and open to the public? | The tier, the URL shape, the HTTP status (CLI) |
| `MOB-VIDEO-LAST-RESORT` | Were the store, test and APK or IPA forms impossible, and does the video show every feature? | The host check, the video link |
| `LIB-DOCS` | Do the docs cover all of the library's functions? | Exported names found and how many appear in the docs |
| `EXT-STORE` | Is the extension's store listing live and public? | Store, id shape, Firefox add-on status, HTTP status |
| `EXT-PENDING` | Is the extension in store review, with proof in the repository? | Proof words or images found, load steps found |
| `BOT-INVITE` | Does the invite link open and offer to add the bot with the right permissions? | Client id, scopes and permissions found in the link |
| `BOT-TEST-SERVER` | Does the test server or channel invite still work, and does the bot work there? | The invite found |
| `BOT-SELFHOST-EXCEPTION` | Is an outside cost the only reason the bot is not hosted? | Self-host files and steps found |
| `MOD-PUBLISHED` | Is the mod or plugin published and open on its platform page? | Host matched, Modrinth status |
| `MOD-FEE-FALLBACK` | Does the platform charge a publishing fee (which one), and are loading steps given? | Load steps found |
| `DOCK-PUBLISHED` | Is the image published, public and pullable? | Host, Docker Hub status |
| `LOW-EMU-RELEASE` | Does the release run in the emulator with no building and no extra files? | Release files, the emulator command |
| `CONTRIB-LIVE` | Does the link go to the part of the project that the contribution changed? | The changed paths and the link |
| `HW-BOM-ALL` | Does the BOM list every component used, whether or not the maker owns it? | BOM parts, parts found elsewhere but not in the BOM |
| `HW-WIRING` | Does the wiring diagram show how everything connects? | Diagram files or images found |
| `HW-README-BUILD` | Is every special build step written down? | The build section, print settings, flashing steps found |
| `HW-3D-TECHNICAL` | Is the model a technical component, or made in CAD software? | File types found |
| `HW-COMPLETE` | Could someone with basic building skills make this from the repository alone? | The results of the hardware rules |
| `SHOT-REPRESENTS` | Does the image show the real project? | The image, the title, the description |
| `DESC-MATCHES` | Does the project do what the description says? | The claims and where each appears in the project |
| `ELIG-NOT-PAID-WORK` | Was this made on the submitter's own unpaid time, and not as part of paid work for Hack Club? | Whether the repository belongs to Hack Club's GitHub organization |
| `ELIG-NOT-SCHOOL` | Is this free of any school assignment? | Keyword hits |
| `ELIG-NOT-EXT-HACKATHON` | Was this made outside any hackathon that is not Hack Club's, or does one of the two exceptions apply? | Keyword hits |
| `ELIG-ORIGINAL` | Does the project show the submitter's own work beyond any tutorial or source it started from? | Fork or template origin, README match, first-commit share |
| `DUP-PREVIOUS` | Is this free of an earlier submission of the same code, or is it a legitimate case? | Shared Code URL in the batch, the earlier date if given |
| `DUP-JUSTIFIED` | If it duplicates another submission, is it a team project, an update or an approved cross-program case, with the reason written down? | The shared Code URL |
| `DUP-UPDATE-NEW-WORK` | If it is an update, is it a meaningful update that is described as one and covers only new work? | Commits and files since the earlier date (milestone 2) |
| `REPRO-MINIMAL` | Following only the README, could someone with little technical knowledge get it running or recreate it? | The setup steps and the related results |

## 17. Coverage table

Every section and every bullet of the eight guideline pages and of the essay, mapped to the rule ids above or to "out of scope" with the reason. A row that names rules means shipshape checks it (or asks about it). The pages were read on 2026-12-12. The only pages in the guidelines are the eight below (checked against the site's own index).

Reasons used for "out of scope":

| Reason | Meaning |
|---|---|
| time records | Hours, time tracking, the approved-hours fields and anything about checking whether recorded time is real. shipshape does not look at time. |
| personal details | A submitter's name, email, address, birthday and age are never collected, stored or checked. A batch import ignores those columns. |
| judging people | shipshape shows neutral facts about a repository and asks a reviewer. It gives no suspicion scores and no verdicts about a person's honesty. |
| AI authorship | AI-assisted work is permitted by the guidelines. shipshape does not try to detect how code was written. |
| money | Payouts, prizes, grants, and penalties. |
| process | How the program's staff run reviews, fill in their internal records or make exceptions. Nothing in a submission to check. |
| program rules | A single program's stricter or extra rules. Planned for milestone 2 as optional rule packs. |

### Index page (I)

| Part of the page | Covered by |
|---|---|
| Intro: every project needs the required fields, each with criteria it must meet | `FIELD-CODE-URL`, `FIELD-PLAY-URL`, `FIELD-SHOT`, `FIELD-DESC`, and every rule below |
| Pointer to Project Exceptions | `ELIG-NOT-PAID-WORK`, `ELIG-NOT-SCHOOL`, `ELIG-NOT-EXT-HACKATHON`, `ELIG-FORMAT` |
| A staff note: the pages recompile existing rules, are not a limit on what Hack Club can do, and will change | out of scope: process. It explains the purpose of the pages. This catalogue follows it by being a reading of the pages that is dated and replaceable |
| Link to the essay on the Quality and Integrity process | see the essay table (Q) below |

### Required Submission Fields (F)

| Part of the page | Covered by |
|---|---|
| Table: Code URL | `FIELD-CODE-URL`, `CODE-URL-VALID`, `CODE-HOST`, `CODE-PUBLIC`, `CODE-NOT-EMPTY`, `CODE-FULL`, `README-PRESENT`, `HIST-MULTI`, `LIC-OPEN` |
| Table: Playable URL | `FIELD-PLAY-URL`, `PLAY-URL-VALID`, `PLAY-REACHABLE`, `PLAY-FORM` and the rules of section 7 |
| Table: First Name, Last Name, Email | out of scope: personal details |
| Table: Screenshot | `FIELD-SHOT`, `SHOT-IMAGE-TYPE`, `SHOT-STATIC`, `SHOT-LOADS`, `SHOT-REPRESENTS` |
| Table: Description | `FIELD-DESC`, `DESC-CLEAR` |
| Table: Address line 1, Address line 2, City, State or Province, Country, ZIP or Postal Code | out of scope: personal details |
| Table: Birthday | out of scope: personal details |
| Table: Override Hours Spent | out of scope: time records |
| Table: Override Hours Spent Justification | out of scope: time records |
| Sometimes required: Override Duplicate Justification, when the project shares a Code URL with another project | `DUP-SHARED-URL`, `DUP-JUSTIFIED` |
| Sometimes required: Override Age Justification, when the submitter is over 18 at review | out of scope: personal details (age comes from the birthday) |
| Playable URL, intro: publicly accessible, anyone can experience it, no significant technical knowledge | `PLAY-PUBLIC`, `PLAY-NOT-LOCAL`, `PLAY-REACHABLE`, `PLAY-URL-VALID`, `PLAY-NO-TECH` |
| Playable URL, acceptable: a browser-based game or web application | `PLAY-FORM`, `GAME-WEB-HOST`, `HOST-WEB-DISALLOWED`, `HOST-WEB-SLOW`, `HOST-WEB-EPHEMERAL` |
| Playable URL, acceptable: a downloadable executable (installer or standalone binary) | `PLAY-FORM`, `GAME-DL-BUILD`, `DESK-BUILD`, `CLI-RELEASE` |
| Playable URL, acceptable: a hosted demo or interactive prototype | `PLAY-FORM` |
| Playable URL, not acceptable: a GitHub release that contains only source code | `PLAY-NOT-SOURCE-RELEASE` |
| Playable URL, not acceptable: a project that must be compiled or built from source to run | `PLAY-NO-BUILD`, `PLAY-NOT-REPO` |
| Playable URL, not acceptable: Google Colab, Jupyter notebook runners and similar hosted notebooks | `HOST-NOTEBOOK` |
| Playable URL, not acceptable: LeetCode, competitive programming or algorithmic challenge solutions | `PLAY-NOT-ALGO` |
| Playable URL: one platform is enough | `PLAY-ONE-PLATFORM` |
| Code URL, intro: a version-control repository, preferably on GitHub, other providers permitted | `CODE-URL-VALID`, `CODE-HOST` |
| Code URL, item 1: public, accessible without authentication | `CODE-PUBLIC` |
| Code URL, item 2: open source with a license that lets others view and modify the code; a license is not required but encouraged | `LIC-OPEN`, `LIC-PRESENT` |
| Code URL, item 3: a README explaining what the project is, how to set it up and how to run it | `README-PRESENT`, `README-WHAT`, `README-SETUP`, `README-RUN`, `README-NOT-TEMPLATE`, `README-SUBSTANCE` |
| Code URL, item 4: multiple commits that reflect progress; one commit is not acceptable for a project that claims a lot of effort; the history tells the story over time | `HIST-MULTI`, `HIST-SPREAD`, `HIST-STORY`. The hours in the 20-hour example are out of scope: time records |
| Screenshot, intro: it visually demonstrates the project | `SHOT-REPRESENTS` |
| Screenshot, suitable: a screenshot of the running application or game | `SHOT-REPRESENTS` |
| Screenshot, suitable: a photograph of a hardware project or 3D model | `SHOT-REPRESENTS`, `HW-PHOTO` |
| Screenshot, suitable: any image giving a clear impression of how the project looks and feels | `SHOT-REPRESENTS`, `SHOT-SIZE`, `SHOT-LOADS`, `SHOT-STABLE` |
| Screenshot: it cannot be a non-image filetype such as .mp4 | `SHOT-IMAGE-TYPE` |
| Screenshot: it cannot be animated, such as a GIF | `SHOT-STATIC` |
| Description: explains what the project is and what it is for, brief and clear | `FIELD-DESC`, `DESC-CLEAR`, `DESC-MATCHES` |
| Reproducibility, intro: recreatable by someone with minimal technical knowledge using only the submission | `REPRO-MINIMAL`, `REPRO-DEPS`, `REPRO-ENV` |
| Reproducibility, software: a README on how to experience the project and what technology went into it | `README-RUN`, `README-SETUP`, `README-TECH` |
| Reproducibility, games: instructions on how to play and, if needed, how to set up or download, in the README or on the hosting page | `GAME-HOWTO`, `INSTALL-STEPS` |
| Reproducibility, hardware: PCB schematics or wiring diagrams | `HW-PCB-FILES`, `HW-WIRING` |
| Reproducibility, hardware: CAD files in a modifiable format (.STEP, .blend acceptable; .STL not) | `HW-CAD-MODIFIABLE` |
| Reproducibility, hardware: a bill of materials | `HW-BOM`, `HW-BOM-ALL`, `HW-BOM-SPECIFIC` |
| Reproducibility, hardware: a README explaining the project and any special building instructions | `HW-README-BUILD`, `HW-COMPLETE` |

### What Makes a Project "Shipped"? (S)

| Part of the page | Covered by |
|---|---|
| Intro: programs are creative and mostly unconstrained; all projects end up in the same database and need to be shipped; the definition of shipped | out of scope: process. It states why the rules exist; the rules themselves are the rows below |
| Universal requirement 1: it works, as a minimum viable product even if not complete | `PLAY-WORKS` |
| Universal requirement 2: its full code is published to a site such as GitHub | `CODE-PUBLIC`, `CODE-NOT-EMPTY`, `CODE-FULL` |
| Universal requirement 3: anyone with minimal technical knowledge can experience it | `PLAY-NO-TECH` |
| Universal requirement 4: less than 2 minutes of setup | `PLAY-SETUP-TIME`, `README-SETUP` |
| Universal requirement 5: it is reproducible | `REPRO-MINIMAL`, `REPRO-DEPS`, `REPRO-ENV` and the README and hardware rules |
| "What will be accepted and what will be rejected for common project types"; for a unique project or a new program model, ask a staff member or a spot-checker | the type rules of sections 6 to 8 and 11; asking for an exception is out of scope: process |
| Table of contents: the list of project types and hosts | the "Project types" table and the type-detection rules; every type has rows below |
| Games, warning: video demos are not allowed as the Playable URL for software, games included, except in listed special cases | `PLAY-NOT-VIDEO` |
| Games, Downloadable, item 1: a build for at least one major operating system, no source dumps | `GAME-DL-BUILD`, `PLAY-ONE-PLATFORM` |
| Games, Downloadable, item 2: special install steps (such as bypassing Gatekeeper) in the README or the itch.io description | `INSTALL-STEPS` |
| Games, Web playable, item 1: hosted on an allowed web host (such as GitHub Pages or Vercel) or on itch.io as a play-in-browser game | `GAME-WEB-HOST`, `HOST-WEB-DISALLOWED`, `HOST-WEB-SLOW`, `HOST-WEB-EPHEMERAL` |
| Games, Platform-specific, item 1: with an online emulator, link straight to the emulator with the game loaded (a), or to a releases page with the build, an emulator link and instructions (b) | `GAME-EMU-LINK` |
| Games, Platform-specific, item 2: without an online emulator, a demo video on an allowed host clearly working on the hardware | `GAME-NO-EMU-VIDEO`, `HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED` |
| Games, Platform-specific, item 3: special install steps in the README | `INSTALL-STEPS` |
| Games, Special Cases, Roblox: published for all ages when possible (a fee), otherwise links to the game published for 16+ and to a demo video, somewhere on the page the Playable URL leads to; three example layouts | `GAME-ROBLOX`. Funding the fee is out of scope: money |
| Software, warning: video demos are not allowed as the Playable URL for software | `PLAY-NOT-VIDEO` |
| Software, Websites/Web Apps, item 1: a public, non-ephemeral URL | `PLAY-NOT-LOCAL`, `PLAY-PUBLIC`, `PLAY-REACHABLE`, `HOST-WEB-EPHEMERAL` |
| Software, Websites/Web Apps, item 2: not gated behind credentials; demo login details provided | `WEB-NO-LOGIN` |
| Software, Websites/Web Apps, item 3: not on a disallowed host | `HOST-WEB-DISALLOWED`, `HOST-WEB-SLOW` |
| Software, Mobile Apps, item 1: a demo for one or both of iOS and Android in one of four forms, best first | `MOB-DEMO-FORM` |
| Software, Mobile Apps, item 1(a): a full Play Store or App Store release (consider funding developer licenses) | `MOB-DEMO-FORM`. Funding licenses is out of scope: money |
| Software, Mobile Apps, item 1(b): an open, closed or internal test release (TestFlight for iOS) | `MOB-DEMO-FORM` |
| Software, Mobile Apps, item 1(c): a signed APK or an IPA build with sideloading instructions | `MOB-DEMO-FORM`, `MOB-SIDELOAD-STEPS`, `INSTALL-STEPS` |
| Software, Mobile Apps, item 1(d): if none of those is possible, a demo video on an allowed host showing all features | `MOB-VIDEO-LAST-RESORT`, `HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED` |
| Software, Desktop Apps, item 1(a): a GitHub release with an installer or executable (.exe, .deb, .x86_64, .AppImage, .dmg, .msi) | `DESK-BUILD`, `PLAY-ONE-PLATFORM` |
| Software, Desktop Apps, item 1(b): a release to an application host (Microsoft Store, Mac App Store, Homebrew, apt) | `DESK-BUILD` |
| Software, CLIs, item 1(a): a package on a package host (PyPI, crates.io, npm and similar) | `CLI-RELEASE`, `PKG-EXISTS`, `PKG-LINKED`, `CLI-ENTRY` |
| Software, CLIs, item 1(b): an executable build for one or more of Windows, Mac and Linux | `CLI-RELEASE`, `PLAY-ONE-PLATFORM` |
| Software, Libraries, item 1: a package on a package host | `LIB-RELEASE`, `PKG-EXISTS`, `PKG-LINKED` |
| Software, Libraries, item 2: documentation so that others can use it, covering all the functions | `LIB-DOCS` |
| Software, Browser Extensions, item 1: published to the Firefox store, the Chrome store, or both | `EXT-STORE` |
| Software, Browser Extensions, note: with proof that a store review is in progress, a release with a ZIP of the needed files or a CRX plus loading instructions is acceptable meanwhile; the proof and, once approved, the store links belong in the repository | `EXT-PENDING`, `EXT-STORE-LINKS` |
| Software, Bots, item 1: a functional invite link with proper scopes, so users can add the bot to their own servers | `BOT-INVITE` |
| Software, Bots, item 2: an invite link to a test server or channel where the bot can be seen working | `BOT-TEST-SERVER` |
| Software, Bots, note: self-host instructions instead of hosting, only because of external cost, detailed and preferably one script | `BOT-SELFHOST-EXCEPTION` |
| Software, Mods/plugins, item 1: fully published on the platform's mod host (Modrinth, CurseForge, Steam Workshop, VS Code store and similar) | `MOD-PUBLISHED` |
| Software, Mods/plugins, note: a build and loading instructions only if the platform requires a publishing fee | `MOD-FEE-FALLBACK` |
| Software, Docker Images, item 1: published to a Docker image host, usually Docker Hub | `DOCK-PUBLISHED`, `DOCK-DOCKERFILE` |
| Software, Platform-specific/Low-level, item 1: if it can be emulated (such as QEMU), a GitHub release with a built version that runs in the emulator with no extra steps | `LOW-EMU-RELEASE` |
| Software, Platform-specific/Low-level, item 2: with no emulator, a demo video on an allowed host working on the hardware | `GAME-NO-EMU-VIDEO`, `HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED` |
| Software, Platform-specific/Low-level, item 3: special install steps in the README | `INSTALL-STEPS` |
| Software, Contributions, item 1: a link to the contribution or pull request, open or merged | `CONTRIB-LINK` |
| Software, Contributions, item 2 and 2(a): a live link to the project contributed to, to the specific part when applicable | `CONTRIB-LIVE` |
| Software, Contributions, item 3: a description of what the contribution added or changed, in the pull request or prominent in the ship | `CONTRIB-DESC` |
| Software, Self-hosted, item 1: a close to one-click or one-command install, no manual cloning | `SELF-INSTALL-OR-DEMO` |
| Software, Self-hosted, item 2: a publicly hosted demo instance | `SELF-INSTALL-OR-DEMO` |
| Hardware, Note on 3D Models: 3D-model-only ships must be technical in content or in process (made in CAD) | `HW-3D-TECHNICAL` |
| Hardware, Note on 3D Models: Blender is not technical in process; an artistic model made in Blender cannot be submitted | `HW-3D-TECHNICAL`, `HW-CAD-TOOL` |
| Hardware, Note on 3D Models: such a model would fall under art time and its percentage cap | out of scope: time records |
| Hardware, Required Components, row 1: a BOM with every component used and specific part names; always, unless the project is 3D model or print only | `HW-BOM`, `HW-BOM-ALL`, `HW-BOM-SPECIFIC` |
| Hardware, Required Components, row 2: a schematic and all PCB project files when there is a PCB (KiCad: .kicad_pro, .kicad_sch, .kicad_pcb) | `HW-PCB-FILES` |
| Hardware, Required Components, row 3: a wiring diagram when there are electronics but no PCB and schematic, or extra parts not on the PCB | `HW-WIRING` |
| Hardware, Required Components, row 4: 3D models in a modifiable format when there is a 3D-printed part; meshes such as STL need a STEP or similar as well | `HW-CAD-MODIFIABLE` |
| Hardware, Required Components, row 5: firmware when the primary purpose needs it; it can be basic and untested in the design phase | `HW-FIRMWARE` |
| Hosts, Web hosts, disallowed: Streamlit | `HOST-WEB-DISALLOWED` |
| Hosts, Web hosts, disallowed: Render | `HOST-WEB-DISALLOWED` |
| Hosts, Web hosts, disallowed: any platform with a long spin-up (over about 30 seconds), and the reason (an undue burden for reviewers; hard to call it ready if it takes so long to load) | `HOST-WEB-SLOW` |
| Hosts, Web hosts, use instead: Nest, Railway, Vercel | the fix advice of `HOST-WEB-DISALLOWED` and `HOST-WEB-SLOW`; the host list in section 8 |
| Hosts, Demo videos, disallowed: Google Drive | `HOST-VIDEO-DISALLOWED` |
| Hosts, Demo videos, disallowed: uncommon downloadable video formats | `HOST-VIDEO-DISALLOWED` |
| Hosts, Demo videos, use instead: YouTube, Vimeo, an .mp4 on the Hack Club CDN (preferred) or on GitHub | `HOST-VIDEO-PREFERRED` |
| Hosts, CAD, disallowed: Blender (see the note), Tinkercad | `HW-CAD-TOOL`, `HW-3D-TECHNICAL` |
| Hosts, CAD, use instead: Onshape, Fusion (free for students and hobbyists) | the fix advice of `HW-CAD-TOOL` |

### Project Exceptions (E)

| Part of the page | Covered by |
|---|---|
| Intro: some projects cannot be submitted even when they meet the normal requirements | `ELIG-NOT-PAID-WORK`, `ELIG-NOT-SCHOOL`, `ELIG-NOT-EXT-HACKATHON`, `ELIG-FORMAT`, `VERDICT-NOT-ELIGIBLE` |
| Paid Hack Club work cannot be submitted; it applies only to the paid work, and personal projects on unpaid time can be | `ELIG-NOT-PAID-WORK` |
| School Assignments cannot be submitted | `ELIG-NOT-SCHOOL` |
| External Hackathons: a project made for a hackathon that is not Hack Club's cannot be submitted | `ELIG-NOT-EXT-HACKATHON` |
| External Hackathons, caveat 1: a project registered in a YSWS program before the hackathon started can be submitted in full | `ELIG-NOT-EXT-HACKATHON` (the follow-up question records it) |
| External Hackathons, caveat 2: a project continued after the hackathon can submit only the work from the hackathon's end to the submission | `ELIG-NOT-EXT-HACKATHON` records that it applies. Counting that work is out of scope: time records |
| Disallowed Formats: block coding, Scratch included, is in general not eligible | `ELIG-FORMAT` |
| Contact the Quality and Integrity team if you believe you have a case for an exception | the fix advice of `ELIG-FORMAT`; granting exceptions is out of scope: process |

### Duplicate and Updated Submissions (D)

| Part of the page | Covered by |
|---|---|
| Intro: a project can be submitted more than once if it received a meaningful update, such as a revamped portfolio site | `DUP-UPDATE-NEW-WORK`, `DUP-PREVIOUS` |
| What is not allowed: the same work with the same hours approved in more than one program; each record is a distinct block of effort | `DUP-PREVIOUS`, `DUP-JUSTIFIED`, `DUP-SHARED-URL`. The hours are out of scope: time records |
| Attribution: the first program to approve a project gets the credit | out of scope: process (database bookkeeping) |
| Same-program updates, intro: create a new record for the update; it approves only the new work | `DUP-UPDATE-NEW-WORK`. The approved hours are out of scope: time records |
| Same-program updates, item 1: state that this is an update to a project previously submitted to the same program | `DUP-UPDATE-NEW-WORK` |
| Same-program updates, item 2: reference how many hours were previously approved | out of scope: time records |
| Same-program updates, item 3: describe what the update consists of | `DUP-UPDATE-NEW-WORK` |
| Same-program updates, item 4: approve only the hours for the new work | `DUP-UPDATE-NEW-WORK` (new work only). The hours are out of scope: time records |
| Same-program updates, example wording (a multiplayer mode and 3 new levels) | illustration of `DUP-UPDATE-NEW-WORK`; the hour counts are out of scope: time records |
| Cross-program updates: a new record, only the new work, not hours already approved elsewhere | `DUP-UPDATE-NEW-WORK`, `DUP-PREVIOUS`. The hours are out of scope: time records |

### Spot-Checks (C)

| Part of the page | Covered by |
|---|---|
| Verdict 1: Accepted, no changes, stays in the database | `VERDICT-READY` |
| Verdict 2: Needs Changes, with a penalty; not eligible in its current state but can be resubmitted after changes | `VERDICT-CHANGES`. The penalty is out of scope: money |
| Verdict 3: Rejected, with a penalty; cannot qualify even with changes and should not be resubmitted | `VERDICT-NOT-ELIGIBLE`. The penalty is out of scope: money |
| "Reasons include, but are not limited to" the fifteen below | the fifteen rows below; reasons not listed are by definition not in the pages |
| Criterion 1 (rejected): a duplicate that is not a team project, an update or an approved cross-program submission | `DUP-SHARED-URL`, `DUP-PREVIOUS`, `DUP-JUSTIFIED`, `VERDICT-NOT-ELIGIBLE` |
| Criterion 2 (rejected): the result of deliberate deception, such as fabricated time data or skirting program rules | out of scope: judging people (and time records) |
| Criterion 3 (rejected): copied from another source: a tutorial with no changes, stolen code, a previous project with little or no change | `ELIG-ORIGINAL`, `README-NOT-TEMPLATE`, `VERDICT-NOT-ELIGIBLE` |
| Criterion 4 (rejected): made for a school assignment | `ELIG-NOT-SCHOOL`, `VERDICT-NOT-ELIGIBLE` |
| Criterion 5 (rejected): built as part of paid work for Hack Club (personal projects on unpaid time do not count) | `ELIG-NOT-PAID-WORK`, `VERDICT-NOT-ELIGIBLE` |
| Criterion 6 (needs changes): does not work as described, for example the description claims Google sign-in but the login offers none | `PLAY-WORKS`, `DESC-MATCHES`, `PLAY-REACHABLE` |
| Criterion 7 (needs changes): does not match the reviewer's justification (hours, features, time-tracker project) | `DESC-MATCHES` covers the feature part (description against project). The reviewer's justification, the hours and the time-tracker project are out of scope: time records |
| Criterion 8 (needs changes): one or more required fields are missing or blank | `FIELD-CODE-URL`, `FIELD-PLAY-URL`, `FIELD-SHOT`, `FIELD-DESC`. The personal and time fields are out of scope: personal details, time records |
| Criterion 9 (needs changes): the screenshot does not represent the project | `SHOT-REPRESENTS`, `SHOT-IMAGE-TYPE`, `SHOT-STATIC`, `SHOT-LOADS`, `SHOT-SIZE`, `SHOT-STABLE` |
| Criterion 10 (needs changes): the Playable URL is broken or cannot be publicly experienced | `PLAY-URL-VALID`, `PLAY-NOT-LOCAL`, `PLAY-PUBLIC`, `PLAY-REACHABLE`, `PLAY-FORM`, `PLAY-NOT-SOURCE-RELEASE`, `PLAY-NOT-VIDEO`, `PLAY-NO-BUILD`, `HOST-WEB-DISALLOWED`, `HOST-WEB-SLOW`, `HOST-WEB-EPHEMERAL`, `HOST-NOTEBOOK` and the rules of section 7 |
| Criterion 11 (needs changes): the Code URL is broken or not public | `CODE-URL-VALID`, `CODE-HOST`, `CODE-PUBLIC`, `CODE-NOT-EMPTY`, `CODE-FULL`, `README-PRESENT`, `HIST-MULTI`, `LIC-OPEN` |
| Criterion 12 (needs changes): the project is not reproducible | `REPRO-MINIMAL`, `REPRO-DEPS`, `REPRO-ENV`, `README-WHAT`, `README-SETUP`, `README-RUN`, `README-NOT-TEMPLATE`, `README-SUBSTANCE`, `PLAY-NO-TECH`, `PLAY-SETUP-TIME`, `GAME-HOWTO`, `INSTALL-STEPS` and the hardware rules `HW-BOM`, `HW-BOM-ALL`, `HW-BOM-SPECIFIC`, `HW-PCB-FILES`, `HW-WIRING`, `HW-CAD-MODIFIABLE`, `HW-FIRMWARE`, `HW-README-BUILD`, `HW-COMPLETE` |
| Criterion 13 (needs changes): a legitimate duplicate whose reasoning is missing from the reviewer's justification | `DUP-JUSTIFIED` (the reason must be written down) |
| Criterion 14 (needs changes): the reviewer's justification is incomplete or does not support the hours | out of scope: time records (it is about a reviewer's internal note) |
| Criterion 15 (needs changes): the required evidence, such as time-tracker projects, cannot be found from the information given | out of scope: time records |
| Disputing verdicts, intro and item 1: prove with evidence that the criteria were not met (example: a dark-mode screenshot that looks different but does match) | `REPORT-EVIDENCE`, `SHOT-REPRESENTS` |
| Disputing verdicts, item 2: an excuse after submission does not count; the issue should have been resolved before submission | out of scope: process. This is the reason shipshape exists: it finds the issue before submission |
| Resubmitting: a Needs Changes project is removed from the database and can be resubmitted after the changes; a Rejected project is not, unless a spot-checker allows it | `VERDICT-CHANGES`, `VERDICT-NOT-ELIGIBLE`, `REPORT-COMMENT`. Clicking the submit automation again is out of scope: process |

### Override Hours Spent (H1) and Override Hours Spent Justification (H2)

Both pages are about hours: how many are approved, how a reviewer reduces them, and how a reviewer writes down the evidence. **Time records are out of scope**, so almost every row says so. The few rows that touch repository facts, the originality of a project or the standard of evidence are mapped to the neutral rules that serve them.

| Part of the page | Covered by |
|---|---|
| H1, intro: the field records the approved hours; the author is responsible for their accuracy; they represent genuine effort and reviewers may reduce them | out of scope: time records |
| H1, Project Updates: submit only the hours since the last update | `DUP-UPDATE-NEW-WORK` covers "only the new work". The hours are out of scope: time records |
| H1, Default to Deflation: when in doubt, reduce aggressively; benefit of the doubt on intent, not on the number | out of scope: time records |
| H1, Outright rejection for deliberate deception, intro: such submissions get no record at all | out of scope: judging people |
| H1, example: time data that was clearly fabricated | out of scope: time records |
| H1, example: a project copied from another source and submitted as original | `ELIG-ORIGINAL` (neutral evidence and a question), `VERDICT-NOT-ELIGIBLE` |
| H1, example: a commit history manufactured after the fact | out of scope: judging people. `HIST-STORY` shows neutral facts (first-commit share, author and committer dates) and asks a reviewer |
| H1, example: any deliberate attempt to deceive the review | out of scope: judging people |
| H1, Reason 1, inflated hours: hours must fit the complexity and scope; beginners are not penalised | out of scope: time records |
| H1, Reason 1, sign: the repository lacks commits showing incremental progress | `HIST-MULTI`, `HIST-SPREAD`, `HIST-STORY`, `HIST-SIGNIFICANT` (neutral facts only) |
| H1, Reason 1, sign: time-tracker data with suspicious patterns | out of scope: time records |
| H1, Reason 1, sign: complexity does not match the hours claimed; when the signs converge, reduce the hours | out of scope: time records and judging people |
| H1, Reason 2, AI-generated code: AI tools are permitted; the question is genuine effort and learning | out of scope: AI authorship |
| H1, Reason 2: a project generated in a single prompt with no iteration, testing or refinement is not eligible | out of scope: judging people and AI authorship. A reviewer sees `HIST-STORY` and `README-NOT-TEMPLATE` as neutral facts |
| H1, Reason 2: when in doubt, reduce to what the reviewer is confident about | out of scope: time records |
| H1, Reason 2: a program may set stricter AI usage criteria, never more relaxed | out of scope: program rules |
| H1, AI coding time-tracker reduction (to at most one third) and its worked example | out of scope: time records |
| H1, Art and Asset Creation: counts toward the hours when part of the core project; at most 30 percent of the total | out of scope: time records |
| H2, intro: a person who was not involved should be able to read the justification, follow the links and reach the same conclusion; it must be specific and verifiable | `REPORT-EVIDENCE` applies the same standard to shipshape's own report. The justification itself is out of scope: process |
| H2, intro: the field is internal, not shown to the submitter, and holds no encouragement | `REPORT-COMMENT` is a separate message to the submitter. The internal field is out of scope: process |
| H2, intro: several form fields are combined into this field in the database | out of scope: process |
| H2, For smaller programs using the form directly: fill the justification fields that apply | out of scope: process |
| H2, For larger programs with custom review flows: a filled-in template overrides the individual fields | out of scope: process |
| H2, field table: time-tracker project names and date ranges | out of scope: time records |
| H2, field table: the submitter's time-tracker ID | out of scope: time records and personal details |
| H2, field table: timelapse links, with a note on how much of each was on task | out of scope: time records |
| H2, field table: specific technical features that justify the hours | out of scope: time records |
| H2, field table: the deflation justification | out of scope: time records |
| H2, field table: the alternate tracking method | out of scope: time records |
| H2, field table: additional justification | out of scope: process |
| H2, time-tracker project names and date ranges: the format and example | out of scope: time records |
| H2, specific technical features: be as specific as possible, not a list of languages; the table of good and bad examples for a game, a web app, a hardware project and a beginner site | out of scope: time records. The same idea (a specific description) is `DESC-CLEAR` for the submission description |
| H2, alternate tracking method: say what method was used and why the number can be trusted | out of scope: time records |
| H2, deflation justification: the number reduced to and why; the three examples and the footnote | out of scope: time records |
| H2, additional justification, intro and quality: a project with suspicious characteristics needs more information | out of scope: process |
| H2, additional justification, characteristic: very few significant commits for the hours | `HIST-MULTI`, `HIST-SIGNIFICANT`, `HIST-STORY` show the neutral commit facts. Comparing them with hours is out of scope: time records |
| H2, additional justification, characteristic: time-tracker patterns that look fabricated | out of scope: time records |
| H2, additional justification, characteristic: a high share of AI-written code compared with hours and significant commits | out of scope: AI authorship |
| H2, additional justification: a project submitted with suspicious characteristics and no justification may be penalised | out of scope: money |
| H2, additional justification, examples: the submitter's experience with evidence; why experience matches the technical features | out of scope: judging people |
| H2, What does not pass: four examples of insufficient justifications (a bare "checks out", "looks solid", a bare project name, "good job") | out of scope: process. `REPORT-EVIDENCE` requires that shipshape's results never be this vague |

### Essay on the Quality and Integrity process (Q)

| Part of the page | Covered by |
|---|---|
| Reviewers decide whether projects are real submissions and whether the logged hours match the project | out of scope: time records and judging people. The checkable parts are the rules above |
| The written rules are published and every ship in the database has to clear them | the whole catalogue; it is the reason for the coverage table |
| A random sample of the database is spot-checked and hours that should not be there are removed | `VERDICT-READY`, `VERDICT-CHANGES`, `VERDICT-NOT-ELIGIBLE` mirror the outcomes. The sampling is out of scope: process |
| The approving program is charged for each removed hour and can earn part of it back | out of scope: money |

### Rules that no page of the guidelines requires

These come from a program's public guide or are shipshape's own. They are recommended or informational and can never fail a project.

| Rule | Where it comes from |
|---|---|
| `README-IMAGE` | Hack Club's per-program README guides (G1, G2): a README with an image is easier to judge |
| `README-DEMO-LINK` | The same guides (G1): repeat the demo link near the top of the README |
| `LIC-CREDIT` | A program guide (G2): follow the license of work you build on and credit it |
| `HW-BOM-DETAILS` | Program guides for hardware (G3, G4): a BOM with quantities, prices and buy links |
| `VERDICT-OPEN` | shipshape: the honest state when a required rule still needs a person or could not be read |

## 18. Assumptions

Choices made where the guidelines leave room. Each can be changed in the catalogue data, and the owner of the guidelines has the last word.

1. **One commit always fails** `HIST-MULTI`, whatever the project claims, because shipshape does not know the effort (time records are out of scope). The guidelines call a single commit unacceptable for projects that claim significant effort.
2. **"Several" commits** means 5 or more for a pass and 2 to 4 for a warning. These numbers are shipshape's own.
3. **A GIF with one frame** is a warning, not a failure, because the guidelines give GIF as their example of an animated image.
4. **README-TECH is recommended** because the guidelines use "should" for it and nowhere make it a reason for changes. The what, set-up and run parts are required.
5. **For hardware** the guidelines set no form for the Playable URL, so shipshape accepts a repository, a hosted page or a video and applies only the universal URL rules.
6. **Where a program's own guide disagrees** with the universal guidelines (it rejects a host the guidelines suggest, or accepts a CAD tool the guidelines disallow), shipshape follows the universal guidelines and says so in the evidence. Program rule packs are milestone 2.
7. **A private repository and a wrong name look the same** to an anonymous caller of the GitHub API (both are 404), so `CODE-PUBLIC` fails both and the advice names both.
8. **A rule shipshape cannot read** is never a pass. In the browser many third-party pages cannot be read; those rules show `review` with the reason, and the CLI decides them.
9. **Lists of hosts, file types and template fingerprints** are data and will be incomplete. A missing entry makes a rule more lenient, never stricter, except where a list marks a host as not allowed.
10. **The assisted questions never accuse.** They are written so that "yes" is the good answer, and the evidence shown with them is neutral.
11. **A warning never blocks "ready".** Several required rules can only be borderline (three commits, a README of 40 words, a leftover line of starter text). That is `warn`: it is listed with the suggestions and does not change the verdict, at either level. Only `fail` stops a project from being ready; a `review` stops it only on a required rule.
12. **A person's answer** settles an assisted rule, except where the data already showed it is not met (a missing submodule, a disallowed format): data that decided wins over an answer. An answer to an automated rule is ignored. "Not sure" leaves the rule on `review`.
13. **Unknown project type.** When shipshape cannot tell what kind of project it is and the person has not said, only the rules written for every project and for software in general run; the others are `na` with "project type not known yet", and the verdict stays `undecided` until a type is chosen.

