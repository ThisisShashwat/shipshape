import type { ProgramPack } from "../../model/program.ts";

export const flavorless: ProgramPack = {
	id: "flavorless",
	name: "flavorless",
	page: "https://flavorless.hackclub.com",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-FLAVORLESS-1",
			title: "No stylesheet files",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "filesAbsent",
				globs: ["*.css", "*.scss", "*.sass", "*.less"],
			},
			fix: "This program is for websites with no CSS at all, so a stylesheet does not belong in the project. Take the .css file out, and any style tags and style attributes in your HTML too: they are not files, so only you can find them.",
			says: "no css allowed - not even inline styles",
		},
		{
			id: "PROG-FLAVORLESS-2",
			title: "Written in HTML and JavaScript only",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "languagesWithin",
				allowed: ["HTML", "JavaScript"],
				minShare: 0.02,
			},
			fix: "The program asks for sites built with only HTML and JavaScript. Rewrite the parts in another language (CSS included) as HTML or JavaScript, or ask the program whether yours may stay.",
			says: "build masterpiece websites with your club only using only html and javascript",
		},
	],
};
