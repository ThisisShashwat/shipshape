# shipshape documentation

shipshape checks whether a project is ready to be submitted to a Hack Club You Ship, We Ship (YSWS) program, the way a reviewer checks it. These pages explain what it checks and how it is built.

| Page | Read it for |
|---|---|
| [ship-requirements.md](ship-requirements.md) | The rule catalogue: every requirement in Hack Club's public YSWS project submission guidelines, written as a rule with an id, the project types it applies to, whether it is required or recommended, whether data or a person decides it, and exactly how shipshape decides it. It ends with the coverage table that maps every section and bullet of the guidelines to the rules (or to "out of scope", with the reason). |
| [programs.md](programs.md) | The rules that single programs add on top of the universal ones (a language, a file, a host a program does not accept), each with the sentence of the program's public page it comes from; what choosing a program changes in the report and the verdict; how to make a pack of your own, in the web app's Packs page or as a file for `--program-file`; and how to add a pack to shipshape itself. |
| [architecture.md](architecture.md) | How shipshape is built: the layered modules, the data model, what a browser can and cannot check and how the interface says so, rate limits and the optional GitHub token, the recorded-fixture test strategy, how the demo and the command-line bundle are built, the libraries chosen and rejected, and the checklist for setting the project up. |

## Where to start

- **To understand a result** in a report, look up its id (for example `README-SETUP`) in the rule tables of [ship-requirements.md](ship-requirements.md). Each row says what the rule needs, how shipshape decided, and where in the guidelines it comes from.
- **To change or add a rule**, start with the catalogue section of [architecture.md](architecture.md#the-modules), then the matching table in [ship-requirements.md](ship-requirements.md). A test keeps the two in step: the rule tables and the coverage table must agree with the catalogue data.
- **To contribute code**, read the [layers and dependency rules](architecture.md#layers-and-dependency-rules) and the [scaffold checklist](architecture.md#scaffold-checklist).
- **To know what stays the same across 1.x** (the command line, the JSON report, the GitHub Action's inputs and the program pack format), read [What stays the same in 1.x](../README.md#what-stays-the-same-in-1x) in the README.

## Sources

The guidelines are written and kept by Hack Club. shipshape is an independent tool and not an official Hack Club product; its rules are a reading of the public pages, written in neutral words with each rule citing its section. If a page here and the guidelines disagree, the guidelines win.

- YSWS Project Submission Guidelines: https://hackclub.gitbook.io/ysws-project-submission-guidelines/BLBRN8LIfoCZhFV6oMNR/ysws-project-submission-guidelines
- Essay on Hack Club's Quality and Integrity process: https://news.hackclub.com/essays/quality-integrity-manager/

## Conventions

- Public text spells the name "Hack Club".
- Time records, personal details, judging people and money are out of scope; the coverage table says where each of the guidelines' sections on those falls.
