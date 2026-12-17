import type { ProgramPack } from "../../model/program.ts";

export const bashed: ProgramPack = {
	id: "bashed",
	name: "Bashed",
	page: "https://bashed.hackclub.com",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-02-28",
	rules: [
		{
			id: "PROG-BASHED-1",
			title: "Written as shell scripts",
			level: "required",
			appliesTo: "all",
			// GitHub names Bash and Zsh scripts "Shell"; Fish is listed by its own name in case it is named so
			predicate: {
				kind: "languagesWithin",
				allowed: ["Shell", "PowerShell", "Fish", "Nushell"],
				minShare: 0.1,
			},
			fix: "This program is for shell scripts: Bash, PowerShell or Fish, and Zsh or Nushell too. Rewrite the parts in another language as scripts in one of them, or ask the program whether yours may stay.",
			says: "Bash, PowerShell and Fish are the main ones, though you can also ship something made in ZSH or Nushell.",
		},
	],
};
