import type { ProgramPack } from "../../model/program.ts";

export const expedition: ProgramPack = {
	id: "expedition",
	name: "Expedition",
	page: "https://expedition.hackclub.com/hardware",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-01-01",
	rules: [
		{
			id: "PROG-EXPEDITION-1",
			title: "A JOURNAL.md in the repository",
			level: "required",
			appliesTo: ["hardware"],
			predicate: { kind: "filesPresent", globs: ["journal.md"] },
			fix: "This program wants a JOURNAL.md in the repository of a hardware project, with an entry for each stretch of work: what you worked on, a photo or screenshot of your progress, and what went wrong or comes next. Add it, and write the entries you have.",
			says: "Keep a JOURNAL.md in your GitHub repo",
		},
	],
};
