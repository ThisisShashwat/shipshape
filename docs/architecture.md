# Architecture

How shipshape is built: the modules and how they depend on each other, the data model, what a browser can and cannot check, rate limits, how it is tested, how the demo is built, and which libraries were chosen and rejected. Read [ship-requirements.md](ship-requirements.md) first for what the rules are; this page is about how they run.

## Contents

- [Constraints](#constraints)
- [Repository layout](#repository-layout)
- [Layers and dependency rules](#layers-and-dependency-rules)
- [The modules](#the-modules)
- [Data model](#data-model)
- [How one check runs](#how-one-check-runs)
- [What a browser can and cannot learn](#what-a-browser-can-and-cannot-learn)
- [Rate limits and the optional token](#rate-limits-and-the-optional-token)
- [Fixtures](#fixtures)
- [Tests](#tests)
- [Web app](#web-app)
- [CLI](#cli)
- [Build, demo and releases](#build-demo-and-releases)
- [Libraries](#libraries)
- [Scaffold checklist](#scaffold-checklist)

## Constraints

1. **No server.** The web app is static files on GitHub Pages and the CLI runs on the user's machine. The only network traffic is to GitHub, to package registries, and to the URLs of the submission being checked. There is no hosting cost and no account.
2. **One TypeScript core, two shells.** The same rule engine runs in the browser and in Node. Only the transport (how bytes are fetched) and the user interface differ.
3. **Facts are gathered once, rules are pure.** All network access happens in one layer. Rules are pure functions of the gathered facts, so they are tested without a network and without mocks.
4. **Nothing is silently skipped.** A rule that cannot run says why, and the interface shows it as "needs a person" or "could not be read here". Never as a pass.
5. **No personal data.** Names, emails, addresses and birthdays are not inputs. A batch import keeps only the columns it knows and drops the rest before they are stored.
6. **Public text says "Hack Club"**, spelled exactly so. shipshape is independent and not an official Hack Club tool.

## Repository layout

```
docs/                    the documents you are reading
fixtures/                recorded API responses of real public repositories, and NOTICE.md
scripts/                 manual tools (record a fixture, probe CORS); never part of the test suite
src/
  model/                 types and tiny pure helpers (layer 0)
  catalogue/             the rule catalogue and every list, as data (layer 1)
  fetch/                 the transport interface, its two adapters, and the API clients (layer 2)
  analyse/               pure analysis: URL kinds, file roles, README, project type (layer 3)
  checks/                one module per area; each rule is a pure function of the facts (layer 4)
  engine/                gather facts, run the checks, decide the verdict (layer 5)
  report/                Markdown and JSON reports and the review comment (layer 6)
  cli/                   the command line (layer 7)
  web/                   the Preact app (layer 7)
index.html               the web app entry
vite.config.ts           the web app build and the Vitest settings
vite.cli.config.ts       the single-file CLI bundle
biome.json  tsconfig.json  package.json
.github/workflows/       ci.yml, pages.yml, release.yml
```

Tests sit next to the code (`x.ts` and `x.test.ts`). End-to-end tests live in `e2e/`.

## Layers and dependency rules

A module may import only from layers with a smaller number. Imports never go sideways between `cli` and `web`, and never cycle.

| Layer | Folder | May import | What it holds |
|---|---|---|---|
| 0 | `model` | nothing | Types: submission, facts, rule, result, verdict, project type. A few tiny pure helpers on them. |
| 1 | `catalogue` | model | The rules as data (id, title, types, level, mode, source, fix advice, question text), the host lists, file-role lists, template fingerprints, thresholds. |
| 2 | `fetch` | model | `Transport` (the interface), `browserTransport`, `nodeTransport`, the GitHub client, the registry clients, the URL probe, the rate-limit state. The only layer that does input or output. |
| 3 | `analyse` | model, catalogue | Pure functions: classify a URL, find file roles in a tree, parse and summarise a README, detect the project type. |
| 4 | `checks` | model, catalogue, analyse | One module per area (`code.ts`, `readme.ts`, `history.ts`, `license.ts`, `playable.ts`, `hosts.ts`, `types/*.ts`, `screenshot.ts`, `description.ts`, `hardware.ts`, `eligibility.ts`, `duplicates.ts`, `reproducibility.ts`). Each rule is a pure function from facts to an outcome. |
| 5 | `engine` | model, catalogue, fetch, analyse, checks | `gather` (decide and fetch the facts a submission needs), `run` (apply the rules), `verdict`, the batch runner. |
| 6 | `report` | model, catalogue | Markdown and JSON output and the review comment. |
| 7 | `cli`, `web` | everything below | Argument parsing, CSV import, the user interface, storage, keyboard handling, wiring a transport to the engine. |

Enforcement is by lint, so it runs inside `npm test` with no extra tool:

- Biome's `suspicious/noImportCycles` is set to `error` with `ignoreTypes: false`, so a cycle through a type-only import is also caught.
- Biome's `style/noRestrictedImports` with gitignore-style `patterns` is set per folder through `overrides` (for example `src/model/**` may not import `**/catalogue/**`, `**/fetch/**` and every layer above, and `src/checks/**` may not import `**/fetch/**`). Use `**/folder/**` groups so that deeper relative imports are caught too.

- Biome's `correctness/noNodejsModules` is `error` everywhere except `src/fetch/node.ts`, `src/fetch/fixture-disk.ts`, `src/cli/`, `scripts/`, `e2e/`, tests and the config files, so Node's built-in modules never reach the browser bundle or the pure layers.

Both rules were run against a deliberate violation during the design: a model file importing a web file produced a restricted-import error and a cycle error, and `biome check` exited with code 1.

A lint rule that is switched off by a typo in a glob fails silently, so `src/layering.test.ts` checks the configuration itself. It copies `biome.json` into the ignored `.tmp` folder, writes one small file per case there (for each layer an import that must be flagged and one that must be allowed, the Node-module exceptions, and three cycle cases) and runs the real Biome once over the folder with its JSON reporter. It takes about 2 seconds. Breaking one glob, or setting `ignoreTypes` to `true`, makes it fail.

## The modules

**model.** Plain TypeScript types and constants. `ProjectType` (the seventeen ids in the requirements page), `Level` (`required` or `recommended`), `Mode` (`automated` or `assisted`), `Status` (`pass`, `fail`, `warn`, `review`, `na`), `Verdict`. No behaviour beyond tiny constructors.

**catalogue.** The rule catalogue is data: an array of `RuleMeta` objects, one per rule id in the requirements page, plus the lists the rules use (allowed and disallowed hosts, file extensions by role, template fingerprints, generic BOM words, thresholds). A rule's metadata says which facts it needs, so the engine fetches only what the project's type requires. Nothing in this layer does anything at run time; it can be read, edited and tested as data. A test keeps `docs/ship-requirements.md` in step with it (see [Tests](#tests)). **Program packs** are data of the same kind (`catalogue/programs/<id>.ts`, a `ProgramPack` of `src/model/program.ts`): the extra rules of one program, each built from one typed `Predicate` and carrying the sentence of the program's page it comes from. They are not in `rules`, so the universal catalogue, its docs test and the web app's engine file do not hold them; [programs.md](programs.md) describes them, and `programs-doc.test.ts` keeps that page in step.

**fetch.** One interface and two adapters:

```ts
interface Transport {
  readonly kind: "browser" | "node";
  get(url: string, options?: GetOptions): Promise<GetResult>;
  probe(url: string, options?: ProbeOptions): Promise<ProbeResult>;
  loadImage(url: string, options?: { timeoutMs?: number }): Promise<ImageResult>;
}
```

`get` reads text or JSON and returns the final address, status, lower-case headers, body (cut at a size cap, with `truncated` saying so), the redirect chain and two timings (until the first response arrived, and in total). `probe` answers "does this URL answer, and how fast": the same without a body. `loadImage` reads an image: in Node it returns the bytes (cap 10 MB), in the browser it loads an `<img>` element and returns only the size (`kind: "loaded"`); both give up after `options.timeoutMs` (30 seconds by default; the pictures of a README ask for 10). A result that the environment cannot read is not an error: it is a value (`{ readable: false, why }`, with `answered: true` on a probe when a browser's opaque fetch showed that the site answered), and the clients wrap it into a `Fact` (see the data model). An HTTP error status is an answer, not a failure: `get` returns it, and `whyFromStatus` turns the statuses that mean "not readable" (404, a refusal, a rate limit with its reset time) into a `Why`. `whyFromError` does the same for a timeout, DNS or a refused connection. The clients (`github.ts`, `registries.ts`, `stores.ts`) take a `Transport`, build requests, map status codes and rate-limit headers, and return facts; `github-urls.ts` builds the GitHub addresses in one place. `nodeTransport` follows up to 5 redirects by hand (recording the chain), sends `User-Agent: shipshape/<version>`, and sends the GitHub token to `api.github.com` and to no other host, redirects included. Its optional `refuseHost` is checked for the first address and for every redirect: the command line passes `isNonPublicHost`, so a link in a submission cannot send a reviewer's computer to `localhost` or a private address. Tests supply a `FixtureTransport` that answers from recorded files.

**Registries.** `registries.ts` asks one registry about one name (`getRegistry(transport, service, name)`) and returns a `RegistryFacts` fact: npm `GET registry.npmjs.org/<name>/latest` (a scoped name is `@scope%2Fname`), PyPI `pypi.org/pypi/<name>/json`, crates.io `crates.io/api/v1/crates/<name>`, Firefox Add-ons `addons.mozilla.org/api/v5/addons/addon/<slug>/`, Modrinth `api.modrinth.com/v2/project/<slug>` and Docker Hub `hub.docker.com/v2/namespaces/<namespace>/repositories/<name>`. The response shapes were looked at on 2026-12-12 and the readers (`registries-read.ts`) keep only the few fields a rule uses (links, commands, a status word, disabled, private), never a description or a person's name. A 404 is an answer (`found: false`), and so is a 401 or 403 from Firefox Add-ons ("not public"); a 429 is a rate-limit reason named for the registry with the reset time from `Retry-After` (nothing is retried); any other status, a body that is not JSON or not the expected shape, and a browser's refusal to read the site are unavailable facts with their reasons. crates.io asks for at most one request a second, so requests to a host with a gap are spaced, per transport, so a batch shares it. `registryTarget` (in `analyse`) picks the service and name from a classified Playable URL; the lists of which services publish packages, extensions, mods and images are data in `catalogue/registry-services.ts`.

**The Playable URL's own site** is read by `probe.ts`. `probeUrl` asks the address once (redirects followed) and keeps the final address, status, content type, redirect chain, time to the first byte and total time, and a few headers that say who answered (`server`, `cf-mitigated`, `x-vercel-mitigated`, `x-amzn-waf-action`, `retry-after`, `www-authenticate`; never a cookie). A 404 or a 503 is an answer, kept as one; only a site that could not be reached (DNS, a refused connection, a timeout, a redirect loop) is an unavailable fact, and a browser's opaque answer is a `ProbeFacts` with `readable: false` that says the site answered. `getPage` reads the body (at most 512 kB, with the same kept headers); every status is an answer there too. Neither is a GitHub request: they use none of GitHub's quota, and GitHub's rate limit does not stop them.

**analyse.** Pure functions with no input or output: `parseCodeUrl` and `normaliseCodeKey` (which repository a Code URL names, what was cut or assumed, and a key under which duplicates compare equal), `classifyUrl` (the `UrlKind` of a link: hosted, release, package, store, test-release, invite, video, repo, notebook, unknown, with the service, the host and the ids found in it, driven by the link shapes in `catalogue/link-shapes.ts` and the host lists in `catalogue/hosts.ts`), `isNonPublicHost`, `treeRoles` (which files in a repository tree play which role: BOM, PCB project, firmware, modifiable model, manifests, lockfiles, Docker files and so on, from the patterns in `catalogue/roles.ts`; files under `node_modules`, `vendor` and virtual environments are left out) with `manifestsToRead` (which manifests to read next), `assetInfo` (what a release file is and which platform it is for, from its name), `summariseReadme` (the `ReadmeSummary` of `src/model/readme.ts`: the headings and the title, a tagline written as the heading under the title, the first real paragraph, words of prose, sections with their code blocks and numbered or bulleted steps, images with badges told apart and relative paths cleaned, links (each with the heading it sits under, so a set-up section that only points to a file or a docs page is found), the commands that start the project, in code blocks and in the text (a code span over several lines is read line by line), the terms the rules look for, the closest starter template, and a guess at the language of the running text (`language`, from the share of common English words in `catalogue/language-words.ts`, so that the rules that look for English headings and commands ask a person about a README in another language instead of failing it); see below), `detectType` (votes from files, manifests, README words and the URL kind, returning the types with their signals and a confidence), `summarisePage` (what a visitor meets on the Playable URL's page, from the HTML with htmlparser2: the title, the links and iframes made absolute, the forms and what they ask for, the password fields wherever they are, the visible text cut at 2,000 characters, for an itch.io game page the markers of a browser version and the platforms of its downloads and the text of its description box cut at 4,000 characters (read apart from the page text, whose first 2,000 characters cut a long description short), and the signs of a bot-protection page) and `protectionSigns` (a Cloudflare, AWS WAF or Vercel challenge, from the headers and the title; the lists are data in `catalogue/protection.ts`, each marked documented by the service or observed).

**Type detection.** `detectType(input)` adds up signals from `catalogue/type-signals.ts`, one table of declarative rules (`{ type, points, why, test }`). A test looks at a path pattern, a dependency name, the text of a manifest, a README term, a repository topic, the Playable URL's host, service or kind, a release file name, a language share of at least 15 percent, a pull request, a command with flags in the README, or the absence of a path (`noPath`). Points run from 1 (a hint) to 6 (decisive), and a negative signal argues against a type (a React Native dependency means a React dependency is not a web app; no `manifest.json` anywhere takes 3 points from a browser extension, so a library about extension manifests is not one). A negative signal counts, and shows, only when something argued for that type. A type is detected from 3 points; a second type too when it scores at least half of the best one and at least 4 points, so one weak sign (a phrase in the README) beside a clear type adds none. Two types make one redundant when the table says so (a web game is a web app, a pull request is not the project). The result carries the types, every score, every signal that fired with its reason, and a confidence: *high* for one type with 6 or more points, *low* for nothing or for several types that are all weak. An empty detection is not a failure: the engine asks the person. A manifest's dependencies are the keys of a `package.json`, or the words of the other manifests; the manifests are read after the tree (`manifestsToRead`), so detection sees them.

**README analysis.** `summariseReadme(markdown)` parses the README once into a syntax tree (mdast with GitHub's extensions) and flattens it into blocks in document order (`readme-blocks.ts`: headings, prose, list items, code). HTML in the README is read with htmlparser2 (`readme-html.ts`), so an `<h1 align="center">` is a heading, a `<p>` is a paragraph and an `<img>` is an image, whether it is an HTML block or an inline tag. Images and links are collected by a second walk (`readme-targets.ts`, including reference-style ones). The rest is separate small modules: sections (`readme-sections.ts`), the heading kinds (`heading-kinds.ts`), run commands (`readme-commands.ts`) and the starter match (`readme-template.ts`).

- *Prose* is paragraphs, list items and table rows, in words (`words.ts`: a web address is not a word, each Chinese or Japanese character is one). Headings, badges, code blocks and **link lines** are not prose. A link line is a paragraph that is only links, or a short line of links with one word beside them, such as a language switcher (`**English** | [中文](..)`); the first paragraph is therefore the first real sentence.
- *Section kinds* (`what`, `setup`, `run`, `tech`, `credits`, `build`, `controls`) come from word lists in `catalogue/readme-words.ts`, matched as whole words after dropping punctuation and emoji; a heading about tests is not a setup or run heading. A section holds everything up to the next heading of the same or a higher level, subsections included, so "Installation" counts the code block under its "Prerequisites".
- *Mentions* (`controls`, `sideload`, `unsigned`, `flashing`, `demoLogin`, `emulator`, `env`, `origin`) are the listed terms found in the README's text, as whole words. They are evidence for the rules that read them (GAME-HOWTO, MOB-SIDELOAD-STEPS, INSTALL-STEPS, WEB-NO-LOGIN, GAME-EMU-LINK, REPRO-ENV, LIC-CREDIT), not verdicts. `settings` is the `env` list again, each term with its *stance* (`statedTerms` in `analyse/terms.ts`, which `effortTerms` uses for accounts, keys and services too): the sentence, clause after a semicolon or line that names the term is read for cue words (`catalogue/effort-words.ts`) and the term is `optional` ("an optional token", "for a higher limit"), `listed` (one of "what kind of project it is (a web app, a Docker image)"), `required` ("requires", "you need") or only `mentioned`. A need anywhere wins; `optional` and `listed` terms are shown in the evidence with that note and do not count as a setting or an account someone must provide.
- *Run commands* are lines of shell code blocks (or unlabelled blocks) that start the project: `npm start`, `python app.py`, `docker run`, `./play.sh`, or any program given flags. Installing, cloning, copying and building are not run commands. `findSetupCommands` finds the opposite: the lines that install, fetch or build (`npm install`, `pip install`, `git clone`, `make`), from the patterns in `catalogue/readme-words.ts`, so a README with no "Installation" heading but an install command still explains the setup. Both read only shell blocks (`shellCommandLines`): a JSX or JSON block is code to read, not a command to type.
- *Other readers.* `address.ts` reduces a web address to a key (host without `www.`, path without a trailing slash, query) and finds it in a text as a whole address, so `a.com/app` is not found inside `a.com/app-two` (README-DEMO-LINK, and the "open the link" types of README-SETUP and README-RUN). `claims.ts` cuts a description into claims and looks each word of a claim up among the words of the README, the declared packages and the file names, matching "tracks" with "tracking" (DESC-MATCHES). `dependencies.ts` reads the package names of `package.json` and `requirements.txt` (README-TECH).
- *Starter match.* `catalogue/templates.ts` holds the default README of Create React App, Vite (React, React with TypeScript, Vue, Svelte), Next.js, create-vue, Svelte (`sv`), Astro, Angular CLI, Expo, Flutter, Rails, Tauri (sixteen framework templates) and Create T3 App, newer and older versions, copied unchanged (sources and licenses in `THIRD-PARTY-NOTICES.md`). Django's `startproject` writes no README, and GitHub's new-repository README is only the repository name, so neither has a text to match. A README line is compared with a starter line by its words alone (case, punctuation, links and numbers ignored). **The app does not hold those texts:** `catalogue/template-fingerprints.ts`, generated from them by `scripts/make-template-fingerprints.ts`, holds for each version the fingerprints of its distinct lines (six characters each, a 32-bit hash of the line's words: 315 distinct lines in all, no two sharing a fingerprint, which a test checks), and a README line is compared by its fingerprint. The texts stay in `templates.ts` as the source of the generator and the input of the tests, and no file the app is built from imports them (a test checks that too); a test fails while the two files disagree, and the fix is to run the script. This took the engine file from 155.1 to 146.6 kB gzipped. The match reports the starter with the most shared words, only when at least one shared line is a sentence of five words or more: `overlap` (shared words over all the README's words, headings and code included), `distinctiveLines` and `ownProseWords` (prose that is not starter text). README-NOT-TEMPLATE decides from these.

**checks.** A check is `(ctx: CheckContext) => Outcome` where the context holds the facts, the chosen types, the thresholds and the clock. It never fetches. An outcome is one of `met`, `notMet`, `borderline`, `needsPerson`, `unavailable` or `notApplicable`, with a summary and evidence. Checks do not know their own level: the engine turns `notMet` into `fail` for a required rule and into `warn` for a recommended one. One module per area keeps files small; a registry maps each rule id to its check function. A test fails when a check has no rule; the other half (every version 1 rule has a check) is switched on when the last check is written, and until then the report lists the rules without a check under `notImplemented` and the verdict stays `undecided`. The context a check gets is `{ facts, now }` (`checks/context.ts`); the thresholds are constants in the catalogue, which the check imports. The rules that read the README go through `readReadme` (`checks/readme-read.ts`): a repository with no README fails README-PRESENT once and the others step aside as `notApplicable`, so one missing file is one change in the review comment; a repository that could not be read is `unavailable`, never a missing README. A README that is a starter's unchanged text counts for nothing in README-SETUP, README-RUN and README-TECH, because its headings and commands are the starter's. The tests a program's pack is made of are `evaluate(predicate, facts)` (`checks/program.ts`, one small module per kind of fact: `program-files.ts`, `program-repository.ts`, `program-readme.ts`, `program-link.ts`): they read only the facts the gatherer already reads for every project, so a pack needs no change to `gather` and costs no request. File patterns are matched by `analyse/glob.ts`.

**engine.** `gather(submission, transport, options)` reads the Code URL and classifies the Playable URL, reads the repository and then its tree, README and languages (and the package manifests the tree names), detects the project type, then reads what that type needs, and returns `Facts`. It limits how many reads run at once (`engine/pool.ts`), turns every failure into an unavailable fact with its reason (nothing throws), and stops sending requests once GitHub says the rate limit is used up. `run(facts, answers, now)` applies every version 1 rule: a rule written for other types is `na`, a rule that judges the Playable URL for one type (`judgesLink` in the catalogue) is set aside with its reason when another chosen type accepts the link's form and none of its own types does (`engine/hybrid.ts`: a project of two types needs one accepted form of any of them), the rest call their check from the registry, the outcome becomes a status by the rule's level, and the answers of the person settle the assisted ones (`result.ts`, `status.ts`). `decideVerdict` is a pure function that follows the table in the requirements page. `buildReport(facts, answers, options)` puts the results, counts, verdict, the reasons a verdict is open and what could not be checked into a `Report`, and can be called again with other answers on the same facts, with no new request; `checkSubmission` is gather plus `buildReport`. With the `program` option (a `ProgramPack`, given by the shell: the engine does not import the packs, so the web app's engine file does not carry them) `buildReport` also runs `runProgram` (`engine/program.ts`): each rule of the pack is `na` when it is for other project types or its condition is not met, otherwise what its predicate finds, turned into a status by the rule's level like any other. The results go into `report.program`, apart from `report.results`, and the verdict counts them (`packLevels` tells the verdict a pack rule's level); a pack rule never asks a question and never makes the verdict `not-eligible`. `estimateRequests` and `gather` share `extraReads`, the one place that decides whether releases and a pull request are read. `runBatch(submissions, transport, options)` runs many submissions one after another, shares the rate-limit state, and stops cleanly when the limit is reached (`resume` takes the rows done in memory, `skip` the numbers of rows whose results are kept elsewhere). `importRows(text)` (`engine/import.ts`) reads a CSV, a tab or semicolon file or rows pasted from a spreadsheet into submissions and drops every column it does not know at once; the command line and the web app both use it.

**report.** `toJson` (the `Report` itself, indented, with `schemaVersion: 1`), `toMarkdown` (the full report) and `reviewComment` (the message for the submitter, following the structure in the requirements page). Plain string functions, no template library. They take a finished `Report` and nothing else, and read only the catalogue for what a rule is called, what it asks and which page it comes from.

- `toMarkdown` writes the verdict with what happens next and a one-sentence tally, what was submitted, why a verdict is open, then every result that applies, **grouped by area in the order of the guidelines with what needs attention first** (failures, warnings, open questions, pages that could not be read, then the passes under a heading of their own), and last the rules written for other kinds of project, by id. A result that needs attention has its own heading, the level of its rule, what was found, the question and its hint when it waits for a person, the evidence, the fix and the cited page; a pass is one list item with its evidence under it. A result whose rule the catalogue does not know goes under "Other", never missing.
- `reviewComment` is described in the table of section 15 of the requirements page. Both writers get the words of a verdict from `catalogue/verdict-text.ts`, and neither shows the pages about time records, which `citedPages` in `catalogue/sources.ts` leaves out.
- **Text from a submission is never put into Markdown as it is** (`markdown-text.ts`): characters that would be read as formatting are escaped, a web address becomes an autolink (so underscores inside it stay put), a link is written only for an http or https address, and a value of several lines is shown in a code block whose fence is longer than any run of backticks inside it. A README title with `![x](...)` or a tag in a commit subject therefore stays text in a comment someone pastes.
- **A program's rules** follow the universal ones in all three writers, under the program's name: the readable text ("Rules of Macondo", with where they come from and a tally), the Markdown report (a section of its own, each rule's source being the program's page with the page's sentence) and the review comment (which says it was checked against the program's rules too, and marks a pack rule "(rule of Macondo)" among the changes and suggestions). `rule-info.ts` gives a result's title and level from the result itself for a pack rule and from the catalogue for a universal one; `programs-list.ts` lists the packs for `shipshape programs`.
- The small modules: `blocks.ts` (paragraphs joined by a blank line), `evidence.ts` (the evidence list), `status-label.ts` (the status in words, the order of attention, the tally). The tests of the writers on recorded repositories are in `src/cli/report-fixtures.test.ts`, because `report` may not import the engine: four recorded repositories, one for each verdict, with the report and the comment stored as snapshots in `src/cli/__snapshots__/`.

**cli and web.** The two user interfaces. They build a transport, call the engine, and show the report. All user-interface state, storage and keyboard handling is in `web`; all argument parsing, CSV reading and exit codes are in `cli`.

## Data model

All of it lives in `src/model/`. The shapes below are the design; field names can change while the scaffold is written, but the ideas (a fact is either read or explained, a rule outcome carries evidence) must not.

```ts
type ProjectType = "web-app" | "game-web" | "game-download" | "game-platform" | "game-roblox"
  | "mobile-app" | "desktop-app" | "cli" | "library" | "browser-extension" | "bot"
  | "mod-plugin" | "docker-image" | "low-level" | "contribution" | "self-hosted" | "hardware";

// What the user gives. No personal fields exist.
type Submission = {
  codeUrl: string;
  playableUrl: string;
  screenshotUrl?: string;
  description?: string;
  types?: ProjectType[];             // override; otherwise detected
  previousSubmissionDate?: string;   // optional ISO date, for duplicates and updates
};

// A fact is either read, or explained. Never silently missing.
type Source = { label: string; url: string; readAt: string };
type Why =
  | { reason: "browser-cors" }            // the browser may not read this cross-origin response
  | { reason: "browser-mixed-content" }   // an http link cannot be fetched from the https page
  | { reason: "browser-unreachable" }     // a browser reached the site neither way it can ask: down, or refusing browsers
  | { reason: "network"; detail: string } // DNS, refused, TLS, offline
  | { reason: "timeout" }
  | { reason: "rate-limited"; resetAt?: string }
  | { reason: "not-found" } | { reason: "forbidden" } | { reason: "too-large" }
  | { reason: "unsupported-host"; host: string }  // e.g. GitLab contents in version 1
  | { reason: "invalid-link"; detail: string };   // the Code URL is not a repository link: nothing was fetched
type Fact<T> =
  | { ok: true; value: T; source: Source }
  | { ok: false; why: Why; source: Source };

// As built, in src/model/facts.ts. A fact that a rule needs is always present (read, or explained by a Why);
// one that no applicable rule needs is left out.
type Facts = {
  submission: Submission;
  code: CodeUrlResult;               // the Code URL read as a repository (owner, name, pull request number, notes), or why not
  playableLink: UrlClass;            // the Playable URL classified by its address alone, no fetching
  repo?: Fact<RepoFacts>;            // GET /repos/{owner}/{repo}
  tree?: Fact<TreeFacts>;            // git/trees?recursive=1 (+ truncated flag); when that answer is over the size cap (a repository of tens of thousands of files), git/trees without recursion, the top folder alone, marked truncated: one more request, not in the estimate
  files?: Fact<FileTexts>;           // the text of the package manifests chosen from the tree, read after it (type detection reads every non-JSON file in it as dependency names, so nothing else goes here; a Go module path such as `github.com/spf13/cobra` also gives its last part, `cobra`, and its last two, so that the signal lists can name packages)
  entry?: Fact<FileTexts>;           // for a library: its entry files, and the files they re-export everything from, where its public names are declared
  docs?: Fact<FileTexts>;            // for a library or a browser extension: up to 3 Markdown files of a top-level docs/, doc/ or documentation/ folder (install, usage and API pages first), searched beside the README for the library's names and the extension's store links; an empty record when there is no such folder
  hardware?: Fact<FileTexts>;        // for a hardware project: the bill of materials (up to 2 files; a .xlsx is named with `unreadable-format`, not read), one KiCad schematic (a `.kicad_sch`, or a KiCad 5 `.sch` in a project with a `.kicad_pcb`), and up to 3 source files: C, C++, Rust or `main.py` files to tell whether they are firmware when the repository has no firmware that is plainly firmware, and otherwise the firmware's own sources (a sketch, `code.py`, `keymap.c`, or the program files beside a PlatformIO setting), read for the parts they name
  readme?: Fact<ReadmeFacts>;        // raw text and the parsed summary
  languages?: Fact<Record<string, number>>;
  commits?: Fact<CommitFacts>;       // count, first and last dates, oldest commit detail
  releases?: Fact<ReleaseFacts>;
  playable?: Fact<ProbeFacts>;       // how the Playable URL answered: status, redirects, time to the first byte, a few headers
  page?: Fact<PageFacts>;            // its page: title, links, iframes, forms, password fields, visible text, protection signs; on itch.io also whether it has a browser version and its download platforms
  screenshot?: Fact<ScreenshotFacts>; // what loading the screenshot link showed: the bytes' kind (image, page, video, PDF), format, size, frames; or a browser's loaded size
  readmePictures?: Fact<ReadmePicture[]>; // the first three pictures the README shows from a web address, each as written plus what loading it showed (the same facts as the screenshot, or why it did not load)
  registry?: Fact<RegistryFacts>;    // what the registry of the Playable URL's package, add-on, mod or image said (npm, PyPI, crates.io, Firefox Add-ons, Modrinth, Docker Hub); a 404 is `found: false`, an answer
  pull?: Fact<PullFacts>;            // for contributions
  pullFiles?: Fact<PullFiles>;
  types: { detected: ProjectType[]; chosen: ProjectType[]; overridden: boolean; signals: TypeSignal[]; confidence: "high" | "medium" | "low" };
  environment: { transport: "browser" | "node"; hasToken: boolean };
  rateLimit?: RateLimit;             // as of the last GitHub response
  gatheredAt: string;
};

// The catalogue entry for one rule.
type RuleMeta = {
  id: string;                        // "README-SETUP"
  title: string;
  area: Area;                        // "readme", "playable", "hardware", ... (the order of the report)
  appliesTo: ProjectType[] | "all" | "software";
  level: "required" | "recommended";
  mode: "automated" | "assisted";
  milestone?: 2;                     // absent means version 1
  needs: FactKey[];                  // which facts the engine must gather ("repo", "tree", "readme", ...)
  sources: { key: SourceKey; section?: string }[];   // the pages it comes from; titles and URLs are in the catalogue
  fix: string;                       // advice written for a teenager
  question?: { text: string; evidence: string[]; hint?: string };   // assisted rules only
  implementedBy?: "engine" | "report";   // the verdict and report rules: decided by the engine, not by a check
};

// What a check returns.
type Outcome =
  | { kind: "met" | "notMet" | "borderline"; summary: string; evidence: Evidence[] }
  | { kind: "needsPerson"; summary: string; evidence: Evidence[] }
  | { kind: "unavailable"; why: Why; summary: string; evidence: Evidence[] }
  | { kind: "notApplicable"; summary: string };

type Evidence = { label: string; value: string; url?: string; source?: Source };

type Status = "pass" | "fail" | "warn" | "review" | "na";
type Answer = "yes" | "no" | "unsure" | "na";

type Result = {
  ruleId: string;
  status: Status;
  summary: string;                   // what was found, in plain words
  evidence: Evidence[];              // never empty (a test enforces it)
  fix?: string;                      // shown for fail and warn
  review?: { kind: "question" | "unavailable"; why?: Why };
  answer?: Answer;
};

type Verdict = "ready" | "needs-changes" | "not-eligible" | "undecided";

type Report = {
  schemaVersion: 1;
  tool: { name: "shipshape"; version: string };
  generatedAt: string;
  submission: Submission;
  types: { chosen: ProjectType[]; detected: ProjectType[]; overridden: boolean; confidence: string };
  results: Result[];                 // one per version 1 rule a check decides; rules for other types are `na`
  counts: Record<Status, number>;
  verdict: Verdict;
  open: OpenReason[];                // why the verdict is `undecided`: questions, unreadable facts, rules with no check, unknown type
  notImplemented: string[];          // rules with no check yet (no result); shrinks to empty
  notChecked: { ruleId: string; why: Why }[];   // everything shown as "could not be read here"
  rateLimit?: { limit: number; remaining: number; resetAt: string };
};
```

Three decisions are worth stating:

1. **Outcome kinds are not statuses.** A check says what it found (`notMet`); the engine applies the rule's level (a required rule becomes `fail`, a recommended one `warn`) and the answers of the person (an assisted rule with a "yes" becomes `pass`). So a threshold or a level can change without touching a check.
2. **A `Fact` can be unavailable and the rule still runs.** A check that needs a fact it cannot get returns `unavailable`, and the engine shows `review` with the reason. This is how "the browser cannot read this site" reaches the screen without any special case in the rules.
3. **Evidence is mandatory.** Every result carries evidence with a label, a value and, when there is one, a link. This is the rule `REPORT-EVIDENCE`: someone who was not involved must be able to follow the links and reach the same conclusion.

## How one check runs

```
Submission
  |  normalise URLs, classify the Playable URL (pure)
  v
gather, step 1:   repo first (the tree needs its default branch, and a repository that is not there ends the reads with one request)
                  then, in parallel:   tree   readme   languages        (the probe of the Playable URL and the load of the screenshot start with the repository read and run beside all of these)
  |  manifestsToRead (pure): up to 6 package manifests, nearest the top first, read from the raw host
  |  detectType (pure) + the user's override
  v
gather, step 2 (depends on type):   commits (count, dates, oldest commit)   releases
                                    entry files of a library, then the files they re-export from   pull request
                                    docs files of a library or an extension: up to 3 Markdown files (chosen from the tree by docsFilesToRead)
                                    hardware files: the BOM, a KiCad schematic, a few firmware sources (chosen from the tree by hardwareFilesToRead)
                                    the registry of a package, add-on, mod or image (npm, PyPI, crates.io, Firefox Add-ons, Modrinth, Docker Hub)
                                    the Playable URL's page, when a rule that applies needs it and the probe could read an answer
  v
Facts
  |  run: for each rule that applies to the chosen types, call its check (pure)
  |  merge the answers of the person (assisted rules)
  v
Results  -->  verdict (pure)  -->  Report  -->  Markdown, JSON, review comment, screen
```

Step 2 exists because the type decides what is worth fetching: a hardware project needs no releases, a CLI needs the registry, a contribution needs the pull request. A fact is fetched only if a rule that applies to the chosen types needs it (`engine/plan.ts`), and releases and the pull request only for the types whose own rules use them (`extraReads`, shared with the estimate). The person's type override is part of the submission and decides step 2; changing it later means gathering again, but the web app hands `gather` the facts of the check on view (`GatherOptions.previous`) when the type is the only thing that changed. `gather` then takes what it read from GitHub from them: the repository, tree, manifests, README and languages when all five were read (otherwise it reads them again), and each step 2 fact that was read and that the new types still need, so a change from a web app to a command-line tool asks for the releases and nothing else, and the result equals a fresh check. The README's pictures are reused with the repository; the probe, the page, the screenshot and the registry are asked again, since they cost no GitHub quota. Checking the same form again never reuses anything: the person may have edited the repository to fix what the report found. The README is summarised once, in gather, so the checks all read the same `ReadmeFacts`.

A fact that cannot be read is never missing: it is an unavailable `Fact` with its `Why`. A Code URL that is not a repository link gives `invalid-link` for every repository fact and no request at all; a repository that is not found ends step 1 after one request and every other fact says `not-found`; once GitHub reports that the limit is used up, every read not yet started is skipped and says `rate-limited` with the reset time.

The number of GitHub API requests for one project is **at most 7**: the repository, the tree, the README, the languages, the first page of commits (100 per page, newest first), the last page of commits (the oldest, which also gives the exact count from the `rel="last"` link), and the oldest commit's detail. A repository with up to 100 commits has no separate last page, so it takes 6. Types whose own rules use releases (game downloads, platform games, mobile and desktop apps, CLIs, low-level software), and any project whose Playable URL is a releases link, add 1; a contribution adds 2 (the pull request and its files). Reading a selected file (a package manifest, the bill of materials) adds 1 request for each file, but to raw.githubusercontent.com, which does not count against the API rate limit. A repository with git submodules adds the read of `.gitmodules` (a raw file) and one API request for each of the first five submodules that are on GitHub, to see whether each is public. `estimateRequests` (in `engine/estimate.ts`) returns the API count and the file count separately, as an upper bound; the caller says how many submodules the tree has. The probe of the Playable URL (one request) and, when a rule wants it, its page (a second request to the same site) are not GitHub's and are not counted: they cost no quota. Neither is the registry read (one request to npm, PyPI, crates.io, Firefox Add-ons, Modrinth or Docker Hub for a link that names a package, add-on, mod or image; a link to anything else asks nothing). A library's entry files (up to 3, chosen from its manifest and tree, and then up to 4 more that a barrel file re-exports from) are raw files like the manifests: one request each, none against the API limit, and the estimate's `fileCount` is where a caller counts them. A hardware project's files (the `hardware` fact: the bill of materials, at most 2 files; one KiCad schematic; and at most 3 source files: C, C++, Rust or `main.py` files when the tree has no firmware that is plainly firmware, and the firmware's own sources when it has) are raw files in the same way and are counted the same way; a spreadsheet BOM costs no request. The license file (the `licenseText` fact) is one more raw file, read only when GitHub could not name the license and the tree has a license file. The probe starts with the repository read and the page is read once the types are known, so neither waits for the other reads. A Playable URL that is empty, not a web address or a local or private address is not asked at all. The screenshot (one more request, to the image's own host, whose bytes are read up to 10 MB, looked into and dropped) is not GitHub's either: every project's rules need it, so it starts at once, before the types are known, and it is not asked for a link that is no web address, a private address, or a Slack file (which never opens for anyone else); the fact then says why. The format, the size and whether an image moves are worked out in `analyse/image.ts` (the `image-size` package for the size, hand-written frame counters for GIF, APNG, WebP, AVIF and SVG), so a report holds what was found and never the picture. The first three pictures a README shows from a web address (the `readmePictures` fact, chosen by `analyse/readme-pictures.ts`) are loaded the same way, once the README has been read and beside the reads that depend on the type; each is a request to its own host, none counts against GitHub's limit, and one that cannot be asked for (a private address, a Slack file) gets its reason without a request. See [Rate limits and the optional token](#rate-limits-and-the-optional-token).

Concurrency is limited (3 requests at a time in the CLI, 2 in the browser). The batch runner (`runBatch` in `engine/batch.ts`) checks submissions one after another on one transport. Before it starts it finds the repositories that rows share (`batchPositions`, with `normaliseCodeKey`) and gives each row's facts its position (`Facts.batch`, read by the duplicate rules). Between rows it keeps GitHub's rate-limit state: when what is left would not cover the next row (7 requests for a project), or a row runs into the limit, it stops before that row with the reset time, and a row that ran into the limit is not kept, because some of its facts are missing. The rows done are returned as they are, and passing them back as `resume` continues with the rest.

## What a browser can and cannot learn

The web app runs in the user's browser, so it is bound by the same-origin policy. The facts below are from the browser specifications and MDN ([CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [Request mode](https://developer.mozilla.org/en-US/docs/Web/API/Request/mode), [X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options)) and from each service's documentation.

**What a script can learn about a URL on another origin:**

- `fetch(url)` succeeds only if the response carries the right CORS headers. Otherwise it rejects with a `TypeError`. The script learns that an error happened and nothing else: no status, no reason. "The site is down", "blocked by CORS", "offline", "blocked by an extension" and "the browser refused an http link from an https page" all look the same.
- `fetch(url, { mode: "no-cors" })` resolves with an **opaque** response: type `"opaque"`, status 0, empty body, no readable headers. It proves only that the request did not fail at the network level. A 404 page also resolves. It cannot tell a working site from an error page.
- The time until a `fetch` resolves (the response headers arriving) can be measured around either kind of call. It includes the user's own network, so shipshape shows it as "rough, from your browser" and only ever uses it to warn.
- An `<img>` element loads an image from any origin without CORS and reports success or failure and its `naturalWidth` and `naturalHeight`. It does not reveal the bytes, the content type, or whether a GIF has several frames. Reading the bytes needs CORS on the image host.
- An `<iframe>` gives the parent no access to cross-origin content, and the `load` event fires even when the framed page refuses to render because of `X-Frame-Options` or a CSP `frame-ancestors` rule. shipshape never uses an iframe as a probe; it offers "open in a new tab" instead.
- Request headers other than the safelisted ones, `Authorization` included, trigger a preflight request that the server must allow. A browser cannot set `User-Agent`.
- Only the CORS-safelisted response headers are readable, plus those listed in `Access-Control-Expose-Headers`.

**What Node (the CLI) can learn:** everything. `fetch` in Node has no CORS: it reads the status, the headers, redirects, the body and the timing, and it can set a `User-Agent`.

| Target | In a browser | In the CLI | What it means for the rules |
|---|---|---|---|
| `api.github.com` | Readable. CORS allows any origin, the preflight allows `Authorization`, and `ETag`, `Link` and the `x-ratelimit-limit`, `-remaining` and `-reset` headers are exposed (GitHub's CORS documentation). | Full | All repository rules work fully in the browser. |
| `raw.githubusercontent.com` | Readable: it answers with `Access-Control-Allow-Origin: *` (observed 2026-12-12). | Full | Selected files (package manifests, the bill of materials) are read from here, one request each, which also keeps them off the API rate limit. Screenshots in a repository can be decoded. |
| `*.github.io` | Readable (observed in Chromium on 2026-12-12 with a GitHub Pages site: status and headers came through). | Full | A GitHub Pages site's status and time are readable. |
| `github.com` pages (releases, blob pages) | Not readable | Full | Releases are read through the API only. |
| npm, PyPI, crates.io, Docker Hub, Firefox Add-ons, Modrinth APIs | The npm registry was read in Chromium on 2026-12-12 (a check of an npm package link got its answer, with no CORS error). The others are unknown until tested. Modrinth says its responses carry a wildcard origin but it asks for a unique `User-Agent`, which a browser cannot set. | Full (with a `User-Agent`; crates.io requires one and asks for at most 1 request per second) | The client tries a normal `fetch` once. A `TypeError` becomes `unavailable: browser-cors` and the rule shows "could not be read in a browser, run the CLI". |
| itch.io, Chrome Web Store, Play Store, App Store, TestFlight, CurseForge, Steam Workshop, Discord, Slack | Not readable | Readable page or status (the listing text of several of these is script-rendered) | The rule checks the URL shape and asks a question. |
| Any other Playable URL (Vercel, Netlify, Nest, a custom domain) | Not readable unless the site sends CORS headers. A `no-cors` fetch proves that it answered, **unless the site also sends `Cross-Origin-Resource-Policy: same-origin`** (`www.npmjs.com` does, observed in Chromium on 2026-12-12: `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin`), which makes even that request fail the way a site that is down does. The transport then says the site did not answer, with the reasons it might not have ("it may be down, or the network or an extension blocked the request"). | Full | `PLAY-REACHABLE`, `PLAY-PUBLIC`, `WEB-NO-LOGIN` and `HOST-WEB-SLOW` show `review` with the reason. |
| Screenshot image | Loads in an `<img>`; the bytes only with CORS | Full | `SHOT-LOADS` and `SHOT-SIZE` work; `SHOT-STATIC` works if the bytes are readable, otherwise falls back to the file extension and `review`. |
| `http://` links | Blocked from the https page (mixed content) | Full | The rule shows "this browser cannot fetch an http link". |

Rules that depend on something the browser cannot read are the minority of the catalogue: all repository, README, history, license, hardware, host-shape and screenshot-shape rules work fully in the browser.

**How the interface says so.** Every rule row has one of three labels: *Checked* (decided from data), *Needs your answer* (an assisted question with its evidence), or *Could not be read in this browser* (with the reason in plain words and a "run this in the CLI" button that copies the command). A banner above the results counts them ("31 checked in your browser, 6 need your answer, 4 need the CLI"). The JSON report lists them under `notChecked`. The verdict reads "undecided" while any required rule is in the last two groups; it never reads "ready".

A small table of observed host behaviour (`src/catalogue/cors.ts`: host, readable or not, date observed) is filled by `scripts/probe-cors.ts`, which is run by hand and is never part of the tests. The browser adapter uses it to skip a request that is known to fail and still tries any host it does not know, once.

A CORS proxy would remove most of these limits. It is rejected: it needs a server (cost, privacy, and one more thing to keep running), and the CLI already gives the full result.

## Rate limits and the optional token

GitHub's REST API ([rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)) allows 60 requests per hour for an unauthenticated caller, keyed on the IP address, and 5,000 per hour for an authenticated user. A secondary limit allows 100 concurrent requests and 900 points per minute per endpoint, where a read costs 1 point. When a limit is exceeded GitHub answers 403 or 429 with `x-ratelimit-remaining: 0`, and the `x-ratelimit-reset` header (UTC epoch seconds) says when it resets.

At up to 7 API requests per project, 60 an hour is about 8 projects per hour from one address (more when histories are short): enough for one maker, not for a reviewer's queue. The design:

- The GitHub client reads `x-ratelimit-limit`, `-remaining` and `-reset` from every response and keeps them in one rate-limit state. The state is shown in the interface ("43 of 60 GitHub requests left, resets at 14:20").
- Before a batch the engine estimates the requests it will need and says so ("about 70 requests; you have 43").
- When the limit is reached the engine stops cleanly. The remaining rows are marked "waiting for the limit to reset at 14:20", the rows already done keep their results, and a resume button continues from where it stopped. The facts that were not fetched are `unavailable: rate-limited` with the reset time.
- **The token is optional.** A fine-grained personal access token with no permissions (read-only public data) raises the limit to 5,000 an hour. In the browser it is kept in memory unless the person ticks "remember on this device", and then in `localStorage`. It is added only to requests whose host is exactly `api.github.com`, never to another host, never in a URL, and never written to a report, an export or a log. In the CLI it is read from the `GITHUB_TOKEN` environment variable; there is deliberately no command-line flag, so it cannot appear in a process list or shell history.
- Other services have their own limits: crates.io asks for at most 1 request per second and a `User-Agent`; Modrinth allows 300 requests per minute and requires a unique `User-Agent`; Docker Hub limits requests per minute and sends `Retry-After`. The clients space their calls and honour `Retry-After`.
- Milestone 2: conditional requests with `ETag`, which GitHub documents as not counting against the limit when the answer is 304 (to be confirmed), and a persisted cache in the browser.

## Fixtures

No test touches the network. The GitHub API and HTTP answers are **recorded responses of real public repositories**, stored in `fixtures/` and replayed by a `FixtureTransport`.

- One folder per recorded project, named `owner__repo`, holding one JSON file per request (`{ url, status, headers, body }`, headers limited to an allow-list: `content-type`, `link`, `etag`, `x-ratelimit-*`) and an `index.json` that maps each request URL to its file. `meta.json` names the repository, its license, the date recorded and any trimming (a README body is cut at 20,000 characters and `meta.json` says so). No token, cookie or other identifying header is ever stored.
- Recorded projects are small, public and permissively licensed, chosen to cover the project types. `fixtures/NOTICE.md` lists each with its license, the date recorded and the copyright notice its license asks to keep. A test checks every folder (listed in NOTICE, a permissive license, every file in the index, no header outside the allow-list, no credential). The one exception is this project's own repository, `ThisisShashwat__shipshape` (see "shipshape checks itself" below).
- A manual script records them: `node scripts/record-fixture.ts owner/repo [--own] [--also <api url>]...` (Node runs TypeScript files directly). It records the repository, its tree, README, languages, the first page of commits, the oldest commit and the releases, refuses a repository that is not under a permissive license, and refuses to write into a folder that exists. `--own` is for this project's own repository only: it skips the license check (the project has chosen none), writes `own: true` in `meta.json`, and keeps of each commit only its hash, its two dates and its message, which is all the rules read, so that no name or address of a person is stored. It is run by a person, its output is reviewed in the diff, and it is never part of `npm test`.
- **shipshape checks itself.** `src/engine/self-check.test.ts` runs the checker on the recording of this project's own repository (taken from the published copy, with its `package.json` and its recorded demo page) and the answers its maker would give, and expects exactly the findings the recording shows. The recording is a snapshot, so it lags the working tree by one publish; a new recording after a publish is how the test comes to read "ready". `scripts/take-screenshot.ts` makes the picture in the README from the built app and the same kind of recordings.
- **Trying the rules on real projects.** Two manual scripts, never part of `npm test`, find where a rule reads a real project wrongly. `node scripts/try-readmes.ts "<GitHub search query>" [count] [type[,type]]` runs the rules that read only the README on the READMEs of the repositories the search finds (the READMEs come from raw.githubusercontent.com, which does not count against the API limit), judged as the types given, and prints each result that is not met with its sentence. After `npm run build:cli`, `node dist-cli/shipshape.mjs check <code-url> --playable <url> --json` is the whole check on one real project (about eight requests). A finding is then read against the project's own README and files before it is believed: every fix of the rules so far came from a real project that a rule judged wrongly.
- `FixtureTransport` (pure, takes an index and a reader) answers `get`, `probe` and `loadImage` from the files, and an address nobody recorded throws and is also listed in its `unrecorded` array; its `requested` array lists every address asked for, so a test can assert the exact number of requests. `loadFixture(folder)` in `fixture-disk.ts` builds one from a folder on disk (the only file besides the Node transport that may use `node:fs`; the web app may not import it).
- Fixtures for pages that are not on GitHub (a registry, a playable site) store the status, the allow-listed headers, the final URL and the recorded timing, so timing rules are deterministic. `fixtures/pages/` holds four of them, recorded by `node scripts/record-pages.ts <url>...`: a live GitHub Pages site, the same address over http (two redirects), a 404 on that site, and npmjs.com's Cloudflare challenge page. A recording answers both a probe and a page read of its address. `loadFixtures([projectFolder, pagesFolder])` builds one transport over several folders, which is how a test checks a recorded repository whose Playable URL is a recorded page.
- Registry answers are in `fixtures/registries/`, recorded by `node scripts/record-registries.ts <service>:<name>...`: one entry that exists and one that does not for each of the six services, reduced to the fields the rules read (no descriptions, no people's names; `meta.json` lists what was kept). `registriesFolder` and `loadFixtures` combine them with a repository folder and the pages, so a test of a CLI checks its recorded npm answer.
- **Edge cases that real repositories rarely show** (a single commit, a source-only release, a truncated tree, an empty repository) are built in test code as hand-made facts, not as files in `fixtures/`, so nothing synthetic is presented as recorded.
- The self-check of this repository uses a recorded fixture of this repository, taken after each release.

## Tests

`npm test` is the whole suite in one command: Biome (`biome check .`: format, lint, layering and cycles), the type check (`tsc --noEmit`), Vitest (`vitest run`) and the production build (`vite build`), in that order, stopping at the first failure. End-to-end tests are separate (`npm run test:e2e`).

| Kind | What it covers | Notes |
|---|---|---|
| Unit | Every pure function: `analyse`, each area of `checks`, the verdict, the report writers, the URL helpers | Table-driven where possible; hand-made facts for edge cases |
| Catalogue integrity | Ids are unique; every version 1 rule has a check and every check a rule; every rule has a known source key, a fix, and (if assisted) a question; every `needs` names a real fact; every type in `appliesTo` exists | Reads the catalogue only |
| Docs in step | Every id in a rule table of `docs/ship-requirements.md` exists in the catalogue and every catalogue rule appears in a table; every id in the coverage table exists and every rule is covered | Parses the Markdown tables of the public docs. Public tests may read public files |
| Integration | `engine.gather` and `run` on each recorded project through the `FixtureTransport`; the JSON report is compared with a stored snapshot, with a fixed clock | Snapshot changes are reviewed in the diff |
| Component | The question panel and keyboard handling, the queue table, the CSV preview | Vitest with happy-dom (per file) and the Preact testing library |
| Self-check | The checker run on the recorded fixture of this repository must give the expected verdict, whose only warning is the missing license | Catches regressions in the rules that matter most |
| End to end | Chromium only: check one project, import a queue, answer questions by keyboard, confirm that the token goes only to `api.github.com`. The network is intercepted with Playwright's `page.route` and answered from the fixtures, so the app needs no test hooks | CI on Linux, and by hand whenever the interface changes |

Layering and cycles are enforced by lint, not by a test of ours.

**Keeping `npm test` fast.** The target is under one minute on a laptop, the ceiling two minutes (a design smoke test of the same toolchain, with a trivial project, ran all four steps in a few seconds). To stay there: no network and no waiting; small fixtures loaded lazily; happy-dom only in the component test files that need it; no coverage run by default; the browser tests stay out. A test file that takes over two seconds is split or reduced. When a change makes the suite noticeably slower the change says so. Vitest runs two projects (`vite.config.ts`): `pure`, every `.test.ts` file, with `isolate: false` so the files share workers (a worker's start-up was most of the time: 56 s became 13 s), and `isolated`, which keeps a fresh worker per file for the two files that start a local server (`fetch/node.test.ts`, `fetch/probe.test.ts`) and for every `.test.tsx` component test (a DOM each). A pure test must therefore not change a global, a module's state or the process (no `vi.stubGlobal`, no `process.env` edits, no fake timers left on): put such a test in the isolated project. A promise started and not awaited must not be left to reject on its own, because with shared workers Vitest reports it against whichever file runs next.

**CI** (`.github/workflows/ci.yml`): `npm ci` then `npm test` on Linux, Windows and macOS with Node 24 and Node 26 (the newest long-term-support lines); `npm run test:e2e` on Linux only, with Chromium installed by Playwright. Tests use `node:path` and URL objects, never hard-coded separators, so they pass on Windows.

## Web app

A single page with hash routing (`#/check`, `#/queue`, `#/rules`, `#/settings`), because GitHub Pages has no server-side fallback.

- **Check.** Four inputs (Code URL, Playable URL, screenshot URL, description), a project-type selector that shows the detected type and lets the person change it, a "Check" button. Results are grouped by area, failures first. A row shows the status as an icon and a word (never colour alone), a one-line summary, the evidence list with links, the fix advice, and the label (*Checked*, *Needs your answer*, *Could not be read in this browser*). A banner shows the verdict and the counts. "Copy review comment" and "Download JSON" sit above the list.
- **Queue.** Paste rows (tab or comma separated) or import a CSV. The importer recognises headers for the Code URL, Playable URL, screenshot, description and type (case and spacing ignored) and drops every other column at once, showing only a count of ignored columns. A preview comes before anything runs. Rows run one after another. The table shows the verdict per row and can be filtered and sorted. Opening a row shows the same view as Check.
- **Assisted questions with the keyboard.** The open question is shown with its evidence. `y`, `n`, `u` and `a` answer yes, no, unsure and not applicable and move to the next open question. `[` and `]` jump to the previous and next row that needs an answer, `j` and `k` move through rows or results, `Enter` opens a row of the queue, `c` copies the review comment, `/` focuses the first input, `?` shows the shortcuts. Keys are shortcuts only: everything has a real button and the shortcuts are declared with `aria-keyshortcuts`.
- **Rules.** A searchable list of the catalogue (rendered from the data), each rule with its source link. It is the same data the checks use.
- **Settings.** The optional GitHub token (with a "remember on this device" box, a "forget" button and the rate-limit state), the theme.
- **Storage.** `localStorage` under one key (`shipshape:v1`) holds the settings, the queue and the answers, so a refresh loses nothing. Every read and write is wrapped in `try`/`catch` because the browser may refuse it (private windows, blocked storage) and the app works without it. There are export and import buttons for the JSON and a "clear everything" button. No analytics, no cookies, no third-party scripts, no fonts from elsewhere.
- **Accessibility.** Semantic HTML, visible focus, `prefers-color-scheme` and `prefers-reduced-motion` respected, live regions for progress, a layout that works at phone width.
- **Size.** The JavaScript is three files (see "The engine is a second file" below, and the program rules, a third and small one, after it). The budget is **60 kB gzipped for the first file**, which is all that has to arrive before the form works, 160 kB for the engine file, which is fetched right after the form shows, and 5 kB for the file of the program rules (about 3.3 kB), fetched at the same time. The first budget was "about 150 kB gzipped for everything", written before any check existed; with every version 1 rule implemented the two files together are about 197 kB, mostly the checks, the rule data they read and the Markdown and HTML parsers, so the total is no longer the measure that matters to a person on a slow network. **The budgets are enforced, not only reported:** they are written once, in `bundle-budget.json` (keyed by the name of the file without its hash, in kB gzipped, 1 kB being 1000 bytes), and `npm test` runs `npm run size` (`scripts/check-bundle-size.ts`) right after `npm run build`: it gzips each JavaScript file of `dist/assets`, prints its size beside its budget, and exits 1, naming the file, its size and its budget, for a file over budget or for a JavaScript file with no budget (a new chunk is given one on purpose). `src/bundle-size.test.ts` shows both failures on synthetic builds. The script gzips with Node's zlib at its default level, so its number is about 0.75 percent below the one `npm run build` prints (Vite's own compressor); the budgets are the script's numbers. An end-to-end test also fails if the first file grows past 200 kB (raw), which only a static import of the checks could do.

State is held in small signal stores (`@preact/signals`); components never call the network, they call the engine through the store, which holds the transport.

**As built so far (the Check, Queue and Settings pages).** `src/web/main.tsx` makes one app, `createApp({ storage, transport })` (`app-state.ts`: the settings, the check store and the storage under them, made per app and per test, so nothing lives in a module; the transport is built with a function that gives the current GitHub token, which `browserTransport` asks at each request), and renders `App`, which holds the navigation, `pages/check.tsx` and `pages/settings.tsx`. `store.ts` is the check store: the form, the state of the check and the answers as signals. `check-run.ts` turns the form into a `Submission` and runs `checkSubmission`, giving a `done` state (submission, report, facts) or a `failed` one with the message (the engine reports every unreadable page as a result, so only a bug rejects). The facts are kept so that answers can be applied later without asking anything again. `results.ts` holds what the page decides, as pure functions: the three row labels (`rowLabel`: *Checked*, *Needs your answer*, and *Could not be read in this browser* for a `browser-cors` or `browser-mixed-content` reason, plain *Could not be read* for any other), `groupResults` (by area in the order of the guidelines, what needs attention first, an unknown rule under "Other", the rules for other kinds of project apart) and `cliCommand` (the command line check of the same submission, every address parsed and quoted so a quote, a dollar sign or a backtick in one cannot reach a shell). The components are `check-form`, `verdict-banner`, `result-row` and `evidence-list` (a link only for an http or https address; every text from a submission goes through `plainText`, which drops control and bidi characters). The hash router (`router.ts`) and the navigation list only the pages that exist (Check, Queue and Settings so far; the Rules page comes later); a hash nobody knows is the Check page; a page change sets the title and moves focus to the new page's heading.

**The program rules are a third file (as built).** The rules of the programs (`catalogue/programs`, see [programs.md](programs.md)) are data the checks never read: the engine takes a pack as an option, so the engine file does not hold them and the engine's size does not grow with every program added. `src/web/program-modules.ts` names them and is the only file that does; `src/web/programs.ts` loads that file with `import()`, once, the way `engine.ts` loads the engine (`onceLoaded`, shared), and `main.tsx` starts the load with the engine's. `usePrograms()` is the list of packs for the pages (empty until the file has loaded; the choice of a program waits, disabled, while a saved choice cannot be named yet), `loadProgram(id)` the asynchronous way in for a check that names a program (a file that cannot be loaded is an `EngineLoadError`, so the check says it could not run, never that it ran without the program) and `loadedProgram(id)` the synchronous one for code that judges a finished check again. **The program is a setting** (`settings.program`, an id, empty for none; stored under the same key, written only when it changes, left out of the exported file and checked only for the shape of an id when read, since the packs load later). The check store and the queue store take it as a signal: a change judges the check on view again with the new pack from the facts it already has, which asks no site anything (a pack's rules need nothing the gatherer does not read for every project), and the queue's summaries of rows read in this visit are worked out again the same way. The summaries kept from an earlier visit have no facts to be judged again with, so the queue writes down which program they were made for and drops them when the choice has changed (those rows are checked again). The Check and Queue pages have the same choice (`components/program-choice.tsx`); the Check page shows the pack's results under its name (`components/program-section.tsx`), the verdict banner gives their counts on a line of their own, a queue row's findings count them (so a row that needs changes because of a pack rule never reads "0 failed"), and the command to run for what a browser could not read carries `--program`. The Rules page lists each program's rules after the universal ones, with the page's words and a link to the page, and the search and the scope work on them. The keyboard (`j`, `k`, `]`, `[`) moves over the universal results; a pack's results can be reached with Tab.

**The engine is a second file (as built).** `npm run build` writes two JavaScript files: `index-*.js`, about 170 kB (54 kB gzipped), and `engine-modules-*.js`, about 440 kB (147 kB gzipped, as `npm run build` prints it; after run 020, which held the starter READMEs as fingerprints: it had grown from 145 to 155 kB while only reported). The first holds the page, the router, the stores, Preact and the signals, the report writers, the rule texts (the Rules page and the result rows need them), and the small parts of the engine the pages call while the person types (`estimateRequests`, `importRows`, the address normalisers). The second holds `checkSubmission`, `buildReport` and `runBatch` with everything under them: the checks, the data they read (starter READMEs, host lists, type signals), the analysers, and the Markdown, HTML, TOML and image parsers. `src/web/engine-modules.ts` names those three functions and is the only file that does; `src/web/engine.ts` loads it with `import()`. `main.tsx` starts that load right after the first render (so the form is usable first and the code arrives while the person types) and the first check awaits it, so it works however fast the person is. `loadEngine()` is the asynchronous way in (`checkProject` and the queue's run use it); `loadedEngine()` is the synchronous way for code that runs on the result of a check, such as applying a new answer to its kept facts, where the engine has necessarily loaded already. A load that fails (offline, say) is not remembered: it becomes an `EngineLoadError`, the Check and Queue pages say that the code could not be loaded and not that something that should not have happened did (`engineMissing` on the failed state), and pressing the button again tries again. A real browser may remember a failed module fetch until the page is reloaded; in Chromium the second press works (an end-to-end test shows it), and the message says to reload as well. Measured with a build plugin that sums each module's rendered size: before the split `src/checks` was 208 kB raw, `src/catalogue` 205 kB (the starter READMEs of `templates.ts` alone 54 kB), `src/analyse` 87 kB, the Markdown parser (micromark) about 137 kB, htmlparser2 and its entity table 72 kB, and the whole interface (`src/web`) 67 kB.

**Questions and the keyboard (as built).** `questions.ts` decides, as pure functions, which results take an answer (`questionOf`: an assisted rule the data has not failed by itself, waiting or already answered, including one whose page a browser could not read, since the person can open it), which are still open (`isOpen`: waiting for any answer; "not sure" counts as answered for moving on), the order the page shows them (`shownOrder`) and the steps through them (`step` for `j` and `k`, which stop at the ends; `nextOpen` for `[` and `]`, which go round). `QuestionPanel` shows the question, its hint, the evidence labels to look at and four buttons that each show their key, declare it with `aria-keyshortcuts` and say `aria-pressed`. An answer goes through `store.answer`, which calls `withAnswers` (`check-run.ts`): `buildReport` on the kept facts, so the report changes with no request. A rule answered "does not apply" stays in view (its status is `na`, but a person said so and may change it). On the Check page `y` `n` `u` `a` answer the row the keyboard is on (or the first open question when none is) and move to the next open one, `j` `k` and `[` `]` move, `c` copies the review comment, `/` goes to the form, `?` and `Escape` show and hide the list. `keys.ts` ignores a press that is typed into a field, held down, or combined with Ctrl, Alt or the system key. Every shortcut has a button. `Enter` is left for the queue (open a row). The review comment is copied through `share.ts` (the clipboard, then a selection fallback, then the text shown to copy by hand) and the report is downloaded as `shipshape-<repository>.json` through a Blob.

**The queue (as built).** `queue-store.ts` (made by `createApp` over the same transport as the check store) holds the rows, a preview, the state of the run, the filter and the sort as signals. Text pasted or chosen goes through `importRows` (the same reader the command line uses), so every column shipshape does not read is dropped at once and only how many is said; the preview (rows that can be checked, the dropped-column count, rows that cannot be used and why, the first five Code URLs, about how many GitHub requests) comes before anything runs, and "use these rows" makes them the queue. A row keeps its number in the file. `runBatch` runs the rows one after another; it gained two options for the page: `shouldPause` (asked before each row; the row being checked finishes) and `ignoreKnownLimit` (read the first row of a run although the last row's facts say too little of the limit is left, because the limit may have reset or been raised by a token; a row that really runs into the limit still stops the run). A stop at the rate limit is a state of its own (`limited`, with the reset time, shown as "the limit resets at …"), keeps every row done and goes on with Resume, which asks GitHub at once. The facts of the rows checked in this visit stay in memory, so a row opens in the Check view with `check.show` and no request, with the answers kept for it; the table's counts of questions waiting are recomputed from those facts with the answers applied (`computed`, no request), so answering in the Check view shows in the table. `queue-view.ts` has the pure parts: `summarise` (a row's verdict, findings and questions waiting), the filters (all, waiting for answers, not checked yet, each verdict), the sorts (file order, worst verdict first, most questions waiting) and `nextWaitingRow`. Between visits storage keeps the rows (only the known fields of each: the cleaner rebuilds a submission field by field and drops the rest) and the summary of each checked row, not the reports: after a reload the table shows the verdicts, "Check the rows" reads only the rows with no summary, "Check all again" reads all, and opening a row checks it again (about 7 requests) and applies its answers. Emptying the queue while it runs stops the run before its next row and a generation counter keeps the run from writing back. The page: `j` `k` move through the rows in view, `[` `]` jump to the previous and next row with questions waiting, `Enter` opens the row (not when the press is on a button or a link), `/` goes to the paste box, `?` lists them.

**The Rules page, the footer and how the interface is checked (as built).** `pages/rules.tsx` lists every rule of the catalogue grouped by area (`describeRules`), each with its title and id, its level, whether the project's files decide it or the person is asked (with the question), who it is for (`appliesLabel`), the fix advice and the pages it comes from (`citedPages`: never the pages about time records). `rules-view.ts` is the search (every word of the query must be in the rule's id, title, area, advice or question, case ignored) and the scope (every rule, version 1, later versions). The footer shows the version and the short commit the page was built from (`__COMMIT__`, a constant `vite.config.ts` fills from `git rev-parse` at build time and leaves as "unknown" when there is no git history, as in a copy of the files). `accessibility.test.tsx` audits every page in the component tests: one `h1`, no skipped heading level, every control and button and link named, one `main`, one named `nav` and one `footer`, unique ids, an `aria-controls` that names a missing element only while collapsed, a live region, a word on every status, a `:focus-visible` outline that is never turned off, `lang` and the viewport meta. The audit found one gap, now fixed: the Queue page's preview was not announced. The end-to-end tests (`e2e/`) answer GitHub, the npm registry and the picture host from the recorded fixtures with `page.route` (`e2e/recorded.ts`; every other site is aborted, so no test reaches the real network, and a request for something nobody recorded is logged and fails the flow). Playwright's `fulfill` adds CORS headers itself, so a site that blocks reading is modelled by aborting it, as the real `www.npmjs.com` does. Five flows run in Chromium: check one project (with a picture loaded by an `img` element), import a queue (personal columns shown or stored nowhere, kept over a reload, a row opened with no request), answer questions by keyboard (kept over a reload), a GitHub token reaching `api.github.com` only (and not stored unless remembered), and every page at 360 pixels wide with no sideways scrolling (which found two overflows the component tests could not).

**Storage (as built).** `storage.ts` keeps one key, `shipshape:v1`, holding the theme, the remembered token (only when the person ticked "remember"), the last form, the answers by project and the queue. Everything read is validated piece by piece, so a damaged value falls back to its default; every read, write and removal is in `try`/`catch`; a project's key (`submissionKey`: the repository, the Playable URL and the screenshot) means a changed link is another project, and only the newest 200 projects' answers are kept. A reload restores the form and the answers, not the results: a new check (about 7 GitHub requests) applies the answers by itself. The token is written only while "remember" is on (`write` drops it otherwise), is in memory otherwise, and is never in an export (which holds the theme and the answers only, and ignores a token on import), a report or a link. Settings has export, import and a two-step "clear everything".

The browser transport (`src/fetch/browser.ts`) keeps to the facts of [What a browser can and cannot learn](#what-a-browser-can-and-cannot-learn): it sees no redirect chain (the browser follows them; the final address is kept), cannot set `User-Agent`, and reads a picture's size only, with an `img` element.

## CLI

```
shipshape check <code-url> [--playable <url>] [--screenshot <url>] [--description <text>]
                           [--type <type>[,<type>]] [--previous <date>] [--answers <file.json>]
                           [--program <id>] [--json | --md | --comment] [--no-color]
shipshape batch <file.csv> [--out <folder>] [--resume] [--json | --md] [--answers <file.json>]
                           [--program <id>] [--no-color]
shipshape rules [--json] [--no-color]    list the catalogue
shipshape programs [--json] [--no-color] list the programs that have rules of their own
shipshape --help | --version
```

- Built on `node:util` `parseArgs`; no argument-parsing library. `parseCommandLine` (`cli/args.ts`) returns a command or one sentence saying what is wrong (an option that does not exist, a project type that is not one, a date that is not a date, two output forms at once, an option of `check` given to `rules`); it never throws.
- `check` prints a readable report by default (`toText`: the verdict, then the results grouped by what they need, in words, with evidence and fix), `--md` prints the full Markdown report and then the review comment, `--comment` only the review comment, ready to paste, and `--json` the versioned report. `batch` is described below.
- **`batch`** reads a file of submissions with `importRows` (`engine/import.ts`, shared with the web app), runs the rows one after another with `runBatch` (so rows that name the same repository are found, in any spelling of its address), and prints a table of the verdicts with the totals; with `--out <folder>` it also writes `row-001.md` (or `.json`) for each row, as each row finishes, and `summary.csv`. The report of a row is, by default, the full Markdown report and then the review comment; `--json` writes the JSON report. `--answers` is one file for every row.
  - **The file.** CSV, tab or semicolon separated (found from the header line), with a header row and a byte-order mark allowed, so rows pasted from a spreadsheet work. Columns are matched by name without regard to case, spaces or punctuation (`Code URL`, `code_url` and `CODE-URL` are the same; the names are data in `catalogue/import-headers.ts`): Code URL (needed), Playable URL, Screenshot, Description, Type and Previous submission date. **Every other column is dropped at once**, so a name, an email or an address in the file is never held, printed or written; only how many columns were dropped is said, and never their names. A row that cannot be used (no Code URL, a type that is not a type, a date that is not year-month-day) stops the run before a request, and all such rows are listed with their numbers.
  - **Stopping and going on.** `runBatch` stops before a row that GitHub's remaining limit cannot cover, or that ran into it. The finished rows are already on disk: each row's report is written and then `batch-state.json` (the Code URL of every row of the file, and the verdict and counts of each row done, nothing personal). `--resume` reads the state, checks it is for the same file, asks `runBatch` to skip the rows done (`skip`: they still count when rows are compared for a shared repository) and finishes the rest. A run needs `--out` to be able to continue; without it the message says nothing was saved. A new run never overwrites: it refuses a folder that holds the state of an earlier run (it says to add `--resume` or choose another) or a file it would write.
  - **Exit codes:** 0 when every row is ready, 1 when some row is not, 4 when the file or the command is wrong, or the run stopped before its last row.
  - **A program** (`--program <id>`, on `check` and `batch`; an id that is not a pack is named with the ones that are, before anything is read) is checked on every row. `batch-state.json` records it, and `--resume` refuses to continue a run with another program or none, because the finished rows were judged by the first.
  - `summary.csv` has one line for each row (`row, code_url, verdict, failed, warnings, waiting, unreadable, passed, not_applicable`); a value a spreadsheet would run as a formula (it starts with `=`, `+`, `-` or `@`) gets a quote in front of it, because a Code URL comes from a file somebody else wrote.
- `--previous 2026-11-02` is the date of an earlier submission of the same project. `DUP-PREVIOUS` shows it as evidence, and `DUP-JUSTIFIED` and `DUP-UPDATE-NEW-WORK` ask their questions only when there is a sign of an earlier submission (this date, or, in a batch, another row with the same repository); a single check without it leaves them out as not applicable.
- In the CLI the assisted questions stay open (`review`) unless an answers file maps rule ids to `yes`, `no`, `unsure` or `na`. The file is read before anything is fetched and is strict: an id that is not an assisted rule, or any other answer, is named and the check does not run, so a typo cannot leave a question open without a word. An interactive mode is a later addition.
- **Exit codes:** 0 ready, 1 needs changes, 2 not eligible, 3 undecided, 4 the check could not run. Exit 4 is a mistake in the command, an answers file that cannot be used, a failure nobody foresaw, or a repository that could not be read for a reason that is not about the project: no network, a timeout, or GitHub's limit used up. A repository that is not found, or a link that is not a repository, is a result (a failed rule, exit 1), not exit 4. Exit 4 prints one sentence on stderr and nothing on stdout; when the limit is the cause and there is no token, the sentence says how to get a higher one.
- The token comes from `GITHUB_TOKEN` only, never from an option, so it cannot be in a process list or shell history. It is sent to `api.github.com` and to no other host, and no output form contains it. Requests carry `User-Agent: shipshape/<version>`.
- The transport is built with `refuseHost: isNonPublicHost`: a link in a submission cannot send the check to `localhost` or a private address, not even through a redirect. A test runs `run` against a stub that watches every request the real transport sends and checks this, and the token rule.
- **Testable by design.** `run(argv, io, deps)` (`cli/run.ts`) takes everything it needs from the machine through `io` (what to print and where, how to read a file, the environment, whether the output is a terminal) and `deps` (a transport, a `fetch`, a clock). `cli/main.ts` only wires the real ones and sets `process.exitCode`. The tests run `check` on the recorded repositories, one for each verdict, and check the output and the exit code.
- Colour uses `node:util` `styleText` and respects `NO_COLOR` and `--no-color`, and is used only when the output is a terminal. The report layer knows nothing of colour codes: `toText` takes a `Style` function, and the shell passes one that writes codes or one that writes none. JSON, Markdown and the comment are never coloured.
- Text from a submission is made safe before it is printed (`report/plain-text.ts`): control characters, so an escape sequence in a README cannot move the cursor or retitle the window, and the characters that change the direction text reads in.
- It is released as a single-file bundle, `shipshape.mjs`, run with `node shipshape.mjs ...` (Node 22.12 or newer). Executables are a later addition. Publishing to npm needs the owner's decision and is not part of version 1.

## Build, demo and releases

- **Web app.** `vite build` writes `dist/` (an `index.html` and hashed assets). `base` is `"./"`, so the same files work at `https://thisisshashwat.github.io/shipshape/`, from any other path, and from a local file server. Hash routing means no server rewrite rules are needed. The build injects the package version and the short commit id, shown in the footer.
- **Pages demo.** `.github/workflows/pages.yml` runs on every push to the main branch and on demand: check out, set up Node, `npm ci`, `npm run build`, then `actions/configure-pages`, `actions/upload-pages-artifact` (path `dist`) and `actions/deploy-pages`, with `permissions: { contents: read, pages: write, id-token: write }` and a `concurrency` group so deployments do not overlap. The repository's Pages source must be set to "GitHub Actions" once, in the repository settings. The demo is published only from commits whose `npm test` passed in CI.
- **CLI bundle.** `vite build -c vite.cli.config.ts` is a server-side build of `src/cli/main.ts` with `ssr.noExternal: true` (every dependency is bundled), target `node22`, one output file `dist-cli/shipshape.mjs`, and a `#!/usr/bin/env node` banner. A design test of this setup produced a working single file that ran under Node, parsed its arguments with `util.parseArgs`, and printed its result. `npm test` builds it and then runs `npm run smoke:cli` (`scripts/smoke-cli.ts`) on the built file, so a broken bundle cannot reach a release: it checks the version, `rules --json`, a usage error (exit 4), and a whole check that needs no network (a Code URL that is no repository link is answered without a request), which runs the engine and the report writers from the bundle. The file is about 1.2 MB (300 kB gzipped, not minified): most of it is the rule data and the starter READMEs it compares against.
- **Releases.** `.github/workflows/release.yml` runs when a version tag is pushed: `npm ci`, `npm test`, build the bundle, and attach `shipshape.mjs` and its SHA-256 sum to the GitHub release. Tags are created by the repository owner.

## Libraries

Versions are the `latest` tags on the npm registry on 2026-12-12. Dev tools are pinned to exact versions and `package-lock.json` is committed; CI uses `npm ci`.

**Chosen**

| Library | Version | Role | Why |
|---|---|---|---|
| TypeScript | 7.0.2 | Language and the type check (`tsc --noEmit`) | The native compiler is a drop-in `tsc` and is fast. It ships no programmatic API (see below), which nothing in this chain needs. |
| Vite | 8.4.2 | Web app build, dev server, CLI bundle | One tool for the app and the single-file CLI. Transpiles TypeScript with Oxc and does not type check. |
| Preact | 11.3.0 | The web UI | A small React-like library; the interface is forms, tables and lists. |
| @preact/preset-vite | 2.10.6 | JSX and fast refresh | Supports Vite up to 8. Needs `@babel/core` 7 as a peer, which npm installs. |
| @preact/signals | 2.12.0 | UI state | Small, fine-grained, official; peer Preact 10.25 or 11. |
| Vitest | 5.1.2 | Unit and integration tests | Shares the Vite config. Requires Node `^22.12 \|\| ^24 \|\| >=26`. |
| happy-dom | 21.0.4 | DOM for component tests | Faster than jsdom; used per test file. |
| @testing-library/preact | 3.2.6 | Component tests | Peer `preact >=10`, which 11 satisfies. |
| @playwright/test | 1.66.0 | A few end-to-end smoke tests | Chromium only; network intercepted with `page.route`. |
| Biome | 2.6.10 | Format, lint, layering, cycles | One fast tool instead of ESLint plus Prettier. Its `noRestrictedImports` and `noImportCycles` enforce the layers. |
| mdast-util-from-markdown | 2.1.0 | Markdown to a syntax tree | README analysis works on the tree, not on regular expressions. |
| mdast-util-gfm | 3.1.0 | GitHub-flavoured Markdown for the tree | Tables, task lists, strikethrough, autolinks. |
| micromark-extension-gfm | 3.0.0 | The GFM syntax extension for the parser | Pairs with the line above. |
| unist-util-visit | 5.2.0 | Walk the syntax tree | Standard helper for mdast. |
| mdast-util-to-string | 4.0.0 | The text of a node | Headings and paragraphs as plain text, without image alt text or inline HTML. |
| @types/mdast | 4.0.4 | Types of the syntax tree nodes | A development dependency; the parser packages already need it. |
| htmlparser2 | 12.0.0 | Read `<img>` and `<a>` in README HTML blocks and, in the CLI, small facts from a fetched page | Small, event-based, no DOM needed. |
| image-size | 2.3.0 | The width and height of a screenshot, from its header | MIT, no dependencies, reads PNG, JPEG, GIF, WebP, AVIF, BMP, SVG and more from a `Uint8Array`, so it works in the browser and Node alike. Whether an image moves is not its job: the frame counters are written here (`analyse/image-animation.ts`). |
| smol-toml | 1.9.1 | `pyproject.toml` and `Cargo.toml` | Small, specification-compliant. |
| d3-dsv (and @types/d3-dsv 3.0.7) | 3.0.2 | CSV for the batch import and the BOM | Small, and only `parseRows` (with `dsvFormat` for the delimiter) is imported, so the bundle holds a few kilobytes. Correction of the first version of this table: the package does list dependencies (`rw`, `commander`, `iconv-lite`), but they serve its command-line programs, which shipshape does not import. |
| @types/node | 26.6.12 | Node types for the CLI, scripts and tests | The `ts7.0` tag points here. |

The GitHub API is called with `fetch`. Node's built-in `fetch`, `util.parseArgs`, `util.styleText` and `readline` cover the CLI.

**Rejected, with the reason**

| Library | Reason |
|---|---|
| A backend server | Cost, privacy, and the playable URL should be static. The CLI gives the full result. |
| A CORS proxy | Needs a server; see above. |
| Python | One TypeScript core serves both the web app and the CLI. |
| Octokit | About eight endpoints are used and the rate-limit handling is custom anyway; a typed `fetch` wrapper is smaller. |
| React, Vue, Svelte | Preact 11 is enough and the smallest. |
| ESLint and Prettier | Slower and two tools; Biome does both and enforces the layers. |
| Jest | Vitest shares the Vite pipeline and is faster. |
| jsdom | Heavier than happy-dom for the few component tests. |
| Cypress | Playwright is lighter and runs Chromium headless in CI without extra services. |
| Tailwind or a component kit | Size and a second system to learn; plain CSS with custom properties is enough for this interface. |
| remark, unified, rehype | A large plugin ecosystem for what two mdast packages do. |
| marked, markdown-it | They produce HTML or flat tokens, not a tree of nodes. |
| Commander, yargs | `util.parseArgs` covers the options this CLI has. |
| chalk, picocolors | `util.styleText` is built in. |
| papaparse | Larger than d3-dsv for the same job here. |
| zod, valibot | Only a handful of fields are read from each API response, tolerantly; small hand-written readers are enough. Revisit if the number of fields grows. |
| dependency-cruiser, madge | They resolve TypeScript through the TypeScript compiler API, which TypeScript 7.0 does not ship; Biome already enforces the layers and cycles. |
| typescript-eslint, ts-node, ts-morph | They need the TypeScript compiler API. Do not add them. |
| husky, lint-staged, semantic-release, changesets | No pre-commit hooks or release automation beyond the workflows above. |
| p-limit and similar | A concurrency limit is ten lines. |
| tsx | Node runs `.ts` files directly (type stripping) for the manual scripts. |

**Compatibility, checked 2026-12-12 with a throwaway project using exactly these versions on Node 25.9.0 and npm 11.12.1:**

- `npm install` succeeds. One warning: Vitest 5.1.2 declares support for Node `^22.12 || ^24 || >=26`, which excludes 25. The suite ran anyway. Node 25 is not a long-term-support line; use Node 24 or 26 (CI does), or Vitest 4.1.12 (supports Node 20, 22 and 24 and up) if 5.x ever fails on an odd-numbered Node.
- `tsc --noEmit` (TypeScript 7.0.2) passes with `strict`, `jsx: react-jsx`, `jsxImportSource: preact`, `moduleResolution: bundler`, `verbatimModuleSyntax`, `isolatedModules` and `noUncheckedIndexedAccess`. Two things changed from older TypeScript: `types` now defaults to an empty list, so it must name `vite/client` (and `node` where used); and importing a file with a `.ts` suffix needs `allowImportingTsExtensions` (fine with `noEmit`). This project writes `.ts` suffixes in every import so the same files also run under Node's type stripping.
- `vitest run` (5.1.2) ran a test; `vite build` (8.4.2) with the Preact preset built a TSX entry into a 13.87 kB (5.88 kB gzipped) bundle in about 100 milliseconds; `biome check` (2.6.10) passed once `dist` and `node_modules` were excluded (without that it lints the build output).
- The chain `biome check`, `tsc --noEmit`, `vitest run`, `vite build` passed in a few seconds in total.
- **TypeScript 7.0 ships no programmatic API** (7.1 is expected to add a new one). Vite uses Oxc, Vitest uses Vite, Biome has its own parser and the Preact preset uses Babel plugins, so none of them import `typescript`. Anything that does import it is out. Stay on 7.0.2: the 7.1 tags on npm are beta and release candidate.

## Scaffold checklist

The first commits of the repository set up exactly this, so that every later change starts from a green `npm test`.

1. **`package.json`**: `"private": true`, `"type": "module"`, `"engines": { "node": "^22.12.0 || ^24.0.0 || >=26.0.0" }`, exact versions for every dependency, and these scripts:
   `dev` (`vite`), `build` (`vite build`), `build:cli` (`vite build -c vite.cli.config.ts`), `preview` (`vite preview`), `check` (`biome check .`), `format` (`biome check --write .`), `typecheck` (`tsc --noEmit`), `unit` (`vitest run`), `test` (`npm run check && npm run typecheck && npm run unit && npm run build && npm run build:cli`), `test:e2e` (`playwright test`). A library from the table below is added (with its exact version) by the item that first uses it, so the scaffold installs only Preact, Vite, the Preact preset, TypeScript, Vitest, Biome, `@types/node` and Playwright.
2. **`tsconfig.json`**: `target` and `lib` `ES2023` plus `DOM` and `DOM.Iterable`; `module` `ESNext`; `moduleResolution` `bundler`; `jsx` `react-jsx` with `jsxImportSource` `preact`; `strict`; `noEmit`; `allowImportingTsExtensions`; `isolatedModules`; `verbatimModuleSyntax`; `skipLibCheck`; `noUncheckedIndexedAccess`; `types` `["vite/client", "node"]`; `include` `src`, `scripts`, `e2e` and the two Vite configs.
3. **`vite.config.ts`**: `defineConfig` imported from `vitest/config`; `plugins: [preact()]`; `base: "./"`; `test.projects`: `pure` (`src/**/*.test.ts`, `isolate: false`) and `isolated` (the two local-server tests and `src/**/*.test.tsx`), see [Tests](#tests). Component test files opt into happy-dom with a `// @vitest-environment happy-dom` comment.
4. **`vite.cli.config.ts`**: `build.ssr` `src/cli/main.ts`, `build.target` `node22`, `outDir` `dist-cli`, `ssr.noExternal` `true`, output `shipshape.mjs` with the shebang banner.
5. **`biome.json`**: schema `2.6.10`; `files.includes` excludes `dist`, `dist-cli`, `node_modules`, `fixtures`, `playwright-report`, `test-results`, `package-lock.json` and every `*.md` (Biome 2.6 would reformat the Markdown tables of the docs); `vcs.useIgnoreFile`; tab indentation and double quotes; the recommended rule set (`"preset": "recommended"`); `suspicious/noImportCycles` as `error` with `ignoreTypes: false`; `overrides` per layer with `style/noRestrictedImports` `patterns` forbidding upward imports (`**/checks/**` may not import `**/fetch/**`, and so on for each row of the layer table; `web` may not import `**/fetch/node.ts` and `cli` may not import `**/fetch/browser.ts`); and `correctness/noNodejsModules` as `error` everywhere except `src/fetch/node.ts`, `src/cli/**`, `scripts/**`, `e2e/**`, tests and the config files. The layer table was checked with a matrix of 98 import cases and 3 cycle cases (every folder importing every other folder, two levels deep, tests, the transports, `node:fs` and bare `fs`).
6. **App skeleton**: `index.html`, `src/web/main.tsx` that renders the product name, `src/model/` with the first type and one passing test, `src/cli/main.ts` that prints its version.
7. **End-to-end**: `playwright.config.ts` (Chromium, `webServer` running `npm run build` and then `vite preview` on port 4173, so the tests always run against a fresh build) and `e2e/smoke.spec.ts` that opens the page and checks the heading, so the end-to-end job has something to run.
8. **Workflows**: `ci.yml` (matrix `ubuntu-latest`, `windows-latest`, `macos-latest` with Node 24 and 26, `actions/setup-node` with `cache: npm`, `npm ci`, `npm test`; a Linux-only job that installs Chromium and runs `npm run test:e2e`), and `pages.yml` as described above. Pin the actions to their current major versions after checking the release pages.
9. **`.gitignore`**: add `dist-cli/` and `*.tsbuildinfo` to the existing list. `.gitattributes` already forces LF line endings, which the snapshot tests rely on.

Done when `npm ci && npm test` passes from a clean checkout, `npm run test:e2e` passes, and the workflows are present and valid.

