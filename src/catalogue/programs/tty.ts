import type { ProgramPack } from "../../model/program.ts";

export const tty: ProgramPack = {
	id: "tty",
	name: "tty",
	page: "https://tty.hackclub.com/rules",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-01-10",
	rules: [
		{
			id: "PROG-TTY-1",
			title: "The repository has a license file",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "filesPresent",
				// at the top only: `src/license.ts` is code, and a license that GitHub shows is in the top folder
				globs: [
					"/license",
					"/license.*",
					"/license-*",
					"/license_*",
					"/licence",
					"/licence.*",
					"/licence-*",
					"/licence_*",
					"/copying",
					"/copying.*",
					"/unlicense",
					"/unlicense.*",
				],
			},
			fix: "This program does not let a project ship until its repository has an open-source license. On GitHub choose Add file, Create new file, name it LICENSE and pick a template: MIT is the simplest choice.",
			says: "with real commit history, an open-source licence and a README you wrote (at least 200 bytes) that explains how to install and run it. Shipping is refused until the repo has all three.",
		},
	],
};
