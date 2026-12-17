# Program rule packs

The universal rules in [ship-requirements.md](ship-requirements.md) come from Hack Club's YSWS project submission guidelines and apply to every program. A **program** (a YSWS event with its own page) often adds requirements of its own: a language, a file, a host it does not accept. A **pack** is the list of those extra rules for one program, so that a reviewer for that program checks them on every project in seconds.

```
shipshape programs                                   # list the packs and their rules
shipshape check <code-url> --playable <url> --program macondo
shipshape batch rows.csv --program macondo --out results
shipshape check <code-url> --program-file my-pack.json   # a pack of your own, see below
```

In the web app the same choice is "Program rules (optional)", on the Check page and on the Queue page (it is one setting, kept in the browser). A program that has no pack here can have one you make yourself: the Packs page, or a file ([Making a pack of your own](#making-a-pack-of-your-own)). Changing it judges the check on view, and the rows of the queue read in this visit, again at once from what was already read: a pack's rules need no request of their own, except a rule about what the HTML pages hold ([below](#the-rule-predicates)), whose pages are read when the check is made with the program chosen. A program chosen on the Check page after the check has them read at that moment: the page keeps what the check read from GitHub, reads the first eight pages (no GitHub request) and judges again, saying "Checking the project" for a moment. A row of the Queue that was read before the program was chosen says in its rule's result to check the project again with the program chosen; opening the row in the Check view reads its pages. The Rules page lists every pack's rules after the universal ones, with the page's words and a link to the page and each program's status, and the packs you made under "Your packs".

## What choosing a program changes

- The pack's rules run **after** the universal ones, and their results are shown **under the program's name**, in a part of their own: in the readable report ("Rules of Macondo"), in the Markdown report, and in the JSON report as `program` (with the program's page, the day the page was read, and for every rule its title, level, the page's own words and the result, with `asks`, the question, when the rule's candidate raised one). Nothing in the universal results changes.
- The **verdict** counts them. A required pack rule that fails makes the verdict "needs changes"; a recommended one only warns; a required pack rule that could not be read, or that asks a person whether a file under another name is the thing ([below](#rules-that-read-a-name-and-what-else-may-be-the-thing)), leaves the verdict "undecided", as a universal rule does. A pack never makes a project "not eligible": that verdict belongs to the guidelines' own rules.
- The **review comment** says the project was checked against the program's rules too, and puts a failed pack rule among the changes needed, marked "(rule of Macondo)", with how to fix it.
- A pack rule is decided by data and takes no answer, with two exceptions, each a question that takes the four answers as an assisted rule's does: whether a file under another name is the thing the page asks for, only where a failure would be a guess, and whether a README in another language meets a rule whose words are English, which only a person who reads it can say: see [Rules that read a name](#rules-that-read-a-name-and-what-else-may-be-the-thing).
- A batch checks every row against the same program. A run that continues with `--resume` must name the same program as the run it continues; shipshape says so and stops if it does not.

## What a pack may say

A pack states only what the program's **public page** states. Each rule carries the sentence of the page it comes from (`says`), the page it is on, and the day the page was read (`readOn`). The words are those of the page on that day: if a page and a pack disagree, the page wins, and a pack that is out of date is a bug to report. Where the page and the universal guidelines differ (Twisted rules out a host the guidelines suggest), the pack says so under the program's name and leaves the universal results as they are.

A pack never takes up what shipshape keeps out of scope: time records, money, who the maker is, whether the code was written by a person. A program page that says things of that kind has them left out here.

**Levels** follow the guidelines' convention. A page that says something must be, must not be, is not allowed, or is not accepted gives a *required* rule; one that says should, ideally or aim for gives a *recommended* rule, which only warns.

## The rule predicates

Each pack rule is one test from a small set, run on facts every check already has (the repository, its files, its README and languages, and the address of the Playable URL), so a pack costs no request of its own. The exceptions are `pagesWithout`, `cssPresent` and `faviconPresent`: a style element, a script, an inline style or an icon written as a `data:` address is not a file, so a rule that rules them out, or that counts a style element or an icon link as CSS or a favicon, needs the text of the pages, and the check reads the first eight HTML pages (the ones nearest the top first, one request each from the host's raw files, none against the API limit) when the program chosen has such a rule that applies to the project.

| Predicate | Decides | From |
|---|---|---|
| `languagesWithin` | Every language with at least a given share of the code is one the program allows. Build scripts and config files stay under the share. | GitHub's language list |
| `filesPresent` / `filesAbsent` | A file matching one of the patterns is (or is not) in the repository. A pattern with no slash names a file in any folder, without regard to case; one that starts with a slash names a file at the top only (`/license.*` finds `LICENSE.md` and not `src/license.ts`). Files under `node_modules` and other people's code are left out. | the list of files |
| `dependenciesPresent` / `dependenciesAbsent` | A package is (or is not) declared in a `package.json` or `requirements.txt`. A name ending in `*` is a whole scope. | the package files at the top of the repository |
| `sizeAtMostKb` | The files matching a pattern add up to at most a number of kilobytes, as they sit in the repository. A kilobyte is read as 1,000 bytes; up to 1,024 it is a warning, because the page does not say which it means. | the sizes in the list of files |
| `topicsAtLeast` | The repository has at least that many topics. | the repository |
| `hostIn` / `hostNotIn` | The Playable URL is (or is not) on one of the hosts. | the Playable URL |
| `readmeMentions` / `readmeSection` / `readmeImagesAtLeast` | The README names a word, has a heading with a word in it, or shows at least that many pictures (badges do not count). A README that is not in English is asked about, with the rule's own title as the question, instead of failing for words it could not read. | the README |
| `pagesWithout` | No HTML page holds CSS (a style element, a style attribute or a link to a stylesheet) or JavaScript (a script that runs code, an event handler attribute such as `onclick`, or a `javascript:` link): `feature` is `css` or `javascript`. A script tag that holds JSON, an import map or a template is data, not code. Comments are left out. A page that holds the feature fails the rule, with the page and what it holds as the evidence; when none of the pages read does but some were not read (more than eight pages, a page too large to read in full, one that did not load, a list of files the host cut) the rule warns instead of passing; a repository with no HTML page passes, and says so. | the first eight HTML pages |
| `cssPresent` | The project has CSS of its own: a `.css` file in any folder, or an HTML page that holds a style element or a style attribute. A link to a stylesheet is not counted, since the file it names is either a `.css` file the repository holds, which the first test finds, or somebody else's (a CDN's). The files are looked at first and the pages only when there is none. A page that holds CSS of its own meets the rule, with the page and what it holds as the evidence; when none of the pages read does but some were not read (more than eight pages, a page too large to read in full, one that did not load, a list of files the host cut) the rule warns instead of failing; when every page was read and none holds any, or the repository has no page and no `.css` file, it is not met. A check made without the program chosen cannot say, and warns. | a `.css` file; else the first eight HTML pages |
| `faviconPresent` | The project has a favicon: a file named `favicon` or `icon` (any extension) or an `.ico` file in any folder, or an HTML page with a link tag whose `rel` has the word `icon` (`icon`, `shortcut icon`), whether its address is a file, another site's or a `data:` address (an emoji or an inline picture, which is no file). `apple-touch-icon` and `mask-icon` are other words and not counted. Read like `cssPresent`: the files first, the pages only when there is no file, and a page not read (or more than eight pages, a list of files the host cut) makes it a warning, not a failure. | an icon file; else the first eight HTML pages |

A rule may also have a **condition**: a Gerber file is asked of a project that has a PCB project, not of every hardware project. The three Gerber rules of Torque, Fabricate and Fallen take a board from any of four editors (the files each writes: `.kicad_pro`, `.kicad_sch` or `.kicad_pcb` for KiCad; `.eprj`, `.epro`, `.eprj2`, `.epro2`, `.eprj3`, `.epcb2`, `.esch2` or a `pcb_...` or `sch_...` JSON export with a date in its name for EasyEDA; `.brd` or `.sch` for Eagle; `.PcbDoc` or `.SchDoc` for Altium), because their pages ask for Gerbers "if you made a PCB" and name KiCad as an example; Macondo's, which asks for a file named `gerbers.zip`, stays for a KiCad project. When the condition does not hold the rule is "not applicable" and says what it is for. A rule that reads a name may have a **candidate** too, a second test of what else could be the thing: see [Rules that read a name](#rules-that-read-a-name-and-what-else-may-be-the-thing).

## The packs

Read on 2026-12-12 (UTC): Twisted, Macondo, Horizons, HackCraft, Polygon and You Spud, We Spud. Read on 2026-12-13 (UTC): Boba Drops, Swirl, flavorless, Fabricate, Fallen and Torque. Read on 2026-12-16 (UTC): tty, Storyboard, Mipmap, Bashed, Cupid, Folktale and Expedition. Every row is one rule; the last column is the page's own sentence (or, for a list, the item of it).

### Which programs are still running

Each pack records what Hack Club's [list of programs](https://hackclub.com/programs) said of its program, and the day shipshape read the list: `ongoing`, `upcoming` or `ended` as the list words it, or `unlisted` when the list has no entry for the program (You Spud, We Spud has its page on a personal domain). `shipshape programs` and the Rules page show it, for example "ended, as of 2026-12-13", and, for a program that is not over and that the list gives an end date, that date: "ongoing, ends 2026-12-30 (as of 2026-12-17)". A check against a program that is `ended` or `unlisted` says so under the program's name, in the readable report, the Markdown report and the web app: "Hack Club's list of programs shows Macondo as ended (as of 2026-12-13). Its rules stay, for a late review or a copy of a project, but more submissions are not expected." The program choice on the Check and Queue pages marks an ended program in its name ("Macondo (ended)"), before any check is made, and a running program whose end date is within the same 60 days of the app's day (UTC) says it ("Torque (ends 2026-12-30)", and for a date that has gone by "Torque (end date 2026-12-30 passed)"); the report's sentence and the list's label follow one rule, `programDeadline`. A running program says nothing unless its end date is near: when the list gives one (a pack carries it as `endDate`) and it is within 60 days of the day the report was made, or already past, the same place has one sentence, "Hack Club's list of programs gives Torque's end date as 2026-12-30 (as of 2026-12-17). That is in 13 days." (for a date that has gone by: "..., which has passed: it may no longer take submissions."). The days are counted from the day of the report, in UTC, so a saved report says the same later. A far date, no date, an upcoming program and a pack of your own say nothing. The JSON report's `program` object carries `status`, `statusObserved` and `endDate` for a pack that holds them.

**A pack stays after its program ends.** From now on a pack is made for a program that is running when its page is read. When the program ends the pack is kept and marked, not removed: late reviews, resubmissions and a maker's own copy of a project still use it. A pack is retired only on purpose, never because the list moved a program to `ended`. Macondo, Horizons and Polygon are the packs marked `ended` that were written for programs the list already gave as ended (their end dates are in July and August 2026), and Fallen joined them when the list was read again on 2026-12-16: it showed Fallen as ended, with an end date of 2026-12-14. Its pack is kept on the same footing and its page (read again the same day) is unchanged. The status says how likely it is that more submissions are coming; it never changes a rule or a verdict.

**The list and the pages were read again on 2026-12-16** (the 19 programs with a pack, 22 page copies): the visible text of every page is the same as when its pack was written, so no rule or quoted sentence changed, and Fallen is the only status that changed. The list was read once more on 2026-12-17 to record the end dates, and nothing had changed for the 19 programs: the date in the table below is the day a pack's status and end date were last recorded. Programs new on the list since the packs were written have no pack, each for a reason: Cocoa (upcoming) is a day of in-person website jams with nothing to check in a repository; Advent is daily missions on a platform, and its only rule about a project is that it may not also be submitted to another program; Explorables Challenge asks for a website with about five minutes of content per team member, which a repository cannot show; Disposition is a physical-media program whose page shows only a start screen (its documentation address is a 404); Make it count has no address on the list. Uplink (new on the list on 2026-12-17, running until 2027-03-28) is six in-person hardware hackathons whose tickets are earned by designing guided projects (Hackpad, Keyboard and Tamagotchi) on its own site, and its FAQ says custom projects are not supported: its pages state nothing a repository can show beyond what the universal hardware rules already decide. Embassy and Voyage, whose pages could now be read, state what the universal rules already decide (a README, a schematic for hardware, an open-source project). When a program ends, or a page changes, the pack and its row here change in the same commit.

| Program | Status | Ends | As of |
|---|---|---|---|
| Bashed | ongoing | 2027-02-28 | 2026-12-17 |
| Boba Drops | ongoing | none given | 2026-12-13 |
| Cupid | ongoing | 2027-02-05 | 2026-12-17 |
| Expedition | ongoing | 2027-01-01 | 2026-12-17 |
| Fabricate | ongoing | 2026-12-31 | 2026-12-17 |
| Fallen | ended | 2026-12-14 | 2026-12-17 |
| flavorless | ongoing | 2027-07-02 | 2026-12-17 |
| Folktale | ongoing | none given | 2026-12-16 |
| HackCraft | ongoing | 2026-12-31 | 2026-12-17 |
| Horizons | ended | 2026-08-31 | 2026-12-17 |
| Macondo | ended | 2026-08-15 | 2026-12-17 |
| Mipmap | ongoing | 2027-01-01 | 2026-12-17 |
| Polygon | ended | 2026-07-31 | 2026-12-17 |
| Storyboard | ongoing | 2027-02-28 | 2026-12-17 |
| Swirl | ongoing | none given | 2026-12-13 |
| Torque | ongoing | 2026-12-30 | 2026-12-17 |
| tty | ongoing | 2027-01-10 | 2026-12-17 |
| Twisted | ongoing | none given | 2026-12-13 |
| You Spud, We Spud | unlisted | none given | 2026-12-13 |

**When a program ends.** Nothing marks a pack ended by itself: the pack's `status` is what shipshape knew on the day `statusObserved`, and a report says plainly when an end date has passed ("..., which has passed: it may no longer take submissions."), so a pack that has not been marked yet is not silent. To mark it, a maintainer reads [Hack Club's list of programs](https://hackclub.com/programs) on the day and then, in one commit:

1. In `src/catalogue/programs/<id>.ts`, set `status: "ended"`, `statusObserved` to the day the list was read and `endDate` to the date the list gives (a pack keeps its date after it ends).
2. In this page, change the program's row in the table above.
3. In `src/catalogue/programs/programs.test.ts` and `src/catalogue/describe.test.ts`, add the id to the lists of ended packs that two tests pin (the program choice then says "(ended)" by itself).
4. Add a line to `CHANGELOG.md`.

The rules, the verdicts and the advice do not change when a pack is marked ended: the pack stays for a late review or a copy of a project.

### Twisted: `--program twisted`

Page: https://docs.twisted.hackclub.com/Software/shipping/

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-TWISTED-1` | required | web apps | The Playable URL is not on Render, Railway or Streamlit. | Don't use Render, Railway, Streamlit or anything that is a free trial or has loading time. |

The universal guidelines suggest Railway for a web project; this program does not accept it. "A free trial or has loading time" is not decided here: the universal host rules note slow-start hosts.

### Macondo: `--program macondo`

Page: https://macondo.hackclub.com/docs/submitting-design (the topics rule is on https://macondo.hackclub.com/docs/what-is-shipping)

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-MACONDO-1` | recommended | every project | The repository has at least one topic. | Add topics on the repo page (e.g. `hardware`, `pcb`, `keyboard`) so the project is findable. |
| `PROG-MACONDO-2` | recommended | software | A `.gitignore` file is in the repository. | A `.gitignore` that excludes `node_modules`, `.env`, build folders, etc. |
| `PROG-MACONDO-3` | recommended | hardware | The bill of materials is a file named `bom.csv`. | A BOM (Bill of Materials) as a `bom.csv` file listing every part in the build, with quantity, price, and a link to where each part can be bought. |
| `PROG-MACONDO-4` | recommended | hardware with a KiCad PCB project | A `gerbers.zip` is in the repository. | Source files of your PCB (.kicad_pro, .kicad_sch, .kicad_pcb, or EasyEDA equivalent, plus gerbers.zip) |

The page's "dependency file" and "setup instructions" lines are the universal `REPRO-DEPS` and `README-SETUP`, so the pack does not repeat them.

### Horizons: `--program horizons`

Page: https://guides.horizons.hackclub.com/guides/shipping-guide/

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-HORIZONS-1` | recommended | every project | The README names Horizons. | Ideally include that it is a project for #horizons. |
| `PROG-HORIZONS-2` | recommended | hardware | The README has a heading with "steps to reproduce". | Write a Steps to Reproduce section in your README |
| `PROG-HORIZONS-3` | recommended | mobile apps with Android files | The README names the minSdk. | list the minSdk and any permissions the app requests. |
| `PROG-HORIZONS-4` | recommended | hardware with a 3D model | The README shows at least two pictures. | Add 2 to 3 renders to the README |

### HackCraft: `--program hackcraft`

Page: https://hackcraft.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-HACKCRAFT-1` | required | every project | The Playable URL is on modrinth.com. | Publish your mod to the blocky world on Modrinth and share your source code to a platform like GitHub |
| `PROG-HACKCRAFT-2` | required | every project | No `.mcreator` workspace file is in the repository. | Question: "Can I use MCreator/AI?" Answer: "No. You must code the mod yourself." |

Only the MCreator half of that answer is checked: a `.mcreator` file is the workspace of an MCreator project. Whether code was written by a person is not something shipshape looks at.

### Polygon: `--program polygon`

Page: https://polygon.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-POLYGON-1` | recommended | every project | `three` is a declared package. | Your website SHOULD be ONLY made by Three.js |
| `PROG-POLYGON-2` | recommended | every project | No framework or CSS library (React, Vue, Svelte, Angular, `@react-three/fiber`, Tailwind, Bootstrap) is a declared package. | Your website SHOULD be made only using vanilla CSS and JS |

A site that loads Three.js from a script tag declares no package, so `PROG-POLYGON-1` warns for it; the fix says to tell the reviewer in the README.

### You Spud, We Spud: `--program spud`

Page: https://youspudwespud.sami-s.dev

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-SPUD-1` | required | every project | Every language with at least a tenth of the code is HTML, CSS or JavaScript. | Build something small with plain HTML, CSS, and JS. |
| `PROG-SPUD-2` | required | every project | None of the common frameworks, CSS libraries or bundlers (React, Vue, Svelte, Angular, Next, Nuxt, Astro, Tailwind, Bootstrap, Bulma, Vite, webpack, Rollup, Parcel, esbuild, Gulp, Grunt) is a declared package. | Build something under 10KB, no frameworks, no React, no Tailwind. |
| `PROG-SPUD-3` | required | every project | No configuration file of a framework, CSS library or bundler is in the repository. | The page lists "Build tools / bundlers" among what is not allowed. |
| `PROG-SPUD-4` | required | every project | The `.html`, `.htm`, `.css`, `.js` and `.mjs` files add up to under 10 kB. | That's the size of your real files as they sit on disk, not a gzipped or minified-then-measured number. |
| `PROG-SPUD-5` | recommended | every project | Every file of the repository together is under 10 kB. | Total size counted across all your files combined. |

`PROG-SPUD-5` is a warning, not a failure, because the page does not say whether a README or a license counts; `PROG-SPUD-4` fails only when the code alone is over. The page's lists say "frameworks (React, Vue, etc.)", so the package lists are the common names, not every one there is; a project with an unlisted framework is for the reviewer's eyes. The page's 3 kB and 1 kB tiers are not checked: which tier a maker aims for is not in the repository.

### Boba Drops: `--program boba`

Page: https://boba.hackclub.com/requirements.html (the GitHub Pages rule is on https://boba.hackclub.com)

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-BOBA-1` | required | every project | Every language with at least a twentieth of the code is HTML or CSS. | HTML & CSS only. |
| `PROG-BOBA-2` | required | every project | No `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts` or `.tsx` file is in the repository. | No JavaScript or other languages, this program is for beginners mastering the basics. |
| `PROG-BOBA-3` | recommended | every project | A `.css` file is in the repository, or a page holds a style element or a style attribute. | At least 5 HTML & CSS features. With at least one being CSS and at least one being an image. |
| `PROG-BOBA-4` | recommended | every project | A picture file (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg` or `.avif`) is in the repository. | At least 5 HTML & CSS features. With at least one being CSS and at least one being an image. |
| `PROG-BOBA-5` | recommended | every project | The Playable URL is on github.io. | Members will build their own personal website using HTML & CSS, host it on GitHub Pages, and submit it. |
| `PROG-BOBA-6` | required | every project | None of the first eight HTML pages holds a script that runs code, an event handler attribute (`onclick` and the like) or a `javascript:` link. | No JavaScript or other languages, this program is for beginners mastering the basics. |

`PROG-BOBA-3` and `PROG-BOBA-4` are warnings because a repository cannot show where styles and pictures come from: a picture may be linked from another site and still meets the page. `PROG-BOBA-3` counts a style element or a style attribute in a page as CSS, as the page does (of 181 saved repositories that have a page and no `.css` file, 163, 90 percent, held CSS of that kind in their pages). `PROG-BOBA-5` is a warning because a site on a domain of its own can be served by GitHub Pages. `PROG-BOBA-2` reads files and `PROG-BOBA-6` reads the pages themselves, because a script tag with its code inside is JavaScript with no `.js` file: of 130 saved repositories that have an HTML page and no script file, 99 (76 percent) held a script or an event handler in their pages. The page's count of five features, that each site be unique, and that the fonts and colours be readable are for a reviewer; the page's rules about who may enter and where are about people, not repositories, and a pack leaves them out.

### Swirl: `--program swirl`

Page: https://swirl.hackclub.com/pages/requirements.html

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-SWIRL-1` | required | every project | Every language with at least a twentieth of the code is HTML, CSS or JavaScript. | Frameworks and other languages are not permitted. |
| `PROG-SWIRL-2` | required | every project | None of the common frameworks or CSS frameworks (React, Vue, Svelte, Angular, Next, Nuxt, Astro, Tailwind, Bootstrap, Bulma) is a declared package. | Frameworks and other languages are not permitted. |
| `PROG-SWIRL-3` | required | every project | None of the common server or database packages (Express, Flask, Django, MongoDB, SQLite, Postgres, MySQL, Prisma, Firebase and the like) is a declared package. | It must be a static website (no backend or databases). |
| `PROG-SWIRL-4` | recommended | every project | A `.css` file is in the repository, or a page holds a style element or a style attribute. | HTML and CSS are required, JavaScript is optional. |
| `PROG-SWIRL-5` | recommended | every project | A picture file (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg` or `.avif`) is in the repository. | Have text, color, and an image |
| `PROG-SWIRL-6` | recommended | every project | A file named `favicon` or `icon` (any extension) or an `.ico` file is in the repository, or a page links an icon (a link tag with `rel="icon"`). | Have a Favicon & Title |

The three required rules are the page's "not permitted" and "must be" lines; the package lists are common names, not every one there is, so a project with an unlisted framework is for the reviewer's eyes. `PROG-SWIRL-4` to `PROG-SWIRL-6` are warnings because a repository cannot show where styles, pictures and the favicon come from (a picture on another site still meets the page); `PROG-SWIRL-4` counts a style element or a style attribute in a page as CSS, so a one-file site with its styles in a style tag meets it, and `PROG-SWIRL-6` counts a link tag with `rel="icon"` in a page as a favicon (of 257 saved repositories with an HTML page and no icon file, 78, 30 percent, link one, about two thirds of them as an emoji or inline `data:` address), so a site with an emoji favicon meets it. The page's "title" half of that line is not checked (244 of 257 of those pages, 95 percent, have a title element, so it would say little). Not checked: that the site has three pages with content, a title, and at least one "scoop" of features (a count of what the pages hold, which needs their source read), that it is recent, and that it is new since a Boba Drops submission.

### flavorless: `--program flavorless`

Page: https://flavorless.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-FLAVORLESS-1` | required | every project | No `.css`, `.scss`, `.sass` or `.less` file is in the repository. | no css allowed - not even inline styles |
| `PROG-FLAVORLESS-2` | required | every project | Every language with at least a fiftieth of the code is HTML or JavaScript. | build masterpiece websites with your club only using only html and javascript |
| `PROG-FLAVORLESS-3` | required | every project | None of the first eight HTML pages holds a style element, a style attribute or a link to a stylesheet. | no css allowed - not even inline styles |

The page rules out inline styles too, and a style tag or a style attribute is not a file, so `PROG-FLAVORLESS-1` cannot see them: `PROG-FLAVORLESS-3` reads the pages themselves. Of 181 saved repositories that have an HTML page and no stylesheet file, and so pass the first rule, 164 (91 percent) held CSS in their pages anyway (a style element, a style attribute or a link to a stylesheet), which is why the file rule alone said little. A page that links a stylesheet on another site (a CDN) is CSS too and fails. CSS that a script writes into the page when it runs (`element.style`, a stylesheet built in a script) is not in the page's text and is left to the reviewer. Also not checked: `<canvas>`, that the site is functionally complete, and the page's counts of HTML features and JavaScript functions for a larger reward.

### Fabricate: `--program fabricate`

Page: https://fabricate.hackclub.com/docs/submitting (a page drawn by script: read in a browser)

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-FABRICATE-1` | required | hardware | A file with `bom` in its name and a `.csv` ending is in the repository. | a BOM, in CSV format in the root directory, WITH LINKS |
| `PROG-FABRICATE-2` | required | hardware | A `.step` or `.stp` file is in the repository. | If you're missing a .STEP file with all of your electronics and CAD, your project will not be approved. |
| `PROG-FABRICATE-3` | required | hardware with a PCB project (KiCad, EasyEDA, Eagle or Altium) | A zip with `gerber` in its name, or any zip in a `production`, `fabrication`, `manufacturing`, `jlcpcb` or `gerber` folder, or the Gerber files themselves (`.gbr`, `.gtl` or `.gbl`), are in the repository. | the source files for your PCB, if you have one (.kicadpro, .kicadsch, gerbers.zip, etc) |
| `PROG-FABRICATE-4` | required | hardware | The README has a heading with "BOM" or "Bill of Materials" in it. | A BOM in table format at the end of the README |
| `PROG-FABRICATE-5` | required | hardware | The README shows at least one picture. | PICTURES OF YOUR PROJECT |

The page says "MISSING ANY OF THE ABOVE IS AN AUTOMATIC REJECTION" of its list of repository files and README contents, so these are required. The rules look for the files in any folder (a pattern that starts with a slash can ask for the top only, as the tty pack's license rule does; these rules were written before it and are unchanged), and a README that has the BOM table elsewhere than at the end passes `PROG-FABRICATE-4`: the position is for a reviewer, who sees the heading's place in the evidence. Not in the pack: that links in the BOM go to product pages and that it ends with a total row including shipping (the universal bill of materials rules read the table's columns), the CAD source file (".f3d, Onshape project link, etc." has no list a file name could decide), that firmware is present (the universal firmware rule), that the project is original and has a quality journal, and AI-written text, which are for a reviewer or out of scope here.

### Fallen: `--program fallen`

Page: https://fallen.hackclub.com/docs/submitting (a page drawn by script: read in a browser)

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-FALLEN-1` | recommended | hardware | A `.step` or `.stp` file is in the repository. | STEP Files (.step) for each part you've modeled |
| `PROG-FALLEN-2` | recommended | hardware | An `.f3d` or `.FCStd` file is in the repository. | The source project assembly file (.f3d, .FCStd, or a link to Onshape), including electronics |
| `PROG-FALLEN-3` | recommended | hardware with a PCB project (KiCad, EasyEDA, Eagle or Altium) | A zip with `gerber` in its name, or any zip in a `production`, `fabrication`, `manufacturing`, `jlcpcb` or `gerber` folder, or the Gerber files themselves (`.gbr`, `.gtl` or `.gbl`), are in the repository. | For KiCad that includes at least .kicad_pro, .kicad_sch, .kicad_pcb, .kicad_prl and gerbers.zip |
| `PROG-FALLEN-4` | recommended | hardware | A file with `bom` in its name and a `.csv` ending is in the repository. | A Bill of Materials (BOM) as a .csv, with a link to each item (even if you already own the item - mention it!). |
| `PROG-FALLEN-5` | recommended | hardware | The README shows at least one picture. | Screenshots of your project's: Full 3D assembly, PCB, Schematic or wiring diagram |

The page says the repository "should include" these and that "not everything above may apply to your project", so they are recommendations. `PROG-FALLEN-2` warns for an Onshape project, which the page also accepts as a link: the fix says to tell the reviewer, since a link is not a file. The page's `.kicad_prl` file (a local settings file that many projects leave out of git) is not checked. Not in the pack: the demo video of a build submission and the page's lines on journals, XP and who the author is.

### Torque: `--program torque`

Page: https://torque.hackclub.com/docs/shipping/shipping-guidelines (a page drawn by script: read in a browser)

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-TORQUE-1` | required | hardware | A `.step` or `.stp` file is in the repository. | A full CAD assembly as .STEP (plus the source file if you can) |
| `PROG-TORQUE-2` | required | hardware with a PCB project (KiCad, EasyEDA, Eagle or Altium) | A zip with `gerber` in its name, or any zip in a `production`, `fabrication`, `manufacturing`, `jlcpcb` or `gerber` folder, or the Gerber files themselves (`.gbr`, `.gtl` or `.gbl`), are in the repository. | PCB source files (KiCad project) and Gerbers, if you made a PCB |
| `PROG-TORQUE-3` | required | hardware | A file with `bom` in its name and a `.csv` ending is in the repository. | List every part and material needed to build your project, stored as a .csv (plain text, works everywhere). |
| `PROG-TORQUE-4` | recommended | hardware | The README shows at least one picture. | Renders or photos of the design |

The page says the repository "needs everything someone would need to rebuild your project", so the files are required; the README's contents it says the README "should include", so the picture is a recommendation. Not in the pack: that the project uses a motor (it is the program's one theme, and a bill of materials names motors in too many ways to decide it from a file), STL files for every printed part (whether a part is printed is not in the repository), the firmware (the universal firmware rule), the reason, price and link on each row of the bill of materials (the universal bill of materials rules read them), and the page's lines on journals, hours, funding and the demo video of a build.

### tty: `--program tty`

Page: https://tty.hackclub.com/rules

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-TTY-1` | required | all | A file named `license`, `licence`, `copying` or `unlicense` (with an extension or a suffix such as `LICENSE-MIT`) is in the top folder of the repository. | with real commit history, an open-source licence and a README you wrote (at least 200 bytes) that explains how to install and run it. Shipping is refused until the repo has all three. |

The universal rules only *recommend* a license (`LIC-PRESENT`) and fail one that does not let others view and modify the code (`LIC-OPEN`); this program refuses to take a project that has none, so the pack makes its presence required. The rule reads the top folder only (a pattern that starts with a slash, see [the predicates](#the-rule-predicates)): `src/license.ts` is code. Not in the pack: the README's 200 bytes (no rule tests a README's length, and this is the only page that states one), and the rest of the page, which is the universal rules' (a public repository, a README that explains how to install and run, a playable link that is a package, a release binary or a web page, a still screenshot).

### Storyboard: `--program storyboard`

Page: https://storyboard.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-STORYBOARD-1` | recommended | all | The Playable URL is on `itch.io` or a subdomain of it (`you.itch.io`). | Upload your game to itch.io so anyone on the internet can play it! |

The page gives the itch.io upload as a step ("publish to github + itch.io") and says what it is for, but does not say that a game elsewhere is refused, so the rule is a recommendation: it warns. The universal rules already accept an itch.io page as the Playable URL of a downloadable game; this one only tells a maker whose link is somewhere else what the program asks for. Not in the pack: that the game is a visual novel (no file says it: a Ren'Py game has `.rpy` files, but the page does not name them), and the theme, which changes every month.

### Mipmap: `--program mipmap`

Page: https://mipmap.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-MIPMAP-1` | required | all | No game engine's project file is in the repository: `project.godot`, a `.uproject`, a `.yyp`, `ProjectSettings/ProjectVersion.txt` (Unity), `game.project` (Defold) and the project files of Construct, RPG Maker and Flax. | Your challenge is to make a video game without making use of a game engine. |
| `PROG-MIPMAP-2` | required | all | The `package.json` and `requirements.txt` files do not declare Phaser, Babylon.js, PlayCanvas, Excalibur, melonJS, Ursina, Panda3D or Pyxel. | Your challenge is to make a video game without making use of a game engine. |

Both rules are one sentence of the page, read two ways: by the files an engine leaves and by the packages that call themselves an engine. The program's Docs page says the JavaScript canvas and Pygame count as engine-less, so neither is in the lists; three.js and Pixi.js draw and are not engines, so they are left out too, and so is every game library that does not use the word (a rule that failed a project for a library the program might accept would be a wrong finding on a required rule). A game engine written in a language this pack does not read (a Rust crate, a C++ library) is not found: those are for a reviewer. Not in the pack: the program's three tiers, which are about how low the graphics library is and cannot be read from a file.

### Bashed: `--program bashed`

Page: https://bashed.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-BASHED-1` | required | all | Every language with at least a tenth of the code is Shell, PowerShell, Fish or Nushell, as GitHub names them. | Bash, PowerShell and Fish are the main ones, though you can also ship something made in ZSH or Nushell. |

The page's FAQ answers "Which shells can I use?" with that sentence, and its first line asks for "a script in bash, powershell or fish", so the languages are required. GitHub names Bash and Zsh scripts Shell, so one word covers three of the five shells; a Makefile or a test script in another language stays under the tenth. Not in the pack: "available to install" (the universal rules ask a command line tool for a way to install it), and the optional challenges.

### Cupid: `--program cupid`

Page: https://cupid.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-CUPID-1` | required | all | Every language with at least a tenth of the code is Lua. | Code games in Lua to get coins, and exchange them for real prizes! |

The page describes the program as making LÖVE games in Lua (its editor writes Lua) and does not say another language is refused, the way a program that lists its languages does; the pack follows the earlier language packs and reads the language as the program's medium, so it is required, and its fix tells a maker to ask the program. A shader file under a tenth of the code stays under the share. Not in the pack: that the game is a LÖVE game (`main.lua` and `conf.lua` are how the universal type rules recognise one, and the page does not ask for them by name).

### Folktale: `--program folktale`

Page: https://folktale.hackclub.com

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-FOLKTALE-1` | required | all | Every language with at least a tenth of the code is Python. | Learn to make a simple little game in Python, get a free sticker sheet! |

The page presents the program as making a game in Python and its guide ends with "submitting your very own text adventure game in Python"; as for Cupid, the language is the program's medium and the rule is required. A Jupyter notebook is a different language to GitHub, so a project made of one fails the rule and its fix says to ask the program. Not in the pack: that the game is a text adventure (the guide's example, not a rule), the README the guide has makers write, and the Pyterm link, which the guide offers as a way to share a project and does not ask for.

### Expedition: `--program expedition`

Page: https://expedition.hackclub.com/hardware

| Rule | Level | For | What it checks | The page says |
|---|---|---|---|---|
| `PROG-EXPEDITION-1` | required | hardware | A file named `JOURNAL.md` is in the repository. | Keep a JOURNAL.md in your GitHub repo |

The pack is made from the program's hardware page, which lists "what every hardware submission needs" and includes `JOURNAL.md` by name. The rest of that list is what the universal hardware rules already ask: the README, photos, the design files, a bill of materials with specific part names, schematics or a wiring diagram, firmware, and the editable KiCad project files, so none of it is repeated here. The rule is for hardware projects only: Expedition takes software too, and its other pages state nothing a repository can show. The name is the page's, so the rule stays literal (a journal called `journal.txt` or `devlog.md` fails, and the fix says to name it `JOURNAL.md`). Not in the pack: that an entry is written roughly every hour (not in the repository: the file's contents are for a reviewer), and the page's lines on tracked time.

## Rules that read a name, and what else may be the thing

A rule that looks for a name can fail a project that has what the page asks for under another name. Fabricate, Fallen and Torque ask for "a BOM, in CSV format", "a .STEP file" and the board's Gerber files, and none of the pages gives a file name, so `parts.csv` or `output/board.zip` may be exactly that. For such a rule a pack may state a **candidate**: a second test of what else could be the thing. When the rule's own test is not met and the candidate is, the result is **needs a person**, not a failure: it says what the rule looked for and found nothing of, names what the candidate found, asks one question ("Is the bill of materials in a CSV file under another name?") and keeps the rule's fix, which says the name the page asks for. When nothing could be the thing, the rule fails as before.

**The question can be answered.** A reviewer who opens `parts.csv` and sees that it is the bill of materials says so: **yes** meets the rule, **no** fails it at its level (the rule's fix is shown) and **not sure** leaves it open; **does not apply** takes it out. The answer is made the way an assisted rule's is, and kept the same way: in the web app by the buttons or by `y`, `n`, `u` and `a` in the pack's row (kept with the other answers of the project, and in the file "Download answers for the command line" writes), on the command line by `check --ask` (it asks the pack's questions after the universal ones) and in the `--answers` file under the rule's id (`"PROG-FABRICATE-1": "yes"`), and in the JSON report as the result's `answer`, beside `asks`, the question itself. The verdict follows it: a **required** rule left as a question makes the verdict "undecided" (it blocks "ready" as an open question does) and never "needs changes"; once answered yes, a project with nothing else open is "ready"; answered no, it is "needs changes". A recommended rule only shows the question, and a no only warns. An answers file may hold an answer for any pack shipshape has, or for your own pack when it is given with `--program-file`, whichever program the check uses: an answer for a pack that is not in use is kept and not applied, and an id that no pack has is named as a mistake. A rule that failed because nothing could be the thing, or one decided without a candidate or a README in another language, takes no answer.

**A README the words cannot judge.** `PROG-FABRICATE-4` looks for the words "BOM" or "Bill of Materials" in a heading, and the three Horizons rules that read README words look for "Horizons", "Steps to Reproduce" and "minSdk". When the README is clearly not in English (a share of common English words far under a fifth, or most letters in another script), a missing English word says nothing about the project, so the rule is neither failed nor passed: the result is **needs a person**, says why ("The README does not look like it is in English ... Please read the README and decide"), and asks **"Reading the README yourself, does the project meet this rule: "<the rule's title>"?"**. The question is made from the title, so a pack of your own gets it for any rule that reads README words, with nothing to write. It takes the four answers like the candidate's question, and the verdict follows the answer in the same way (a required rule left open is "undecided"; a no is "needs changes"). A rule's candidate comes first: when the README has a heading that could be the thing (a Stückliste or a Lista de materiales), the question is the candidate's, which names the heading. A README the words did not fail for, one that could not be read at all (a timeout, a missing file) and every rule that reads a file or the repository ask nothing of this kind: a missing file is not a matter of language. The universal rules that read the same README ask the same question in the same way (see "A README that is not in English" in [ship-requirements.md](ship-requirements.md#3-readme)), so a project with a README in another language has the universal rules' questions and the pack's side by side.

| Rules | The name they read | The candidate: what else may be the thing |
|---|---|---|
| `PROG-FABRICATE-1`, `PROG-TORQUE-3`, `PROG-FALLEN-4` | a `.csv` with `bom` in its name | any other `.csv` file (a pick-and-place or drill file is named too: the person sees the name) |
| `PROG-FABRICATE-2`, `PROG-TORQUE-1`, `PROG-FALLEN-1` | a `.step` or `.stp` file | a `.stpz` or `.p21` file, or a zip named for `step`, `stp`, `cad`, `3d`, `model` or `assembly` |
| `PROG-FABRICATE-3`, `PROG-TORQUE-2`, `PROG-FALLEN-3` | Gerber files, or a zip named for them or kept in a fabrication folder | any `.zip`, `.7z` or `.rar`, or a Gerber layer that is not copper (`.gts`, `.gbs`, `.gto`, `.gbo`, `.gtp`, `.gbp`, `.gko`, `.gm1`, `.gml`, `.drl`, `.xln`) |
| `PROG-FABRICATE-4` | a README heading with BOM or Bill of Materials | a README heading with Parts, Components or Materials in it (or the same words in Spanish, Portuguese, French, German or Italian) |
| `PROG-FALLEN-2` | an `.f3d` or `.FCStd` file | the README mentions Onshape, which the page accepts as a link |

KiCad keeps a zip of the project at every save in a folder named `<project>-backups`. Those files are not the project's own output, so no file rule counts them: one real project had 24 of them and no Gerbers, and was not asked about them.

**Every required rule of the packs was read for this flaw**; these are the ones left without a candidate, and why:

- *Languages* (`PROG-BOBA-1`, `PROG-SWIRL-1`, `PROG-SPUD-1`, `PROG-FLAVORLESS-2`, `PROG-BASHED-1`, `PROG-CUPID-1`, `PROG-FOLKTALE-1`) read GitHub's share of each language, not a name.
- *A file that must not be there* (`PROG-BOBA-2`, `PROG-FLAVORLESS-1`, `PROG-SPUD-3`, `PROG-HACKCRAFT-2`, `PROG-MIPMAP-1`): the file is the thing, and no other name could excuse it. Not finding it is a pass.
- *What a page holds* (`PROG-BOBA-6`, `PROG-FLAVORLESS-3`): the text of the page is the thing. A page that was not read in full gives a warning, never a pass.
- *Packages* (`PROG-SWIRL-2`, `PROG-SWIRL-3`, `PROG-SPUD-2`, `PROG-MIPMAP-2`) fail only on a package a `package.json` or `requirements.txt` declares; *size* (`PROG-SPUD-4`) is a count.
- *A host* (`PROG-TWISTED-1`, `PROG-HACKCRAFT-1`): the page names the hosts. A file link on `cdn.modrinth.com` is not the mod's page, so `PROG-HACKCRAFT-1` stays a failure.
- *A picture* (`PROG-FABRICATE-5`): a picture is a picture; the rule counts what the README shows.
- *A license file* (`PROG-TTY-1`): the names are the ones GitHub looks for in the top folder. A license that the README only names is not a license file, and the fix says to add one.

`PROG-MACONDO-3` and `PROG-MACONDO-4` are recommendations and the page names the files (`bom.csv`, `gerbers.zip`), so they stay literal. `PROG-EXPEDITION-1` is required and the page names its file (`JOURNAL.md`) and says nothing of another name, so it stays literal too.

## What is not in a pack, and why

- **Programs that had already ended when the packs were made.** The Out to C page says the program ended on 30 September 2026 (its one checkable rule is a language list), and Slushies had a deadline of 17 April 2026. Neither was running when it was read, so neither has a pack; the format can express both (`languagesWithin`, `filesPresent`). This is not the same as a pack whose program ends later: that pack stays, see [Which programs are still running](#which-programs-are-still-running).
- **Requirements no repository check can decide.** A dark theme, "at least three routes", a CSS animation, "a mod that is new", a minimum of shapes or textures: a page that needs the source parsed, or a person's eyes, is left to the reviewer. A rule that needs a README heading in another language is asked of a person, not failed.
- **Requirements that are the universal rules again.** If a program's page repeats a guideline (a public repository, a README with setup steps), the universal rule already covers it and a pack rule would only count it twice. Voyage and Crossroads state one checkable rule each, that the code is open source, and that is the universal rule `LIC-OPEN` and the public repository rule: they have no pack. A pack of one rule is kept when its rule checks what the universal rules do not already decide the same way (tty requires the license the guidelines only encourage; Bashed, Cupid and Folktale name a language; Mipmap rules out engines; Storyboard names a host; Expedition names a file).

## Making a pack of your own

You do not have to change shipshape to check a program that has no pack here. If you run a program, or review for one, make its pack yourself, in the web app or as a file, and use it like any other:

```
shipshape check <code-url> --program-file my-pack.json
shipshape batch rows.csv --program-file my-pack.json --out results
```

The GitHub Action takes the same file as its `program-file` input, in place of `program`: put the file in the repository, add an `actions/checkout` step before the action so the job has it, and name its path (`program-file: .shipshape/my-pack.json`). The job fails with the reasons when the file is missing or is not a pack, and it is an error to give both `program` and `program-file`.

In the web app a pack of yours is listed under "Your packs" in the program choice, on the Check page and the Queue page, and is checked, shown and counted in the verdict exactly as a program's pack is (the same code runs both, and a test runs each program's pack through the editor's form and back and checks that it gives the same results). The rules of a pack are still **only what the program's public page states**: write the sentence of the page beside each rule.

### The Packs page

- **Make a pack** opens a form: the program's name, its id, its public page and the day you read it, then the rules. "Start from" lets you begin from a copy of one of the programs' packs and change it. A rule has a title, a level (required or recommended, as above), who it is for (every project, software only, or chosen kinds of project), one test (the kinds in the table above, each asking for the list or the number it needs: a list takes one item to a line), an optional second test that decides whether the rule is for this project at all, the advice for the maker, the sentence of the page it comes from, and the page that sentence is on if it is not the pack's own.
- You never type a rule's id: it is made from the pack's id and the rule's place (`PROG-<ID>-1`, `PROG-<ID>-2`, and so on), and taking a rule out renumbers the rest.
- **Save the pack** checks the pack with the same schema the built-in packs are held to and says every reason at once. A pack with a mistake is not saved, and the form stays as it was.
- **Edit**, **Export** (a JSON file, `shipshape-pack-<id>.json`, which the command line reads) and **Delete** (it asks first). **Import a pack file** takes a file made here, or by hand, and says every reason when it is not a pack. A saved pack keeps its id; for another id make a new pack.
- Packs are kept in this browser's storage (twenty at most) and are never sent anywhere. "Clear everything" on the Settings page forgets them; "Export answers" does not hold them.
- A pack's id cannot be the id of a program shipshape has rules for, nor the id of another pack of yours.

### A pack as a file

The file is one JSON object. This one is checked by a test, so it is a pack the tools accept:

```json
{
  "id": "plainfiles",
  "name": "Plain files",
  "page": "https://example.org/plain-files",
  "readOn": "2026-12-13",
  "rules": [
    {
      "id": "PROG-PLAINFILES-1",
      "title": "No framework configuration",
      "level": "required",
      "appliesTo": "all",
      "predicate": { "kind": "filesAbsent", "globs": ["vite.config.*", "webpack.config.*"] },
      "fix": "Delete the bundler's configuration file: this program takes plain HTML, CSS and JavaScript.",
      "says": "Build it with plain files, no bundlers."
    },
    {
      "id": "PROG-PLAINFILES-2",
      "title": "Gerber files beside the board",
      "level": "recommended",
      "appliesTo": ["hardware"],
      "condition": {
        "predicate": { "kind": "filesPresent", "globs": ["*.kicad_pcb"] },
        "describes": "a KiCad PCB project"
      },
      "predicate": { "kind": "filesPresent", "globs": ["gerbers.zip"] },
      "candidate": {
        "predicate": { "kind": "filesPresent", "globs": ["*.zip"] },
        "asks": "Are the Gerber files in one of those zips?"
      },
      "fix": "Export the Gerber files from KiCad, zip them as gerbers.zip and commit it beside the board.",
      "says": "Include the Gerber files of your board.",
      "page": "https://example.org/plain-files/hardware"
    }
  ]
}
```

What the file must hold (the same checks run on a pack in the editor, on an import, on the command line and on a pack kept from an earlier visit):

- `id`: lower case letters and digits, up to 24, and not the id of a program shipshape has rules for (`shipshape programs` lists them). `name`: up to 80 characters. `page`: an https address. `readOn`: a real date, `2026-12-13`.
- `status` and `statusObserved` are optional, and come as a pair: what Hack Club's list of programs says of the program (`upcoming`, `ongoing`, `ended` or `unlisted`) and the day it was read. Leave them out unless you know both; the built-in packs have them, and a pack you make from one of those in the editor starts without them.
- `endDate` is optional, a real date (`2026-12-30`), and only with a status: the end date Hack Club's list of programs gave the program on the day `statusObserved`. A report against the program says it when it is within 60 days of the day of the check, or past (see [Which programs are still running](#which-programs-are-still-running)).
- `rules`: one to forty. Each rule's `id` is `PROG-<ID>-<n>` with the pack's id in capitals and `n` its place in the list from 1. A rule may have only the fields in the example: `id`, `title` (up to 200 characters), `level`, `appliesTo`, `condition`, `predicate`, `candidate`, `fix` (20 to 400), `says` (10 to 300) and `page`. A field the format does not have is refused, so a misspelt `condition` is not silently left out. A `condition` is a `predicate` and `describes` (what the rule is for); a `candidate` is a `predicate` and `asks` (a question of up to 300 characters, [see above](#rules-that-read-a-name-and-what-else-may-be-the-thing)). The editor has no field for a candidate: a rule that came with one keeps it through an edit.
- `appliesTo`: `"all"`, `"software"` or a list of project types: web-app, game-web, game-download, game-platform, game-roblox, mobile-app, desktop-app, cli, library, browser-extension, bot, mod-plugin, docker-image, low-level, contribution, self-hosted, hardware.
- `predicate`, a condition's `predicate` and a candidate's `predicate` are one of the kinds below. A list holds one to sixty items of up to 200 characters; package names and README words are written in lower case (they are compared in lower case) and hosts as hosts (`example.com`, `*.example.com`).

| `kind` | Fields |
|---|---|
| `languagesWithin` | `allowed` (a list of languages as GitHub names them), `minShare` (over 0, up to 1: 0.1 is a tenth of the code; the editor takes a percentage) |
| `filesPresent`, `filesAbsent` | `globs` |
| `dependenciesPresent`, `dependenciesAbsent` | `names` |
| `sizeAtMostKb` | `kb` (over 0), `among` (patterns) |
| `topicsAtLeast`, `readmeImagesAtLeast` | `count` (a whole number, 1 or more) |
| `hostIn`, `hostNotIn` | `hosts` |
| `readmeMentions`, `readmeSection` | `words` |
| `pagesWithout` | `feature` (`"css"` or `"javascript"`; the editor has a menu) |
| `cssPresent`, `faviconPresent` | none: the kind alone |

On the command line the file is read first and checked before any request is made; every reason a file is not a pack is printed at once, and the exit code is 4 as for any check that could not run. `--program-file` is not taken with `--program`. A `batch` that continues with `--resume` must name the same file as it began with: its state keeps the pack's id and a fingerprint of the file, and a file that has changed since is refused with a message that says so. In the reports the pack is shown under its name, as a program's is, with its rules' ids.

## Adding a pack

These steps add a pack **to shipshape itself**, for a program many people review for; for your own use, the section above is all you need.

1. Read the program's public page on the day. Write down each sentence that states something a repository or a link can decide. **Never write a rule the page does not state.**
2. Add `src/catalogue/programs/<id>.ts` with a `ProgramPack`: the id (lower case), the name as the program writes it, the page, today's date as `readOn`, its `status` in Hack Club's list of programs and the `endDate` the list gives (when it gives one) with today's date as `statusObserved`, and the rules. Number the rules from 1 (`PROG-<ID>-1`). Give each rule its level by the convention above, advice for a teenager that says what to do (20 to 400 characters), and the page's sentence as `says`.
3. Build each rule from one predicate of the table. A new kind of test is a new predicate: add it in `src/model/program.ts`, decide it in `src/checks/program-*.ts` from the existing facts (or, as `pagesWithout`, `cssPresent` and `faviconPresent` do, from a fact a program's rule makes the check read: see `neededFacts` in `src/engine/plan.ts`), add it to the validator and to the editor's list of kinds, and test it with a pass and a failure.
4. Add the pack to `src/catalogue/programs/index.ts`, and add a pass and a failure test for each rule on recorded repositories in `src/engine/program-fixtures.test.ts` (a recorded repository with one file added is a synthetic variation, and is named so).
5. Add a section to this page. `src/catalogue/programs/programs-doc.test.ts` fails while a pack's rule ids and this page disagree.
