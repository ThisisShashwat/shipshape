# Changelog

What changed in each release of shipshape, for makers and reviewers. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the versions are the tags of the [releases page](https://github.com/ThisisShashwat/shipshape/releases): the GitHub Action runs the release it is used at, so `@v0.5.0` gets everything below it.

## [Unreleased]

## [0.6.0] - 2026-12-16

### Added

- **The Check page says what changed since your last check of the same project.** Fix the README, press Check again, and under the verdict a short block says which rules now pass, which now fail or warn, which changed in another way, how many are the same and how the verdict moved, since the time of your last check. The browser keeps, for each of your last 30 projects, only the time, the verdict and the status of each rule (never the report), and the answers you give between two checks are not counted as changes. The first check of a project shows nothing, and the block is not printed.
- **`shipshape check --compare before.json` says what a fix changed.** Save a report with `--json`, fix the project, check again with `--compare` and the file: before the report, on standard error, it lists the rules that now pass, the rules that now fail or warn, the others that changed, how many are the same and how the verdict moved. The report on standard output and the exit code are the new check's alone, so `--json > after.json` still holds one report. A file that is not a report, is of another version or is of another project is refused in one sentence, before anything is fetched.
- **The Queue's table can be saved as a CSV file.** "Download the table as CSV" on the Queue page writes the rows as they are shown, in the order shown and with the filter applied: the row number, the Code URL, the verdict and the counts of failed rules, warnings, questions waiting and rules the browser could not read, under the same column names as the first columns of the command line's `summary.csv`. A row that is not checked yet has only its number and Code URL, and a Code URL that a spreadsheet would run as a formula gets a quote in front of it.
- **The Queue's review comments can be saved in one file.** "Download the comments" on the Queue page writes the comment drafted for each row as one Markdown file, `shipshape-queue-comments.md`: a heading for each row with its number and Code URL, its verdict, and the same comment the Check page copies, with the answers you gave applied. The rows shown are written in the order shown. A row that was not checked in this visit (a table kept from an earlier visit has verdicts but not the facts to write a comment from) is listed as not checked, with no verdict or comment made up for it; when none of the rows shown was checked in this visit, no file is written and the page says why.

### Changed

- **The web app downloads 1.7 kB less before its first check.** The code that reads a library's entry files and the code that reads a hardware project's files are now fetched only when a library or a hardware project is checked, so the file every check downloads went from 127.9 to 126.2 kB (gzipped). Nothing about a result changes.

### Fixed

- **A bill of materials named for its project is found.** `HW-BOM` looked for a file whose name starts with `bom` or `bill of materials`, so `Vortex Bill of Materials.csv` or `MacroPad_BOM.csv` was "no BOM file" (a required rule failed, though the hardware programs' own rules found the file). `bom` or `bill of materials` as a separate word after the project's name now counts, with the same reading of what the file holds.
- **An EasyEDA Pro 2 project is read as an editable PCB project.** The current EasyEDA Pro saves its project as `.eprj2` and its export as `.epro2`, which `HW-PCB-FILES` did not know, so a project with its Gerbers and an `.eprj2` was failed for having "Gerber files but not the editable PCB project", and `HW-WIRING` and `HW-COMPLETE` failed with it. Both extensions now count, as `.eprj` and `.epro` always did; they also show that a repository is hardware.
- **A Mac app with a website folder is no longer taken for a web app.** A Swift project whose repository holds its marketing site (a Next.js or Astro site in `site/`, `website/`, `www/`, `landing/` or `web/`) was typed a web app by the site's framework, and so asked for a live demo and the web app's other required rules. That folder no longer counts for a project that is mostly Swift and has no `package.json` of its own at the top: it is typed by what the README says (a menu bar app or a Mac app is a desktop app) or left for you to choose.
- **A README link to the license written from the repository root is read too.** `[License](/LICENSE)` is how many hardware READMEs point at their license, and GitHub shows it as the file at the root of the repository. When there was no license file, the warning on `LIC-PRESENT` did not mention that link, only that the repository has no license; it now says, as for `[License](LICENSE)`, that the link leads nowhere and names the file.

- **A rule that looks for English words can be answered for a README in another language.** `README-SETUP`, `README-RUN`, `README-TECH`, `README-WHAT`, `GAME-HOWTO` and `MOB-SIDELOAD-STEPS`, `PROG-FABRICATE-4` ("The README has a bill of materials") and the Horizons rules that read README words used to say "cannot tell, please read it" for a README that is not in English and give no way to say what was read, so the verdict stayed "undecided" for good and a maker with a Portuguese, Spanish or Chinese README could never see "ready". They now ask "Reading the README yourself, does the project meet this rule: ..." with the rule's own title, and the answer (the buttons, `y`, `n`, `u` and `a`, `check --ask`, or the answers file) settles the rule like any other question: yes meets it, no fails it (or warns, for a recommended rule) with the rule's advice. A rule of your own pack that reads README words gets the same question with nothing to write. A README with a heading that could be the thing still gets the more specific question that names the heading. The JSON report gains an optional `asks` on a result (the question it carries); `schemaVersion` stays 1.

## [0.5.0] - 2026-12-13

### Added

- **Rules for three more programs.** `--program boba` (Boba Drops: HTML and CSS only, no script files, a stylesheet, a picture, GitHub Pages), `--program swirl` (Swirl: HTML, CSS and JavaScript only, no frameworks, no server or database, a stylesheet, a picture, a favicon) and `--program flavorless` (no stylesheet files, HTML and JavaScript only) join the six programs that already had rules. They are in the program choice of the web app, on the Rules page and in `shipshape programs`, each rule with the sentence of the program's page it comes from, and the six earlier programs' pages were read again and had not changed.
- **Each program's pack says whether the program is still running.** `shipshape programs` (its text and its JSON) and the Rules page now show, for every program, what Hack Club's list of programs said of it and the day shipshape read the list: "ended, as of 2026-12-13". The packs of Macondo, Horizons and Polygon, which the list gives as ended, stay: late reviews, resubmissions and a maker's own copy of a project still use them. A pack file may carry the same two fields (`status`, `statusObserved`); they are optional.
- **Rules for the Fabricate hardware program.** `--program fabricate` checks what the program's submitting page asks of a repository: a bill of materials as a `.csv`, a `.STEP` file of the 3D model, the Gerber files beside a KiCad board, a README heading for the bill of materials and at least one picture in the README. The page is drawn by script, so the pack was written from its rendered text.
- **Rules for the Fallen and Torque hardware programs.** `--program fallen` (a `.STEP` file and the source file of the CAD assembly, the Gerber files beside a KiCad board, a `.csv` bill of materials and a picture in the README, all recommendations as the page words them) and `--program torque` (a `.STEP` file, the Gerber files beside a KiCad board and a `.csv` bill of materials are required; a picture in the README is recommended). Both are in the program choice of the web app, on the Rules page and in `shipshape programs`.
- **A question that a program's rule raises can be answered.** When a rule of Fabricate, Torque or Fallen finds no file of the name its page asks for but finds one that may be the thing (`parts.csv`, a zipped STEP file, a README heading for the parts list), it asks whether that is the thing. You can now answer it, as you answer the other questions: in the web app with the buttons or the keys `y`, `n`, `u` and `a` in the program's section, on the command line with `check --ask` (the program's questions come after the others), or in the `--answers` file under the rule's id (`"PROG-FABRICATE-1": "yes"`). Yes meets the rule, no fails it (the advice stays), not sure leaves it open, and the verdict follows. The JSON report carries the question as `asks` beside the `answer`.

### Fixed

- A license file that is only a Creative Commons notice ("This work is licensed under CC BY-SA 4.0", or the sentence of the deed) is read by its terms instead of being left as a text with no plain sentence about using or changing the code. GitHub names a license from its legal text, so a hardware repository with only the notice that the Creative Commons chooser hands out had no named license: attribution and attribution-sharealike now pass, a non-commercial term warns as a ban on commercial use, and a no-derivatives term fails as a ban on changes.
- A required rule of the Fabricate and Torque packs (and the same recommended rule of Fallen) no longer fails a project that has what the page asks for under another name. The pages ask for "a BOM, in CSV format", "a .STEP file" and the board's Gerber files and name no file, so `parts.csv`, a zipped or compressed STEP file, a zip named `board.zip` or a README that keeps its parts list under a Parts or Components heading now gives "needs a person": the report names the file or heading it found, asks whether it is the thing, and keeps the advice. A project with nothing that could be the thing still fails; a required rule left as a question leaves the verdict "undecided", never "needs changes". The zips KiCad keeps of a project at every save (`<project>-backups/`) are no longer taken for the board's output. See "Rules that read a name" in `docs/programs.md`, which also lists why the other required rules of the twelve packs have no such question.
- A README in another language, with a heading for its parts list, is now asked about instead of left for a person to read: the Fabricate rule for a bill of materials in the README looks for the words BOM and bill of materials, so for a README written in German or Spanish it said it could not tell and gave no question to answer, even when the README had a heading such as "Stückliste" or "Lista de materiales" in view. It now names that heading and asks whether the list of parts is under it, as it does for an English README. When a program's rule asks whether something under another name is the thing, the evidence no longer lists the README's headings twice.
- A file saved as UTF-16 is now read as text. PowerShell's `pip freeze > requirements.txt` and a spreadsheet saved as Unicode text write UTF-16, and read as UTF-8 every letter was followed by an invisible character, so no package, word or row was found in the file: 3 of 100 real `requirements.txt` files were read as declaring nothing, which hid the packages from the rules that read them (the program packs' lists of frameworks, servers and databases among them).
- A license text that grants "any purpose, commercial or non-commercial" (the Unlicense says it, and so do other permissive texts) is no longer read as a ban on commercial use.
- On a host that names no licenses (Codeberg), the standard Apache-2.0 and GNU GPL version 2 texts are no longer left as "no plain sentence" or read as a ban: the Apache text says "do not modify the License" about its NOTICE file, and GPL 2 says "allowed only for noncommercial distribution" about one way of offering the source.

## [0.4.0] - 2026-12-13

### Added

- **The links a reviewer clicks are now opened for you.** "A mobile app has a demo in an accepted form" used to ask whether a store or beta link was live and open; it now looks, where the service lets it. The command line asks TestFlight (a beta that invites you to join passes; one that takes no new testers, or a code that does not exist, fails, saying what the page said), Google Play (a listed app passes, a package it answers 404 for fails) and Apple's public lookup (an app the store lists passes; one it does not list in the store the link names fails). The web app asks Apple's lookup, the only one of the three a browser may read; for TestFlight and Google Play it asks you and says why it could not read them. An App Store link with no country that the US store does not list stays a question, since the app may be listed in another store, and a Play test link, which sends everyone to a sign-in page, stays a question everywhere.
- **A Chrome Web Store listing, a Steam Workshop item and a Roblox game are opened too, on the command line.** "A browser extension is published in a public store" passes for a listing that shows the extension's name and fails for an id the store has no listing for; "A mod or plugin is published on its platform's mod host" does the same for a Steam Workshop item (Steam refuses a client that asks more than about twenty pages a minute, and then the question stays); and "A Roblox game is published" fails for a place Roblox does not have and, for a game whose page opens, asks only the part a page cannot say (all ages, or 16+ with a demo video). A browser may read none of these pages, so the web app asks, saying why. CurseForge needs an API key and stays a question.
- **A bot's test server invite is checked with Discord.** "A bot has an invite to a test server or channel" asks Discord's public invite endpoint about up to three invites among the README, the description and the Playable URL, in the web app and on the command line: when every invite is expired or unknown the rule fails; a live invite narrows the question to whether the bot works on that server, and shows the date the invite ends if it has one.

### Fixed

- A Discord invite written `discord.gg/invite/<code>` is read as its code (it was read as the word "invite").
- A README that names the database or the engine of its project is no longer told it never names its language: a SQL Server project that says "SQL Server", "T-SQL" or "SSMS", a PostgreSQL project that says "PostgreSQL", "psql" or "Supabase", a LÖVE game that says "LÖVE" or "Love2D" (GitHub calls them TSQL, PLpgSQL and Lua), a Verilog, SystemVerilog or VHDL design that says "Vivado", "Quartus", "Verilator" or "GHDL", a Pascal program that says "Delphi" or "Lazarus" and an AutoHotkey script that says "AHK" now count as naming their technology.
- A Mac app with an Xcode project is no longer taken for a phone app and asked for an APK, an IPA or a store link. A project whose README presents a Mac program (a menu bar app, a macOS app, a disk image, notarisation, "for macOS") and names no phone platform (iOS, iPhone, iPad, TestFlight, Android) is no longer read as a phone app, and a Swift one that calls itself a menu bar app, a Mac app or a native macOS app is recognised as a desktop app, so it is asked for an installer and the set-up that a desktop app needs. A README that also names a phone platform keeps the phone app, and so does one that says nothing about the platform.
- A Swift, Rust, C# or C++ project is no longer taken for a web app or a browser game because a manifest says "next" or "three" in a comment or a description: names that only npm has (Next.js, three.js and the like) are looked for in `package.json` files only, and a JSON file that is not a `package.json` (a `manifest.json` that lists sounds) gives no package names.
- The size of the executables is stated right: the Windows one is about 100 MB, the macOS and Linux ones about 150 MB (the 0.3.0 notes say about 100 MB each).
- A desktop app, a game for download or a plugin whose README opens with a Download button (or has a section named for its packages) is no longer told it has no set-up: a link to an installer of its own releases (`.exe`, `.msi`, `.dmg`, `.pkg`, `.AppImage`) counts as the set-up wherever it sits, as a link under a "Download" heading already did. Whether the README says how to open the program is still a warning, and a README in another language is asked about instead.
- A program whose README links an installer or app build from its own releases (`.exe`, `.msi`, `.dmg`, `.pkg` or `.AppImage` on `github.com/<you>/<repo>/releases/download/...` or `.../releases/latest/download/...`) is now recognised as a desktop app, so it is asked for the installer and the set-up that a desktop app needs. A repository that holds only a README and a download, and a Swift or C# program that no other file gives away, used to get no type or a wrong one (a Mac menu-bar app got none, a Windows soundboard was read as a bot).

## [0.3.0] - 2026-12-13

### Added

- **A pack file for the GitHub Action.** The Action takes a `program-file` input, the path of a program pack file in your repository, in place of `program`, so a program can check its makers' repositories against its own rules in the job. The job needs an `actions/checkout` step before it, so the file is there.
- **Your packs on the Rules page.** The packs you made on the Packs page are listed on the Rules page under "Your packs", counted and searched with the other rules.
- **itch.io games in the web app.** A browser may not read an itch.io page, but it may read itch.io's public data for a game, so the web app asks for that: "The Playable URL loads" passes for a game that exists and fails, naming which part is wrong, for a game or a creator that does not (a misspelt name is the commonest mistake). Whether the game plays in the browser or offers downloads is on the page, so those rules still say to run the command line. What a browser may read of itch.io, Modrinth, the Chrome Web Store and the package registries is measured and written down in the architecture document.
- **Executables of the command line tool.** From this release on, the releases page also holds `shipshape-windows-x64.exe`, `shipshape-macos-arm64` and `shipshape-linux-x64` (about 100 MB each: they carry Node) with a `.sha256` file for each, so the command line tool runs on a machine that has no Node. Each is built and tried on a machine of its own system when the release is made, and none is signed by a company: the README says how to open them past the warning each system gives. `shipshape.mjs` and the GitHub Action are unchanged.

### Fixed

- A queue of itch.io games in the web app no longer loses some of its games' data. itch.io refuses a client that asks too fast (about one request in ten in a long queue) and a browser cannot read the refusal, so the web app now sends itch.io three requests at once, which is what one check needs, and then one a second. A single check is as fast as before; a queue of sixty games takes about three minutes.
- A README that says "Terraform" or "OpenTofu", or shows code fenced as `terraform` or `tf`, names the technology of an HCL project: Terraform projects were told their README never named HCL, which is the language and not what anyone writes.
- A Qt desktop application built with qmake, which has no `CMakeLists.txt`, is recognised as a desktop app by its Qt Designer forms and resource files (`.ui`, `.qrc`) instead of getting no type at all.
- A README that says "a virtual env", "the filter env" of a synthesizer or `$env:PORT` is no longer told it mentions a `.env` file, and warned that it has no `.env.example`: only `.env`, "env vars", "env file" and the like are settings. The setup-time question on the web app and the command line uses the same reading.
- A README that says "built in Rust and TypeScript" (or "built in pure Flutter", "built in Godot 4") names its technology, as "built with" and "written in" already did. "Built in public" and a table column headed "Built in" are not tools.
- When npm, PyPI, crates.io, Firefox Add-ons or Modrinth cannot be reached from your browser, the web app now says the request failed (offline, or blocked) instead of "this browser is not allowed to read that page": all five allow any site to read them.
- Editing or deleting the program pack you chose updates the rows of the Queue read in this visit at once, as it already did the Check page.
- A README that says "SvelteKit", or "It uses sveltekit and nodejs", names the technology of a Svelte project, and a README whose section titles are pictures in HTML (`<h2><img alt="Installation"></h2>`) has its sections found by the pictures' alt text.

## [0.2.0] - 2026-12-13

### Added

- **Check an update.** Give the date of the earlier submission (a field on the Check page, `--previous` on the command line, a column in a batch file) and shipshape lists the commits and files changed since that day, as the evidence for whether an update holds new work. A new rule also looks at the files of the newest commits, so a project whose recent history is only a README and tiny edits says so.
- **GitLab and Codeberg.** The Code URL can be a project on GitLab or Codeberg as well as GitHub, and it goes through the same rules.
- **A starting README.** When a README rule fails, `--fix-readme` on the command line and "Copy a starting README" in the web app write one with your project's name, languages, packages and commands filled in and a [placeholder] for what only you can say. A hardware project also gets a bill of materials table to fill in. It never writes a claim about what your project does.
- **Program rules of your own.** A program with no built-in rules can have a pack you make: the new Packs page of the web app (a form to build one from the kinds of test shipshape has, kept in your browser, exported and imported as a file), or a JSON file you write by hand and give to `check` or `batch` with `--program-file`.
- **Questions on the command line.** `check --ask` puts the questions only a person can answer to you in the terminal and keeps your answers in the `--answers` file. The Check page can download the answers you gave as that same file.
- **Share a check.** The Check page copies a link that opens with the form already filled in, so a reviewer can hand a submission to a colleague. The GitHub Action's job summary starts with such a link for your repository.
- **Print the report.** "Print or save as PDF" prints the report alone, in dark ink on white from either theme.
- **Two hints.** A report says how to set the project type when the detected one could be wrong, and a check repeated within a minute says GitHub may still be showing the project as it was a moment ago.

### Changed

- The Queue, Rules, Settings and Packs pages load when you open them, so the first page opens faster.
- A check without a GitHub token makes fewer requests (about 11 to 16 where it made 16 to 19), so a queue gets further before GitHub's limit.
- Home Assistant add-ons are recognised as self-hosted software, a Flutter desktop app as a desktop app, R packages and Deno or JSR packages as libraries.

### Fixed

Real projects checked by hand turned up many findings that were wrong, and each cause was fixed:

- A README that ends its set-up steps by starting the project, or that says nothing needs installing, no longer fails to say how to set it up or run it.
- Commands are read where READMEs write them: after a colon, in a paragraph of their own, or in the text. Test, lint and machine-access commands are not counted as the project's own.
- The language of a project is named by what its README says for Go, Shell, C, C++, C#, R, V, Dart, Solidity, Common Lisp, Jupyter and Docker projects, and by the engine or framework it names.
- A table of badges at the top of a README (`Documentation` or `Build status` beside their badges) is not read as the README's opening paragraph, and `gleam add` counts as a set-up command. When no section shows the set-up steps, the finding names the section about doing something, not the list of requirements.
- Editing or deleting the program pack you chose, on the Packs page, updates the verdict on the Check page at once.
- A starter's text is not counted as your own words, and a named license file or a Mozilla, Eclipse or CC0 license text is read correctly.
- Test data folders are not a bill of materials, a language model's token is not a credential, and a Codeberg project is not told it has no license when its answer has no such field.

## [0.1.0] - 2026-12-12

The first release.

- **The web app:** check one project and read the verdict, every result that applies with its evidence and how to fix it, and a review comment to paste. Answer the questions only a person can answer with buttons or keys, check a whole queue from pasted rows or a CSV file, and keep a GitHub token only in your browser.
- **The command line:** `check`, `batch` (a queue from a CSV file, with `--resume`), `rules` and `programs`, with a report as text, Markdown or JSON, and exit codes for each verdict.
- **The rules:** over a hundred, each with its source in Hack Club's public YSWS project submission guidelines, and a coverage table mapping every section of the guidelines to them. Project type is worked out from the repository and the Playable URL, and can be set by hand.
- **Program rules:** six programs with rules of their own, chosen with `--program` or the program choice in the web app.
- **Bills of materials** for hardware projects are read from Markdown, CSV and spreadsheet files, in English, Spanish, Portuguese, French, German and Italian.
- **The GitHub Action** checks your repository on every push, writes the report to the job summary and fails the job when a required rule is not met.
- shipshape checks its own repository in its tests.

[Unreleased]: https://github.com/ThisisShashwat/shipshape/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/ThisisShashwat/shipshape/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/ThisisShashwat/shipshape/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/ThisisShashwat/shipshape/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/ThisisShashwat/shipshape/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/ThisisShashwat/shipshape/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/ThisisShashwat/shipshape/releases/tag/v0.1.0
