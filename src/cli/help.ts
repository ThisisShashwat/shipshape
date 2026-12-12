import { projectTypes } from "../model/project-type.ts";

/** What `shipshape --help` prints: how to use each command, the exit codes, the token, and the types. */
export function helpText(): string {
	return `shipshape checks whether a project is ready to be submitted to a Hack Club You Ship, We Ship
program, the way a reviewer does. It is an independent tool, not an official Hack Club product.

Usage
  shipshape check <code-url> [options]   check one project
  shipshape rules [--json]               list every rule that is checked
  shipshape --help | --version

Options of check
  --playable <url>        the Playable URL
  --screenshot <url>      the link to the screenshot
  --description <text>    what the project is and does
  --type <type>[,<type>]  the project's type, when it should not be worked out from the repository
  --previous <date>       when the same project was submitted before, written 2026-11-02
  --answers <file.json>   answers to the questions only a person can answer, as a JSON object that
                          maps a rule id to yes, no, unsure or na: { "CODE-FULL": "yes" }
  --json                  print the report as JSON
  --md                    print the full report as Markdown, then the review comment
  --comment               print only the review comment, ready to paste
  --no-color              no colour in the readable report (NO_COLOR is honoured too)

Exit codes of check
  0 ready   1 needs changes   2 not eligible   3 undecided (a question is open, or something could
  not be read)   4 the check could not run (a mistake in the command, no network, or GitHub's limit)

GitHub allows 60 requests an hour without a token. A token with no permissions raises that to
5,000: put it in the GITHUB_TOKEN environment variable. It is read from there and from nowhere
else, so it never appears in a command line, and it is sent to api.github.com only.

Project types: ${projectTypes.join(", ")}
`;
}
