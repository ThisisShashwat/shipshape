import { projectTypes } from "../model/project-type.ts";

/** What `shipshape --help` prints: how to use each command, the exit codes, the token, and the types. */
export function helpText(): string {
	return `shipshape checks whether a project is ready to be submitted to a Hack Club You Ship, We Ship
program, the way a reviewer does. It is an independent tool, not an official Hack Club product.

Usage
  shipshape check <code-url> [options]   check one project
  shipshape batch <file.csv> [options]   check every row of a file of submissions
  shipshape rules [--json]               list every rule that is checked
  shipshape programs [--json]            list the programs that have rules of their own
  shipshape action                       the check as a GitHub Actions job runs it (see below)
  shipshape --help | --version

Options of check
  --playable <url>        the Playable URL
  --screenshot <url>      the link to the screenshot
  --description <text>    what the project is and does
  --type <type>[,<type>]  the project's type, when it should not be worked out from the repository
  --previous <date>       the day the same project was submitted before, written 2026-11-02: the report
                          then lists the commits and the files changed after that day
  --program <id>          also check the rules of one program (shipshape programs lists them): its
                          rules are shown under its name, and a required one that fails means the
                          project needs changes
  --program-file <file>   the same, for a pack of your own: a JSON file you wrote, or exported from
                          the web app's Packs page (docs/programs.md says what it holds). Not with
                          --program; its id must not be one shipshape has rules for
  --answers <file.json>   answers to the questions only a person can answer, as a JSON object that
                          maps a rule id to yes, no, unsure or na: { "CODE-FULL": "yes" }
  --ask                   after the check, ask those questions one by one and report with your
                          answers. The questions go to standard error, so the report can still be
                          redirected. With --answers, the file is made or updated with your answers
                          and the questions it already answers are not asked again
  --compare <file.json>   a report of the same project saved earlier with --json: before the exit,
                          say on standard error what changed since then (the rules that now pass,
                          the ones that now fail or warn, the verdict). The report itself and the
                          exit code are the new check's alone
  --json                  print the report as JSON
  --md                    print the full report as Markdown, then the review comment
  --comment               print only the review comment, ready to paste
  --fix-readme            print only a starting README for the README rules that failed: what the
                          project knows filled in, a [placeholder] for the rest. It writes no file:
                          redirect it to one yourself
  --no-color              no colour in the readable report (NO_COLOR is honoured too)

Exit codes of check
  0 ready   1 needs changes   2 not eligible   3 undecided (a question is open, or something could
  not be read)   4 the check could not run (a mistake in the command, no network, or GitHub's limit)

Options of batch
  --out <folder>          write a report for each row, and summary.csv, to this folder (made if it
                          is not there; nothing in it is overwritten). A run needs it to be able to
                          continue after it stops
  --resume                continue the run whose results are in --out, after GitHub's limit stopped it
  --json | --md           the form of the report of each row (--md, the default, is the full report
                          and then the review comment)
  --answers <file.json>   the same answers for every row
  --program <id>          check every row against the rules of one program as well (a run goes on
                          with --resume only with the same program)
  --program-file <file>   the same, for a pack file of your own (a run goes on with --resume only
                          with the same file as it was)
  --no-color              no colour in the table

  The file is CSV, or tab or semicolon separated, with a header row. These columns are read, whatever
  their case, spaces or punctuation: Code URL (needed), Playable URL, Screenshot, Description, Type
  and Previous submission date. Every other column is dropped at once and never stored, so a name or
  an email in the file goes nowhere. A row that cannot be used stops the run before any request.

Exit codes of batch
  0 every row is ready   1 some row is not   4 the run could not be done, or stopped before the last
  row (the message says when GitHub's limit is over; run it again with --resume)

Action
  shipshape action checks the repository a GitHub Actions job runs in (GITHUB_REPOSITORY) and takes
  its settings from the job's environment, the inputs of the action: INPUT_PLAYABLE_URL,
  INPUT_SCREENSHOT_URL, INPUT_DESCRIPTION, INPUT_TYPES, INPUT_PROGRAM, INPUT_PROGRAM_FILE and
  INPUT_FAIL_ON (required, warnings or never: when the job fails). It prints the report, adds the
  Markdown report to the job summary, sets the verdict output, and uses the job's GITHUB_TOKEN. Use
  the action itself, not this command: the README shows the workflow.

GitHub allows 60 requests an hour without a token, and a check takes 10 to 17 of them (the newest
commits are opened a few at a time, until three of them have changed the project, at most ten). A
token with no permissions raises the limit to 5,000 and opens all ten: put it in the GITHUB_TOKEN
environment variable. It is read from there and from nowhere else, so it never appears in a command
line, and it is sent to api.github.com only.

Project types: ${projectTypes.join(", ")}
`;
}
