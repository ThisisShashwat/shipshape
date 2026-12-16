import type { ProgramPack } from "../../model/program.ts";

export const folktale: ProgramPack = {
	id: "folktale",
	name: "Folktale",
	page: "https://folktale.hackclub.com",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-16",
	rules: [
		{
			id: "PROG-FOLKTALE-1",
			title: "Written in Python",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "languagesWithin",
				allowed: ["Python"],
				minShare: 0.1,
			},
			fix: "This program is for a game written in Python. Rewrite the parts in another language as Python, or ask the program whether yours may stay.",
			says: "Learn to make a simple little game in Python, get a free sticker sheet!",
		},
	],
};
