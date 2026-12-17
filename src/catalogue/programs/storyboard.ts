import type { ProgramPack } from "../../model/program.ts";

export const storyboard: ProgramPack = {
	id: "storyboard",
	name: "Storyboard",
	page: "https://storyboard.hackclub.com",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-02-28",
	rules: [
		{
			id: "PROG-STORYBOARD-1",
			title: "The game is on itch.io",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "hostIn", hosts: ["itch.io", "*.itch.io"] },
			fix: "The program asks you to upload your game to itch.io so that anyone can play it. Publish it there (Ren'Py can build it for the web and for download) and use the address of its itch.io page as the Playable URL.",
			says: "Upload your game to itch.io so anyone on the internet can play it!",
		},
	],
};
