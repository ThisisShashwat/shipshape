import type { ProgramPack } from "../../model/program.ts";

export const hackcraft: ProgramPack = {
	id: "hackcraft",
	name: "HackCraft",
	page: "https://hackcraft.hackclub.com",
	readOn: "2026-12-12",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2026-12-31",
	rules: [
		{
			id: "PROG-HACKCRAFT-1",
			title: "The mod is published on Modrinth",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "hostIn", hosts: ["modrinth.com"] },
			fix: "Publish the mod on Modrinth and use the link of its Modrinth page as the Playable URL.",
			says: "Publish your mod to the blocky world on Modrinth and share your source code to a platform like GitHub",
		},
		{
			id: "PROG-HACKCRAFT-2",
			title: "Not made with MCreator",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "filesAbsent", globs: ["*.mcreator"] },
			fix: "This program asks you to write the mod's code yourself, and a .mcreator file is an MCreator project. Rebuild the mod as code, with Fabric or another loader, and remove the MCreator workspace.",
			says: 'Question: "Can I use MCreator/AI?" Answer: "No. You must code the mod yourself."',
		},
	],
};
