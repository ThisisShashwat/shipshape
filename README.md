# shipshape

**Is your project ready to ship?** shipshape checks a project against Hack Club's You Ship, We Ship (YSWS) ship requirements the way a reviewer does, then tells you what passes, what does not, the evidence it found, and how to fix each gap.

**Try it:** https://thisisshashwat.github.io/shipshape/

![The Check page after checking an example project: the verdict "Needs changes" with the counts of what failed, passed and waits for a person, then the first results with the evidence and how to fix each one](docs/screenshot.png)

The picture is the web app checking a recorded example project (`npm run build`, then `node scripts/take-screenshot.ts` retakes it).

## Who it is for

- **Makers** who are about to submit a project. Run it first, so you fix the README, the demo link or the release before a reviewer sends the project back.
- **Reviewers** who check submissions. The mechanical checks take seconds, your time goes to the judgement calls, and the feedback comment is drafted for you. Paste one project or a whole queue.

## What it does

Give it a project's **Code URL** and **Playable URL**, and optionally the screenshot and the description. shipshape:

1. works out what kind of project it is (a web app, a game, a CLI, a library, a browser extension, a bot, a mod, a mobile or desktop app, a Docker image, hardware, a pull request and so on), and lets you correct it;
2. applies every requirement from Hack Club's public [YSWS project submission guidelines](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/ysws-project-submission-guidelines) that fits that kind of project;
3. reports each rule as **pass**, **fail**, **warn** or **needs a human look**, with the evidence it found (links and numbers you can follow) and advice on how to fix it;
4. ends with an overall verdict (**ready**, **needs changes**, **not eligible**, or **undecided** while questions are open) and a kind, specific review comment you can paste.

Some rules are decided by data: the repository is public, the README says how to run it, a release carries a build, the host is not one the guidelines rule out. Others need judgement, such as "does the screenshot show the real project?". For those shipshape shows the evidence and asks you one yes or no question. Nothing is silently skipped.

Where a service will say, shipshape also opens the link a reviewer would click. A mobile app's Play Store, App Store or TestFlight link, a browser extension's Chrome Web Store listing, a mod's Steam Workshop page, a Roblox game's page and the Discord invites of a bot are looked up: a beta that takes no new testers, an app, extension, item or game a service does not have and an invite that has expired fail, saying what the service answered. The command line asks them all; a browser may read only Apple's public lookup and Discord's public invite endpoint, so in the web app the other links stay a question that says why they could not be read.

The full list is in [docs/ship-requirements.md](docs/ship-requirements.md): over a hundred rules, each with its source in the guidelines, and a coverage table that maps every section of the guidelines to the rules that cover it.

A program often adds requirements of its own (a language, a file, a host it does not accept). Choose the program (the "Program rules" choice on the Check and Queue pages of the web app, or `--program macondo` on the command line) and shipshape also checks that program's rules, shown under its name, each with the sentence of the program's public page it comes from. The Rules page lists them too. A program with no pack here can have one you make yourself: the **Packs** page of the web app (a form to build a pack from the kinds of test shipshape has, kept in your browser, exported and imported as a file), or a JSON file you write by hand and give to `--program-file`. [docs/programs.md](docs/programs.md) lists the programs and their rules and says how a pack is written, in a file and in the editor.

## How you will run it

- **The web app** (the link above): check one project. Type the Code URL (a repository on GitHub, GitLab or Codeberg) and, if you have them, the Playable URL, the screenshot link and the description (and, for an update, the date of the earlier submission, so it shows what changed in the repository since), and it shows the verdict and every result that applies, grouped by area, each saying whether it was checked, needs your answer, or could not be read in a browser (with the command to run instead). Everything runs in your browser. You answer the questions on the page (buttons, or the keys `y` `n` `u` `a`, with `j` `k` and `[` `]` to move and `?` for the list), and it copies the review comment, copies a starting README when a README rule failed (your project's name, languages, packages and commands filled in, a [placeholder] for the rest: it never writes a claim about what the project does), copies a link to the check (anyone who opens it finds the form filled in and presses Check, so a reviewer can hand a submission to a colleague) downloads the report as JSON, downloads your answers as the file the command line reads (`--answers`), or prints it (or saves it as a PDF): on paper it is the report alone, in dark ink on white from either theme. Your answers and the last project you checked are kept in your browser, so a reload loses nothing. So is the outcome of your last check of each of your last 30 projects (the status of each rule, not the report), and when you fix something and check the same project again the page says what changed: which rules now pass, which now fail or warn, and how the verdict moved. An optional GitHub token, for a higher request limit, goes in Settings: it stays in memory unless you ask to remember it on this device, and it is sent only to GitHub. The Queue page checks many submissions: paste rows from a spreadsheet or choose a CSV file, see a preview, and it checks them one after another, with a verdict for each, a pause, and a clean stop (with the time it resets) if GitHub's request limit runs out. The table can be filtered and sorted, and "Download the table as CSV" saves the rows as shown (row, Code URL, verdict and the counts) for a spreadsheet or a colleague, and "Download the comments" saves the review comment drafted for each row as one Markdown file, ready to paste (the rows checked in this visit: a row that was not is listed as not checked, never guessed). Any column it does not read is dropped at once, so names and emails in the file go nowhere.
- **The command line**, on Node, for the checks a browser is not allowed to make. It works now: after `npm run build:cli` (see [Development](#development)),

  ```
  node dist-cli/shipshape.mjs check <code-url> --playable <url> [--screenshot <url>] [--description <text>]
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --comment    # only the review comment
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --program macondo    # also one program's own rules
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --program-file my-pack.json    # also the rules of a pack you made
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --previous 2026-11-02    # an update: the commits and files changed after that day
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --ask --answers answers.json    # asks the questions only a person can answer, and keeps the answers
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --json > before.json    # keep a report
  node dist-cli/shipshape.mjs check <code-url> --playable <url> --compare before.json    # after a fix: says on standard error which rules now pass or fail since that report
  node dist-cli/shipshape.mjs check <code-url> --fix-readme > README.new.md    # a starting README for the rules that failed
  node dist-cli/shipshape.mjs batch rows.csv --out results    # a whole queue from a CSV file
  node dist-cli/shipshape.mjs rules
  node dist-cli/shipshape.mjs programs    # the programs that have rules of their own
  ```

  `--help` lists every option and the exit codes (for `check`: 0 ready, 1 needs changes, 2 not eligible, 3 undecided, 4 the check could not run). Put a GitHub token in the `GITHUB_TOKEN` environment variable for a higher request limit; it is read from there only and sent to GitHub only. `batch` reads the columns it knows (Code URL, Playable URL, Screenshot, Description, Type, Previous submission date) and drops every other one at once, so names and emails in the file go nowhere. It writes a report for each row and a `summary.csv`, and if GitHub's limit stops it, `--resume` goes on from where it stopped.

  **No Node? Use an executable.** Releases from `v0.3.0` on also carry the command line tool as one file for each system, with nothing to install: `shipshape-windows-x64.exe`, `shipshape-macos-arm64` (Apple silicon) and `shipshape-linux-x64`, each with a `.sha256` file beside it. The Windows one is about 100 MB and the macOS and Linux ones about 150 MB, because each holds Node itself, and each is built and tried on a machine of its own system when the release is made. Download the one for your system from the [releases page](https://github.com/ThisisShashwat/shipshape/releases) and run it as you would `node dist-cli/shipshape.mjs`: `shipshape-linux-x64 check <code-url> --playable <url>`. Check the download with `sha256sum --check shipshape-linux-x64.sha256` (on macOS `shasum -a 256 --check`, on Windows compare `Get-FileHash shipshape-windows-x64.exe` with the file's sum). A browser drops the "executable" mark, so on macOS and Linux run `chmod +x` on the file first. None of them is signed by a company, so your system warns before the first run:

  - **Windows** shows "Windows protected your PC": choose "More info", then "Run anyway".
  - **macOS** (Gatekeeper) says it cannot check the file for malware, and shipshape's macOS file has only the signature the system needs to run it at all, which says who made it to nobody. Remove the mark the download left on it, `xattr -d com.apple.quarantine shipshape-macos-arm64`, or open System Settings, Privacy & Security, and choose "Open Anyway" after the first refusal. (The macOS file is run by the release workflow on a macOS machine, but it has not been tried by hand on one.)
  - **Linux** needs nothing more than `chmod +x`.

- **The GitHub Action**, for makers: add it to your repository and every push is checked before you submit, with the report in the job summary and a failing job when a required rule is not met. It needs no checkout step (it reads your repository through GitHub's API with the job's own token) and runs the released command line tool, after checking its SHA-256 sum.

  ```yaml
  name: shipshape
  on: [push, pull_request]
  permissions:
    contents: read
  jobs:
    check:
      runs-on: ubuntu-latest
      steps:
        - uses: ThisisShashwat/shipshape@v0.6.0
          with:
            playable-url: https://you.github.io/your-project/
            screenshot-url: https://raw.githubusercontent.com/you/your-project/main/docs/screenshot.png
            program: macondo
            fail-on: required
  ```

  Every input is optional: `playable-url`, `screenshot-url`, `description`, `types` (when the project type should not be worked out), `program` (the id of a program, from `shipshape programs`), `program-file` (the path of a pack file of your own in the repository, in place of `program`; the job then needs an `actions/checkout` step before this one, so the file is there), `fail-on` (`required`, the default, fails the job when the verdict is "needs changes" or "not eligible"; `warnings` fails it for any warning too; `never` leaves the job passing) and `version` (a release such as `v0.6.0`; by default the release the action was used at). The outputs are `verdict` (`ready`, `needs-changes`, `not-eligible` or `undecided`) and the counts `failed`, `warnings` and `waiting`. The questions only a person can answer stay open, so a project that is otherwise fine reads `undecided` here and the job passes. The job summary opens with a link to the web app with the form already filled in with your repository and the inputs above ("Open this project in the web app"), so you can answer those questions there and read the evidence of each result; opening it checks nothing until you press Check. **The action runs a released file, so its first real run follows the first release tag** (the action and the release are in step: `@v0.6.0` downloads the release `v0.6.0`); a version that has not been tagged has nothing for it to download. [CHANGELOG.md](CHANGELOG.md) says what each release holds.

## Honest limits

- A browser cannot read most third-party sites, so the web app checks what a browser allows and says plainly what it could not read ("could not be read in this browser: run the command line"). The command line can check everything. For a game on itch.io, a browser may read only itch.io's public data for the game, so the web app can tell whether the game exists (a misspelt name fails at once) and not whether it plays in the browser or offers downloads: that needs the command line.
- shipshape is an **independent** tool. It is not an official Hack Club product, and it is a reading of the public guidelines: if they disagree, the guidelines win.
- It does not look at hours or time records, never asks for or stores personal details (a batch import ignores those columns), and never judges a person. Where a rule touches originality it shows neutral facts and asks.
- There is no server. The only traffic is to GitHub, to package registries, and to the URLs you give it.

## Status

Early development. The rule catalogue and the architecture are written ([docs](docs/README.md)). Every rule has a check, and the command line checks one project, or a whole queue from a CSV file, from start to finish and writes the reports and the review comments. The web app checks one project, takes your answers to the open questions, keeps them between visits and checks a queue (see above). The Rules page lists every rule with its fix advice and the page of the guidelines it comes from. The web app is tested in a real browser at phone width too. Releases are tagged by version and listed in the [changelog](CHANGELOG.md). shipshape checks its own repository in its tests, with a recording of the published copy (the repository, its demo page and its screenshot), and it reads "ready": the one thing it finds is that no license has been chosen, which is only a recommendation.

## Documentation

[docs/README.md](docs/README.md) is the index: the [rule catalogue](docs/ship-requirements.md), the [program rule packs](docs/programs.md) and the [architecture](docs/architecture.md).

## Development

You need npm and Node.js 22.12 or newer on a long-term-support line (22, 24 or 26; the continuous integration runs 24 and 26). An odd-numbered Node such as 25 works here but makes npm print an engine warning.

```
git clone https://github.com/ThisisShashwat/shipshape.git
cd shipshape
npm ci
npm test            # lint and layering rules, type check, unit tests, both production builds
npm run dev         # the web app with live reload
npm run test:e2e    # browser tests (first run: npx playwright install chromium)
```

`npm test` is the one command that must pass before a change is committed. The layering of the source folders (`model`, `catalogue`, `fetch`, `analyse`, `checks`, `engine`, `report`, then `cli` and `web`) is enforced by the linter, so a wrong import fails `npm test`; see the [architecture](docs/architecture.md#layers-and-dependency-rules). `npm run build:cli` writes the single-file command line tool to `dist-cli/shipshape.mjs`. With Node 25.5 or later, `npm run build:sea` then makes an executable of it for your system beside it (`dist-cli/shipshape-<system>-<processor>`, with its `.sha256`) and `npm run smoke:sea` runs the same offline checks on it that `npm test` runs on the bundle; the release workflow does both on each system.

**Releases.** Pushing a version tag (`v0.6.0`, say, which must match `version` in `package.json`) runs `.github/workflows/release.yml`: it runs the whole suite, builds an executable on each system, checks that all eight files (the four programs and their SHA-256 sums) are there and that every sum matches, and only then attaches them to a GitHub release. To use a release, download `shipshape.mjs` and run `node shipshape.mjs check <code-url> ...` (Node 22.12 or newer). To try the workflow without spending a version number, start it by hand on a branch (the Actions tab, Release, "Run workflow", or `gh workflow run release.yml --ref main`): it builds, tries and checks everything the same way and keeps the files as workflow artifacts, but checks no tag and publishes nothing. The [changelog](CHANGELOG.md) lists what each release holds; when you change what a maker or a reviewer can do, add a line to its top section, and when you raise `version` in `package.json`, raise the `@v` in the workflow example above too (a test fails until they agree).

## Built with Claude Code

shipshape is built with [Claude Code](https://claude.com/claude-code), and every commit says so in its trailer.

## License

No license has been chosen yet.
