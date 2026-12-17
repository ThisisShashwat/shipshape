import type { ProgramPack } from "../../model/program.ts";

export const cupid: ProgramPack = {
	id: "cupid",
	name: "Cupid",
	page: "https://cupid.hackclub.com",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-02-05",
	rules: [
		{
			id: "PROG-CUPID-1",
			title: "Written in Lua",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "languagesWithin", allowed: ["Lua"], minShare: 0.1 },
			fix: "This program is for LÖVE games written in Lua. Rewrite the parts in another language as Lua, or ask the program whether yours may stay.",
			says: "Code games in Lua to get coins, and exchange them for real prizes!",
		},
	],
};
