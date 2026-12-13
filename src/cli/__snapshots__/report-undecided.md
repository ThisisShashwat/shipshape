# shipshape report

**Verdict: Undecided.** No required rule failed, but some could not be decided yet, so this is not a pass. Answer the open questions, or run the command line tool, which can read pages that a browser is not allowed to read, and check again.

0 failed, 3 warnings, 15 waiting for a person, 1 could not be read, 40 passed, 52 not applicable

- Code URL: <https://github.com/pod4g/hiper>
- Playable URL: <https://www.npmjs.com/package/hiper>
- Screenshot: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
- Description: A command-line tool that measures how fast a web server answers.
- Project type: cli (detected, high confidence)
- Checked: 2026-12-12 12:00 UTC, with shipshape 0.0.0-test
- GitHub requests left: 54 of 60, the limit resets at 2026-12-13 03:52 UTC

## Why this is not decided yet

- Required rules wait for an answer: `CODE-FULL`, `PLAY-PUBLIC`, `PLAY-NO-BUILD`, `PLAY-NO-TECH`, `PLAY-SETUP-TIME`, `PLAY-WORKS`, `SHOT-REPRESENTS`, `DESC-MATCHES`, `ELIG-NOT-PAID-WORK`, `ELIG-NOT-SCHOOL`, `ELIG-NOT-EXT-HACKATHON`, `ELIG-ORIGINAL`, `DUP-PREVIOUS`, `REPRO-MINIMAL`.
- A required rule could not be read here: `PLAY-REACHABLE`.

## Results by area

### Submission fields

- **Pass** (`FIELD-CODE-URL`): A Code URL is given.
  - Code URL: <https://github.com/pod4g/hiper>
- **Pass** (`FIELD-PLAY-URL`): A Playable URL is given.
  - Playable URL: <https://www.npmjs.com/package/hiper>
- **Pass** (`FIELD-SHOT`): A screenshot link is given.
  - Screenshot: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
- **Pass** (`FIELD-DESC`): A description is given.
  - Description: A command-line tool that measures how fast a web server answers.

### Code URL

#### Needs a person: All of the project's code is published (`CODE-FULL`)

Required rule. The repository has 10 source files and 0 git submodules. Is all of the project's code in this repository, with nothing important kept elsewhere or private?

Evidence:

- Source files by language: [JavaScript 10 (by size: JavaScript 100%)](https://github.com/pod4g/hiper/tree/master) (Files in the repository, read 2026-12-12 12:00 UTC)
- Submodules and whether each is public: none
- Links to other repositories in the README: none

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 2

#### Passed (4)

- **Pass** (`CODE-URL-VALID`): The Code URL names the repository pod4g/hiper.
  - Code URL: <https://github.com/pod4g/hiper>
  - Repository: [pod4g/hiper](https://github.com/pod4g/hiper)
- **Pass** (`CODE-HOST`): The code is on GitHub.
  - Host: github.com
  - Provider: GitHub
- **Pass** (`CODE-PUBLIC`): The repository is public.
  - Repository: [pod4g/hiper](https://github.com/pod4g/hiper) (GitHub repository, read 2026-12-12 12:00 UTC)
  - Visibility: public
- **Pass** (`CODE-NOT-EMPTY`): The repository holds 12 project files.
  - Entries in the repository: [23](https://github.com/pod4g/hiper/tree/master) (Files in the repository, read 2026-12-12 12:00 UTC)
  - Files: .eslintrc.js, README.zh-CN.md, bin/index.js, package.json, src/analyzer/index.js, src/cli/index.js, src/index.js, src/output/index.js, src/performance/index.js, src/util/index.js
  - Source files: JavaScript 10

### README

#### Warning: The README names the technology used (`README-TECH`)

Recommended rule. The README does not say what the project is made with: no 'Built with' section, no sentence that says what it is built with, and fewer than two of its languages or packages are named.

Evidence:

- The project's languages and packages the README mentions: [JavaScript](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Add a line or a 'Built with' section naming the languages, frameworks and tools you used. It helps reviewers, and anyone who wants to learn from your code.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, software

#### Warning: The README shows the project in a picture (`README-IMAGE`)

Recommended rule. The README points at 3 pictures that do not show, so GitHub shows a broken image. 3 pictures hosted elsewhere do not load: <http://7xt9n8.com2.z0.glb.clouddn.com/hiper-logo-512.png> (it was not found); <http://7xt9n8.com2.z0.glb.clouddn.com/hiper9.png> (it was not found); <http://7xt9n8.com2.z0.glb.clouddn.com/PerformanceTiming.png> (it was not found). Fix the link, or commit the picture to the repository and point at that file.

Evidence:

- [Pictures in the README](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC):
  ```
  http://7xt9n8.com2.z0.glb.clouddn.com/hiper-logo-512.png (does not load: it was not found)
  http://7xt9n8.com2.z0.glb.clouddn.com/hiper9.png (does not load: it was not found)
  http://7xt9n8.com2.z0.glb.clouddn.com/PerformanceTiming.png (does not load: it was not found)
  ```

**How to fix:** Add a screenshot, photo or short recording near the top of the README, for example !\[the app\](docs/screenshot.png), and commit the image file to the repository.

Source: [Stardance: writing a README](https://stardance.hackclub.com/guides/great_readme); [Macondo: what is shipping](https://macondo.hackclub.com/docs/what-is-shipping)

#### Passed (7)

- **Pass** (`README-PRESENT`): The repository has a README (README.md).
  - README: [README.md](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
- **Pass** (`README-WHAT`): The README opens with a paragraph of 7 words.
  - First paragraph: [🚀 A statistical analysis tool for performance testing (7 words)](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
- **Pass** (`README-SETUP`): The section "Install" explains the setup (1 code block).
  - Section: [Install](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
  - Holds: 1 code block
- **Pass** (`README-RUN`): The README shows how to start the project (hiper --help).
  - [Run commands](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC):
    ```
    hiper --help
    hiper -n 100 "baidu.com?a=1&b=2"
    hiper -n 100 "baidu.com?a=1&b=2" --no-cache
    hiper -n 100 "baidu.com?a=1&b=2" --no-javascript
    hiper -n 100 "baidu.com?a=1&b=2" -H false
    hiper -n 100 "baidu.com?a=1&b=2" -u "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_13_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/66.0.3359.181 Safari/537.36"
    hiper -c /home/config.json
    hiper -c /home/config.js
    ```
- **Pass** (`README-NOT-TEMPLATE`): The README shares no sentence with the starter READMEs shipshape knows.
  - Starter text: [none found](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
- **Pass** (`README-SUBSTANCE`): The README has 403 words of prose.
  - Words of prose: [403 (headings, badges, link-only lines and code are not counted)](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
- **Pass** (`README-DEMO-LINK`): The README does not link to the Playable URL, but it names the package in a command, which is how a reader uses it.
  - Playable URL: <https://www.npmjs.com/package/hiper> ([link](https://github.com/pod4g/hiper#readme); README, read 2026-12-12 12:00 UTC)
  - In the README: no link, the package is named
  - Command naming it: npm install hiper -g

### History

#### Needs a person: The history shows the project being built step by step (`HIST-STORY`)

Recommended rule. 42 commits on 8 days. Does the history show the project being built step by step?

Evidence:

- Commit count: [42](https://github.com/pod4g/hiper/commits) (Commit history, read 2026-12-12 12:00 UTC)
- Dates: 2018-06-06 to 2020-07-20
- Distinct days: 8
- First-commit share: 100% of the 15 files in the repository now were in the first commit
- Author and committer date differences: none
- The last ten subjects:
  ```
  Merge pull request #36 from Jason-Cooke/patch-1
  docs: fix typo
  Merge pull request #26 from dlowder/feature/no-banner
  Adds support for disabling banner in output
  update readme
  optimized code and update version
  fix #19
  update readme
  ```
  (2 more lines not shown)

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 4

#### Passed (3)

- **Pass** (`HIST-MULTI`): The repository has 42 commits.
  - Commits: [42](https://github.com/pod4g/hiper/commits) (Commit history, read 2026-12-12 12:00 UTC)
  - First commit: 2018-06-06
  - Latest commit: 2020-07-20
- **Pass** (`HIST-SPREAD`): The commits were made on 8 different days, from 2018-06-06 to 2020-07-20.
  - First commit: 2018-06-06
  - Latest commit: 2020-07-20
  - Different days: [8](https://github.com/pod4g/hiper/commits) (Commit history, read 2026-12-12 12:00 UTC)
- **Pass** (`HIST-SIGNIFICANT`): 3 of the newest 6 commits change the project (at least 5 lines of its own files each).
  - Commits opened: [the newest 6, as many as it took to find 3 that change the project (the other 4 of the newest 10 were not opened, to save requests; a GitHub token opens all 10)](https://github.com/pod4g/hiper/commits) (Files of the newest commits, read 2026-12-12 12:00 UTC)
  - Commits that change the project: 3 (each changes at least 5 lines of the project's own files)
  - Commits of only README, documentation, pictures or lockfiles: 3
  - Small edits to the project's files: 0
  - Each commit:
    ```
    761cb97 Merge pull request #36 from Jason-Cooke/patch-1: only README or documentation
    dba656f docs: fix typo: only README or documentation
    90171c8 Merge pull request #26 from dlowder/feature/no-banner: 3 files of the project (44 lines)
    c9f5827 Adds support for disabling banner in output: 3 files of the project (44 lines)
    3fa9a18 update readme: only README or documentation
    092690a optimized code and update version: 2 files of the project (101 lines)
    ```

### License

- **Pass** (`LIC-PRESENT`): The repository has a license (MIT).
  - License: MIT ([GitHub repository](https://github.com/pod4g/hiper), read 2026-12-12 12:00 UTC)
  - License file: [LICENSE](https://github.com/pod4g/hiper/blob/master/LICENSE)
- **Pass** (`LIC-OPEN`): The license (MIT) lets others view and modify the code.
  - License: MIT ([GitHub repository](https://github.com/pod4g/hiper), read 2026-12-12 12:00 UTC)

### Playable URL

#### Needs a person: Anyone can open the Playable URL without signing in (`PLAY-PUBLIC`)

Required rule. Open the link in a private window: does it open for anyone, without signing in or asking for access?

Evidence:

- The link (opens in a new tab): <https://www.npmjs.com/package/hiper>
- A sharing hint for known hosts: not a file-sharing host; a bot-protection page answered (Cloudflare (cf-mitigated: challenge)), so shipshape could not open the link itself

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, intro; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 10

#### Could not be read: The Playable URL loads (`PLAY-REACHABLE`)

Required rule. A bot-protection page answered (Cloudflare (cf-mitigated: challenge)). A person's browser may pass it and shipshape cannot, so open the link to see.

Could not be read: a bot-protection page answered (Cloudflare (cf-mitigated: challenge); Cloudflare (the page is titled "Just a moment...")), which a person's browser may pass and shipshape cannot.

Evidence:

- Final address: <https://www.npmjs.com/package/hiper> (Playable URL, read 2026-12-12 12:00 UTC)
- Status: 403
- Content type: text/html; charset=UTF-8
- Time to the first byte: 0.1 seconds
- Protection: Cloudflare (cf-mitigated: challenge); Cloudflare (the page is titled "Just a moment...")

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 10

#### Needs a person: The project can be tried without building it from source (`PLAY-NO-BUILD`)

Required rule. Can the project be experienced without building it from source?

Evidence:

- The README's run path: run: hiper --help; hiper -n 100 "baidu.com?a=1&b=2"; hiper -n 100 "baidu.com?a=1&b=2" --no-cache; and 5 more
- Any release, package or hosted version found: the link is a package page

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, Not acceptable, bullet 2

#### Needs a person: Anyone can try the project without technical knowledge (`PLAY-NO-TECH`)

Required rule. Could someone without technical knowledge experience the project from the link?

Evidence:

- Form of the link: a package page: needs a terminal to install
- Quick-start command count: 9 commands (npm install hiper -g; hiper --help; hiper -n 100 "baidu.com?a=1&b=2"; and 6 more)
- Accounts, keys and services mentioned: accounts: login; keys: token, .env

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, intro; [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 3

#### Needs a person: The project needs less than 2 minutes of setup (`PLAY-SETUP-TIME`)

Required rule. Does it take less than 2 minutes to get going?

Evidence:

- Quick start: npm install hiper -g; hiper --help; hiper -n 100 "baidu.com?a=1&b=2"; hiper -n 100 "baidu.com?a=1&b=2" --no-cache; hiper -n 100 "baidu.com?a=1&b=2" --no-javascript; and 4 more
- Accounts: login
- Keys: token, .env
- File sizes: no built release file

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 4

#### Needs a person: The project works (`PLAY-WORKS`)

Required rule. When you try it, does the main thing the project is meant to do work?

Evidence:

- A link to open it: <https://www.npmjs.com/package/hiper>
- The reachability result: status 403: a bot-protection page answered (Cloudflare (cf-mitigated: challenge)), so shipshape could not see the site itself
- The README feature list: no feature list; the README opens with: 🚀 A statistical analysis tool for performance testing

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 1; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 6

#### Passed (7)

- **Pass** (`PLAY-URL-VALID`): The Playable URL is a well-formed https link.
  - Playable URL: <https://www.npmjs.com/package/hiper>
- **Pass** (`PLAY-NOT-LOCAL`): npmjs.com is a public address.
  - Host: npmjs.com
- **Pass** (`PLAY-NOT-REPO`): The Playable URL is not a page of the project's repository.
  - Playable URL: <https://www.npmjs.com/package/hiper>
  - Code URL: <https://github.com/pod4g/hiper>
- **Pass** (`PLAY-FORM`): The Playable URL is a package page, an accepted form for cli.
  - Playable URL: <https://www.npmjs.com/package/hiper>
  - Form of the link: a package page (npm)
  - Accepted for cli: a package page; a GitHub release
- **Pass** (`PLAY-NOT-VIDEO`): The Playable URL is not a video.
  - Playable URL: <https://www.npmjs.com/package/hiper>
- **Pass** (`PLAY-ONE-PLATFORM`): Ways to run the project: any (a package). One platform is enough.
  - Platforms found: any (a package)
- **Pass** (`PLAY-NOT-ALGO`): Nothing suggests a set of practice-problem solutions.
  - Repository name: hiper
  - README title: Hiper
  - File names that look like problem numbers: none

### Command-line tools and libraries

- **Pass** (`CLI-RELEASE`): The Playable URL is a page on npm, a package host.
  - Playable URL: <https://www.npmjs.com/package/hiper>
  - Package host: npm
- **Pass** (`PKG-EXISTS`): npm has a package named hiper.
  - Registry answer: [npm answered 200 for hiper](https://www.npmjs.com/package/hiper)
- **Pass** (`PKG-LINKED`): The package's homepage link names this repository, so it is the project's package.
  - Code URL: <https://github.com/pod4g/hiper>
  - Links in the package: homepage: <https://github.com/pod4g/hiper>
- **Pass** (`CLI-ENTRY`): The package declares the command hiper (in the published package and package.json).
  - Commands in the published package: hiper
  - Commands in package.json: hiper

### Hosts

- **Pass** (`HOST-NOTEBOOK`): The Playable URL is not a hosted notebook.
  - Host: npmjs.com

### Screenshot

#### Needs a person: The screenshot represents the project (`SHOT-REPRESENTS`)

Required rule. Does the image show the real project: the running app or game, a photo of the build, or a render of the model, and not a logo, banner or stock image?

Hint: A logo, banner or stock image does not count. A dark-mode capture can look very different from the light mode and still be right. For hardware, a photo of the build or a render of the model counts.

Evidence:

- The image: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png> (a PNG image, 300 × 278 pixels)
- The title: Hiper
- The description: A command-line tool that measures how fast a web server answers.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Screenshot, intro and bullets; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 9; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), Disputing verdicts, bullet 1

#### Passed (5)

- **Pass** (`SHOT-IMAGE-TYPE`): The link gives a PNG image file.
  - Screenshot link: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
  - What the file is: a PNG image, 300 × 278 pixels
  - Content type: image/png
  - File size: 19 kB
- **Pass** (`SHOT-STATIC`): The image is a still picture.
  - Screenshot link: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
  - What the file is: a PNG image, 300 × 278 pixels
  - Content type: image/png
  - File size: 19 kB
- **Pass** (`SHOT-LOADS`): The image loads (status 200).
  - Screenshot link: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
  - What the file is: a PNG image, 300 × 278 pixels
  - Content type: image/png
  - File size: 19 kB
  - Status: 200
- **Pass** (`SHOT-STABLE`): Nothing in the link suggests it expires (it is on raw.githubusercontent.com).
  - Screenshot link: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
  - Host: raw.githubusercontent.com
- **Pass** (`SHOT-SIZE`): The image is big enough to see (300 × 278 pixels).
  - Screenshot link: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
  - What the file is: a PNG image, 300 × 278 pixels
  - Content type: image/png
  - File size: 19 kB

### Description

#### Needs a person: The project works as the description says (`DESC-MATCHES`)

Required rule. The description makes 1 claim: 0 found in the project, 1 partly, 0 not. Does the project do what the description says?

Evidence:

- The claims and where each appears in the project: partly found: "A command-line tool that measures how fast a web server answers" (command: not found; line: not found; measures: README; server: not found; answers: not found)

Source: [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criteria 6 and 7 (the feature part); [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Description

#### Passed (1)

- **Pass** (`DESC-CLEAR`): The description is 11 words.
  - Description: A command-line tool that measures how fast a web server answers. (11 words)

### Eligibility

#### Needs a person: The project was not built as part of paid work for Hack Club (`ELIG-NOT-PAID-WORK`)

Required rule. Nothing in the repository's owner points at paid work for Hack Club, but only the submitter knows: check that this was made on their own unpaid time.

Question: Was this made on the submitter's own unpaid time, and not as part of paid work for Hack Club?

Evidence:

- Whether the repository belongs to Hack Club's GitHub organization: no (owner: pod4g)

Source: [Project Exceptions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/project-exceptions), Paid Hack Club work; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 5

#### Needs a person: The project was not made as a school assignment (`ELIG-NOT-SCHOOL`)

Required rule. No word that points at a school assignment was found in the README or description, but only the submitter knows: check that this is not one.

Question: Is this free of any school assignment?

Evidence:

- Keyword hits: none
- Repository name: not in the form GitHub Classroom gives

Source: [Project Exceptions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/project-exceptions), School Assignments; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 4

#### Needs a person: The project was not made for another organization's hackathon (`ELIG-NOT-EXT-HACKATHON`)

Required rule. Nothing in the README, description, links or topics points at a hackathon, but only the submitter knows: check that this was not made for a hackathon that is not Hack Club's. If it was, say whether it was registered in a Hack Club program before the hackathon began, or continued after it.

Question: Was this made outside any hackathon that is not Hack Club's, or does one of the two exceptions apply?

Evidence:

- Keyword hits: none
- Links to hackathon sites: none
- Repository topics: none about a hackathon

Source: [Project Exceptions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/project-exceptions), External Hackathons, intro and items 1 and 2

#### Needs a person: The project is original work, beyond any tutorial it started from (`ELIG-ORIGINAL`)

Required rule. Here is what is known about where the project started. shipshape cannot tell whose work it is: check that it shows the submitter's own work beyond any tutorial or source it started from.

Question: Does the project show the submitter's own work beyond any tutorial or source it started from?

Evidence:

- Fork or template origin: neither a fork nor made from a template
- README match: no starter text matched
- First-commit share: 100% of the 15 files in the repository now were in the first commit
- Words in the name or README: none

Source: [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 3

#### Passed (1)

- **Pass** (`ELIG-FORMAT`): No block-coding file (.sb3, .sb2, .sb, .mblock, .aia) and no link to a block-coding site was found.
  - Files checked: 23 entries

### Duplicates and updates

#### Needs a person: This code was not submitted before without a good reason (`DUP-PREVIOUS`)

Required rule. Nothing shows an earlier submission of this code, but only the submitter and the program's records know: check that it was not submitted before.

Question: Is this free of an earlier submission of the same code, or is it a legitimate case?

Evidence:

- Shared Code URL in the batch: not a batch: a single check cannot see other projects
- The earlier date if given: none given

Source: [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), intro; [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), What is not allowed; [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), Attribution

### Reproducibility

#### Warning: Required settings and keys are documented with example values (`REPRO-ENV`)

Recommended rule. The README mentions settings or keys (.env, token), but there is no .env.example and no example values in the README.

Evidence:

- The README mentions: [.env, token](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC)
- Example file: none

**How to fix:** List the settings and keys the project needs in the README, and commit an .env.example with made-up example values (never your real keys), so people know what to fill in.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility; [Stardance: writing a README](https://stardance.hackclub.com/guides/great_readme)

#### Needs a person: Someone with little technical knowledge could recreate or try it (`REPRO-MINIMAL`)

Required rule. The README has 22 set-up or run command lines. Following only the README, could someone with little technical knowledge get it running or recreate it?

Evidence:

- [The setup steps and the related results](https://github.com/pod4g/hiper#readme) (README, read 2026-12-12 12:00 UTC):
  ```
  Commands in the setup and usage sections:
  npm install hiper -g
  hiper --help
  Usage: hiper [options] [url]
  🚀 A statistical analysis tool for performance testing
  Options:
  -v, --version output the version number
  -n, --count <n> specified loading times (default: 20)
  ```
  (14 more lines not shown)

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, intro; [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 5; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 12

#### Passed (1)

- **Pass** (`REPRO-DEPS`): The dependencies are declared (package.json).
  - Source files: [JavaScript 10](https://github.com/pod4g/hiper/tree/master) (Files in the repository, read 2026-12-12 12:00 UTC)
  - Dependency files: package.json

## Rules for other kinds of project

These 52 rules are written for other kinds of project than this one, so they were not applied: `LIC-CREDIT`, `PLAY-NOT-SOURCE-RELEASE`, `WEB-NO-LOGIN`, `GAME-DL-BUILD`, `INSTALL-STEPS`, `GAME-WEB-HOST`, `GAME-EMU-LINK`, `GAME-NO-EMU-VIDEO`, `GAME-ROBLOX`, `GAME-HOWTO`, `MOB-DEMO-FORM`, `MOB-SIDELOAD-STEPS`, `MOB-VIDEO-LAST-RESORT`, `DESK-BUILD`, `LIB-RELEASE`, `LIB-DOCS`, `EXT-STORE`, `EXT-PENDING`, `EXT-STORE-LINKS`, `BOT-INVITE`, `BOT-TEST-SERVER`, `BOT-SELFHOST-EXCEPTION`, `MOD-PUBLISHED`, `MOD-FEE-FALLBACK`, `DOCK-PUBLISHED`, `DOCK-DOCKERFILE`, `LOW-EMU-RELEASE`, `CONTRIB-LINK`, `CONTRIB-LIVE`, `CONTRIB-DESC`, `SELF-INSTALL-OR-DEMO`, `HOST-WEB-DISALLOWED`, `HOST-WEB-SLOW`, `HOST-WEB-EPHEMERAL`, `HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED`, `HW-BOM`, `HW-BOM-ALL`, `HW-BOM-SPECIFIC`, `HW-BOM-DETAILS`, `HW-PCB-FILES`, `HW-WIRING`, `HW-CAD-MODIFIABLE`, `HW-FIRMWARE`, `HW-README-BUILD`, `HW-3D-TECHNICAL`, `HW-CAD-TOOL`, `HW-COMPLETE`, `HW-PHOTO`, `DUP-SHARED-URL`, `DUP-JUSTIFIED`, `DUP-UPDATE-NEW-WORK`.
