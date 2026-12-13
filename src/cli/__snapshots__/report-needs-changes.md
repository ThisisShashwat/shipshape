# shipshape report

**Verdict: Needs changes.** At least one required rule is not met. Once these are fixed, the project can be resubmitted.

3 failed, 9 warnings, 15 waiting for a person, 0 could not be read, 31 passed, 53 not applicable

- Code URL: <https://github.com/FIXITPIXEL/Trendify>
- Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
- Screenshot: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
- Description: A page that shows which topics are trending today.
- Project type: web-app (detected, high confidence)
- Checked: 2026-12-12 12:00 UTC, with shipshape 0.0.0-test
- GitHub requests left: 0 of 60, the limit resets at 2026-12-13 02:51 UTC

## Results by area

### Submission fields

- **Pass** (`FIELD-CODE-URL`): A Code URL is given.
  - Code URL: <https://github.com/FIXITPIXEL/Trendify>
- **Pass** (`FIELD-PLAY-URL`): A Playable URL is given.
  - Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
- **Pass** (`FIELD-SHOT`): A screenshot link is given.
  - Screenshot: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png>
- **Pass** (`FIELD-DESC`): A description is given.
  - Description: A page that shows which topics are trending today.

### Code URL

#### Needs a person: All of the project's code is published (`CODE-FULL`)

Required rule. The repository has 0 source files and 0 git submodules. Is all of the project's code in this repository, with nothing important kept elsewhere or private?

Evidence:

- Source files by language: [none found](https://github.com/FIXITPIXEL/Trendify/tree/main) (Files in the repository, read 2026-12-12 12:00 UTC)
- Submodules and whether each is public: none
- Links to other repositories in the README: facebook/create-react-app

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 2

#### Passed (4)

- **Pass** (`CODE-URL-VALID`): The Code URL names the repository FIXITPIXEL/Trendify.
  - Code URL: <https://github.com/FIXITPIXEL/Trendify>
  - Repository: [FIXITPIXEL/Trendify](https://github.com/FIXITPIXEL/Trendify)
- **Pass** (`CODE-HOST`): The code is on GitHub.
  - Host: github.com
  - Provider: GitHub
- **Pass** (`CODE-PUBLIC`): The repository is public.
  - Repository: [FIXITPIXEL/Trendify](https://github.com/FIXITPIXEL/Trendify) (GitHub repository, read 2026-12-12 12:00 UTC)
  - Visibility: public
- **Pass** (`CODE-NOT-EMPTY`): The repository holds 10 project files.
  - Entries in the repository: [14](https://github.com/FIXITPIXEL/Trendify/tree/main) (Files in the repository, read 2026-12-12 12:00 UTC)
  - Files: .firebaserc, Docker, HELP.md, backend, firebase.json, mvnw, mvnw.cmd, package-lock.json, package.json, pom.xml

### README

#### Fail: The README explains what the project is (`README-WHAT`)

Required rule. The README is the text that came with Create React App, so it does not say what this project is.

Evidence:

- First paragraph: [This project was bootstrapped with Create React App. (8 words)](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Open the README with a short paragraph saying what the project is and who or what it is for. Put it right after the title, before the install steps.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 3; [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, software

#### Fail: The README is not an unchanged starter template (`README-NOT-TEMPLATE`)

Required rule. The README is the text that came with Create React App, with no words of its own.

Evidence:

- Closest starter: [Create React App](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)
- Share of the README that is the starter's text: 100%
- Starter sentences: 23
- Words of the README's own prose: 0

**How to fix:** Replace the text that came with your framework with your own words: what your project is, how to set it up and how to use it. The default README says nothing about your project.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 3; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 12; [Stardance: writing a README](https://stardance.hackclub.com/guides/great_readme)

#### Fail: The README is more than a stub (`README-SUBSTANCE`)

Required rule. The README has 0 words of prose of its own, not counting the text that came with Create React App (306 words): a stub (25 or more are needed).

Evidence:

- Words of prose: [0 (headings, badges, link-only lines and code are not counted, and neither is the text that came with Create React App (306 words))](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Write a little more: a few short paragraphs are enough. Cover what the project is, how to set it up and run it, and what you would like people to try.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 3; [Macondo: what is shipping](https://macondo.hackclub.com/docs/what-is-shipping)

#### Warning: The README explains how to set the project up (`README-SETUP`)

Required rule. The README is the text that came with Create React App: its set-up steps are the starter's, not this project's.

Evidence:

- Headings in the README: [Getting Started with Create React App; Available Scripts; npm start; npm test; npm run build; npm run eject; Learn More; Code Splitting; Analyzing the Bundle Size; Making a Progressive Web App; Advanced Configuration; Deployment; and 1 more](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Add an 'Installation' or 'Getting started' section with the commands that set the project up, in a code block. If there is nothing to install, say so and link to the live version.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 3; [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 4

#### Warning: The README explains how to run or use the project (`README-RUN`)

Required rule. The README is the text that came with Create React App: its usage steps are the starter's, not this project's.

Evidence:

- Headings in the README: [Getting Started with Create React App; Available Scripts; npm start; npm test; npm run build; npm run eject; Learn More; Code Splitting; Analyzing the Bundle Size; Making a Progressive Web App; Advanced Configuration; Deployment; and 1 more](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Add a 'Usage' section that says how to run or use the project: the command that starts it, or the link to the live version, and a short example of what to try first.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 3; [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, software

#### Warning: The README names the technology used (`README-TECH`)

Recommended rule. The README is the text that came with Create React App, which says nothing about what this project is made with.

Evidence:

- Closest starter: [Create React App](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Add a line or a 'Built with' section naming the languages, frameworks and tools you used. It helps reviewers, and anyone who wants to learn from your code.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, software

#### Warning: The README shows the project in a picture (`README-IMAGE`)

Recommended rule. The README has no picture of the project.

Evidence:

- Images in the README: [none](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

**How to fix:** Add a screenshot, photo or short recording near the top of the README, for example !\[the app\](docs/screenshot.png), and commit the image file to the repository.

Source: [Stardance: writing a README](https://stardance.hackclub.com/guides/great_readme); [Macondo: what is shipping](https://macondo.hackclub.com/docs/what-is-shipping)

#### Warning: The README links to the Playable URL (`README-DEMO-LINK`)

Recommended rule. The README does not link to the Playable URL. A link near the top lets anyone who opens the repository try the project in one click.

Evidence:

- Playable URL: <https://ramazancetinkaya.github.io/snake-game/> ([link](https://github.com/FIXITPIXEL/Trendify#readme); README, read 2026-12-12 12:00 UTC)
- In the README: no

**How to fix:** Put the link to the playable version near the top of the README, so anyone who opens the repository can try the project in one click.

Source: [Stardance: writing a README](https://stardance.hackclub.com/guides/great_readme)

#### Passed (1)

- **Pass** (`README-PRESENT`): The repository has a README (README.md).
  - README: [README.md](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)

### History

#### Warning: The repository has several commits (`HIST-MULTI`)

Required rule. The repository has 3 commits: a few, where 5 or more show the work step by step.

Evidence:

- Commits: [3](https://github.com/FIXITPIXEL/Trendify/commits) (Commit history, read 2026-12-12 12:00 UTC)
- First commit: 2026-11-02
- Latest commit: 2026-11-02

**How to fix:** Commit as you go: after each working step, make a commit with a short message saying what you changed. A single commit gives a reviewer no way to see how the project was built.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 4

#### Warning: The commits are spread over time (`HIST-SPREAD`)

Recommended rule. All 3 commits were made on one day (2026-11-02).

Evidence:

- First commit: 2026-11-02
- Latest commit: 2026-11-02
- Different days: [1](https://github.com/FIXITPIXEL/Trendify/commits) (Commit history, read 2026-12-12 12:00 UTC)

**How to fix:** If you worked over several sessions, commit at the end of each one so the dates show it. A project built in a single day is fine too; this is only a suggestion.

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 4 ("over time")

#### Warning: Several commits are real changes (`HIST-SIGNIFICANT`)

Recommended rule. Only 1 of the newest 3 commits change the project; the others change only README, documentation, pictures or lockfiles, or are small edits.

Evidence:

- Commits opened: [the newest 3](https://github.com/FIXITPIXEL/Trendify/commits) (Files of the newest commits, read 2026-12-12 12:00 UTC)
- Commits that change the project: 1 (each changes at least 5 lines of the project's own files)
- Commits of only README, documentation, pictures or lockfiles: 1
- Small edits to the project's files: 1
- Each commit:
  ```
  6144ed9 Add files via upload: 9 files of the project (678 lines), and README or documentation and lockfiles
  9e98368 Create backend: 1 file of the project (1 line), a small edit
  7c5797d Initial commit: only README or documentation
  ```

**How to fix:** Make each commit a real step, such as a feature, a fix or a test, rather than only README tweaks, so the history shows what you built.

#### Needs a person: The history shows the project being built step by step (`HIST-STORY`)

Recommended rule. 3 commits on 1 day. Does the history show the project being built step by step?

Evidence:

- Commit count: [3](https://github.com/FIXITPIXEL/Trendify/commits) (Commit history, read 2026-12-12 12:00 UTC)
- Dates: 2026-11-02 to 2026-11-02
- Distinct days: 1
- First-commit share: 7% of the 14 files in the repository now were in the first commit
- Author and committer date differences: none
- The last ten subjects:
  ```
  Add files via upload
  Create backend
  Initial commit
  ```

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Code URL, item 4

### License

- **Pass** (`LIC-PRESENT`): The repository has a license (MIT).
  - License: MIT ([GitHub repository](https://github.com/FIXITPIXEL/Trendify), read 2026-12-12 12:00 UTC)
  - License file: [LICENSE](https://github.com/FIXITPIXEL/Trendify/blob/main/LICENSE)
- **Pass** (`LIC-OPEN`): The license (MIT) lets others view and modify the code.
  - License: MIT ([GitHub repository](https://github.com/FIXITPIXEL/Trendify), read 2026-12-12 12:00 UTC)

### Playable URL

#### Needs a person: Anyone can open the Playable URL without signing in (`PLAY-PUBLIC`)

Required rule. Open the link in a private window: does it open for anyone, without signing in or asking for access?

Evidence:

- The link (opens in a new tab): <https://ramazancetinkaya.github.io/snake-game/>
- A sharing hint for known hosts: not a file-sharing host; no sign-in wall was seen (status 200)

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, intro; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 10

#### Needs a person: The project can be tried without building it from source (`PLAY-NO-BUILD`)

Required rule. Can the project be experienced without building it from source?

Evidence:

- The README's run path: no run or build command found in the README
- Any release, package or hosted version found: the link is a hosted site or app

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, Not acceptable, bullet 2

#### Needs a person: Anyone can try the project without technical knowledge (`PLAY-NO-TECH`)

Required rule. Could someone without technical knowledge experience the project from the link?

Evidence:

- Form of the link: a hosted site or app: opens from a link
- Quick-start command count: none found in the README
- Accounts, keys and services mentioned: none mentioned

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Playable URL, intro; [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 3

#### Needs a person: The project needs less than 2 minutes of setup (`PLAY-SETUP-TIME`)

Required rule. Does it take less than 2 minutes to get going?

Evidence:

- Quick start: no commands found in the README
- Accounts: none mentioned
- Keys: none mentioned
- File sizes: release files were not read

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 4

#### Needs a person: The project works (`PLAY-WORKS`)

Required rule. When you try it, does the main thing the project is meant to do work?

Evidence:

- A link to open it: <https://ramazancetinkaya.github.io/snake-game/>
- The reachability result: status 200, first byte after 0.1 seconds
- The README feature list: no feature list; the README opens with: This project was bootstrapped with Create React App.

Source: [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 1; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 6

#### Passed (8)

- **Pass** (`PLAY-URL-VALID`): The Playable URL is a well-formed https link.
  - Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
- **Pass** (`PLAY-NOT-LOCAL`): ramazancetinkaya.github.io is a public address.
  - Host: ramazancetinkaya.github.io
- **Pass** (`PLAY-REACHABLE`): The link loads (status 200, first byte after 0.1 seconds).
  - Final address: <https://ramazancetinkaya.github.io/snake-game/> (Playable URL, read 2026-12-12 12:00 UTC)
  - Status: 200
  - Content type: text/html; charset=utf-8
  - Time to the first byte: 0.1 seconds
- **Pass** (`PLAY-NOT-REPO`): The Playable URL is not a page of the project's repository.
  - Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
  - Code URL: <https://github.com/FIXITPIXEL/Trendify>
- **Pass** (`PLAY-FORM`): The Playable URL is a hosted site or app, an accepted form for web-app.
  - Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
  - Form of the link: a hosted site or app (github-pages)
  - Accepted for web-app: a hosted site or app
- **Pass** (`PLAY-NOT-VIDEO`): The Playable URL is not a video.
  - Playable URL: <https://ramazancetinkaya.github.io/snake-game/>
- **Pass** (`PLAY-ONE-PLATFORM`): Ways to run the project: web. One platform is enough.
  - Platforms found: web
- **Pass** (`PLAY-NOT-ALGO`): Nothing suggests a set of practice-problem solutions.
  - Repository name: Trendify
  - README title: Getting Started with Create React App
  - File names that look like problem numbers: none

### Web apps and games

- **Pass** (`WEB-NO-LOGIN`): The page's HTML shows no sign-in wall. (A page that builds its login with scripts can still ask for one: open the link to be sure.)
  - Sign-in markers found: none in the page's HTML
  - Demo credentials found: none

### Hosts

- **Pass** (`HOST-WEB-DISALLOWED`): ramazancetinkaya.github.io is not Streamlit or Render.
  - Host: ramazancetinkaya.github.io
  - Redirects: checked the final address too (ramazancetinkaya.github.io)
- **Pass** (`HOST-WEB-SLOW`): The site answered in 0.1 seconds.
  - Time to the first byte: 0.1 seconds
  - Measured: once, from the command line
- **Pass** (`HOST-WEB-EPHEMERAL`): ramazancetinkaya.github.io is not a tunnel or a development preview address.
  - Host: ramazancetinkaya.github.io
- **Pass** (`HOST-NOTEBOOK`): The Playable URL is not a hosted notebook.
  - Host: ramazancetinkaya.github.io

### Screenshot

#### Needs a person: The screenshot represents the project (`SHOT-REPRESENTS`)

Required rule. Does the image show the real project: the running app or game, a photo of the build, or a render of the model, and not a logo, banner or stock image?

Hint: A logo, banner or stock image does not count. A dark-mode capture can look very different from the light mode and still be right. For hardware, a photo of the build or a render of the model counts.

Evidence:

- The image: <https://raw.githubusercontent.com/Durburz/interphase/master/layout.png> (a PNG image, 300 × 278 pixels)
- The title: Getting Started with Create React App
- The description: A page that shows which topics are trending today.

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

#### Warning: The description says what the project is and what it is for (`DESC-CLEAR`)

Required rule. The description is 9 words: short, where 10 or more say what the project is and what it is for.

Evidence:

- Description: A page that shows which topics are trending today. (9 words)

**How to fix:** Write one to three sentences saying what the project is and what it is for, in your own words. For example: 'A web app that turns your reading list into a weekly digest.'

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Description

#### Needs a person: The project works as the description says (`DESC-MATCHES`)

Required rule. The description makes 1 claim: 0 found in the project, 1 partly, 0 not. Does the project do what the description says?

Evidence:

- The claims and where each appears in the project: partly found: "A page that shows which topics are trending today" (page: README; shows: not found; topics: not found; trending: not found; today: not found)

Source: [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criteria 6 and 7 (the feature part); [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Description

### Eligibility

#### Needs a person: The project was not built as part of paid work for Hack Club (`ELIG-NOT-PAID-WORK`)

Required rule. Nothing in the repository's owner points at paid work for Hack Club, but only the submitter knows: check that this was made on their own unpaid time.

Question: Was this made on the submitter's own unpaid time, and not as part of paid work for Hack Club?

Evidence:

- Whether the repository belongs to Hack Club's GitHub organization: no (owner: FIXITPIXEL)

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
- README match: Create React App: 100% of the README's words are that starter's text, the README is the starter's unchanged text (0 words of its own)
- First-commit share: 7% of the 14 files in the repository now were in the first commit
- Words in the name or README: none

Source: [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 3

#### Passed (1)

- **Pass** (`ELIG-FORMAT`): No block-coding file (.sb3, .sb2, .sb, .mblock, .aia) and no link to a block-coding site was found.
  - Files checked: 14 entries

### Duplicates and updates

#### Needs a person: This code was not submitted before without a good reason (`DUP-PREVIOUS`)

Required rule. Nothing shows an earlier submission of this code, but only the submitter and the program's records know: check that it was not submitted before.

Question: Is this free of an earlier submission of the same code, or is it a legitimate case?

Evidence:

- Shared Code URL in the batch: not a batch: a single check cannot see other projects
- The earlier date if given: none given

Source: [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), intro; [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), What is not allowed; [Duplicate and Updated Submissions](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/duplicate-and-updated-submissions), Attribution

### Reproducibility

#### Needs a person: Someone with little technical knowledge could recreate or try it (`REPRO-MINIMAL`)

Required rule. The README has no set-up or run commands. Following only the README, could someone with little technical knowledge get it running or recreate it?

Evidence:

- [The setup steps and the related results](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC):
  ```
  No commands were found in a setup or usage section.
  Related results:
  README-SETUP: borderline, The README is the text that came with Create React App: its set-up steps are the starter's, not this project's.
  README-RUN: borderline, The README is the text that came with Create React App: its usage steps are the starter's, not this project's.
  REPRO-DEPS: not applicable, The source files are of languages that need no dependency file (plain web pages, for one), so there is nothing to look for.
  REPRO-ENV: met, The README mentions no settings or keys that need documenting.
  ```

Source: [Required Submission Fields](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/required-submission-fields), Reproducibility, intro; [What Makes a Project "Shipped"?](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/what-makes-a-project-shipped), Universal Ship Requirements, bullet 5; [Spot-Checks](https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/spot-checks), criterion 12

#### Passed (1)

- **Pass** (`REPRO-ENV`): The README mentions no settings or keys that need documenting.
  - The README mentions: [no settings or keys](https://github.com/FIXITPIXEL/Trendify#readme) (README, read 2026-12-12 12:00 UTC)
  - Example file: none

## Rules for other kinds of project

These 53 rules are written for other kinds of project than this one, so they were not applied: `LIC-CREDIT`, `PLAY-NOT-SOURCE-RELEASE`, `GAME-DL-BUILD`, `INSTALL-STEPS`, `GAME-WEB-HOST`, `GAME-EMU-LINK`, `GAME-NO-EMU-VIDEO`, `GAME-ROBLOX`, `GAME-HOWTO`, `MOB-DEMO-FORM`, `MOB-SIDELOAD-STEPS`, `MOB-VIDEO-LAST-RESORT`, `DESK-BUILD`, `CLI-RELEASE`, `LIB-RELEASE`, `PKG-EXISTS`, `PKG-LINKED`, `CLI-ENTRY`, `LIB-DOCS`, `EXT-STORE`, `EXT-PENDING`, `EXT-STORE-LINKS`, `BOT-INVITE`, `BOT-TEST-SERVER`, `BOT-SELFHOST-EXCEPTION`, `MOD-PUBLISHED`, `MOD-FEE-FALLBACK`, `DOCK-PUBLISHED`, `DOCK-DOCKERFILE`, `LOW-EMU-RELEASE`, `CONTRIB-LINK`, `CONTRIB-LIVE`, `CONTRIB-DESC`, `SELF-INSTALL-OR-DEMO`, `HOST-VIDEO-DISALLOWED`, `HOST-VIDEO-PREFERRED`, `HW-BOM`, `HW-BOM-ALL`, `HW-BOM-SPECIFIC`, `HW-BOM-DETAILS`, `HW-PCB-FILES`, `HW-WIRING`, `HW-CAD-MODIFIABLE`, `HW-FIRMWARE`, `HW-README-BUILD`, `HW-3D-TECHNICAL`, `HW-CAD-TOOL`, `HW-COMPLETE`, `HW-PHOTO`, `DUP-SHARED-URL`, `DUP-JUSTIFIED`, `DUP-UPDATE-NEW-WORK`, `REPRO-DEPS`.
