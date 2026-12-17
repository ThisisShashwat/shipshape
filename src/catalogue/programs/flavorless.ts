import type { ProgramPack } from "../../model/program.ts";

export const flavorless: ProgramPack = {
	id: "flavorless",
	name: "flavorless",
	page: "https://flavorless.hackclub.com",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-07-02",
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
			fix: "This program is for websites with no CSS at all, so a stylesheet does not belong in the project. Take the .css file out of the repository, and check the styling in your HTML pages too: the third rule reads them.",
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
		{
			id: "PROG-FLAVORLESS-3",
			title:
				"No style element, style attribute or stylesheet link in the pages",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "pagesWithout", feature: "css" },
			fix: "This program is for websites with no CSS at all, inline styles included. Take every style tag, every style attribute and every link to a stylesheet out of your HTML pages, and let the browser's own look show.",
			says: "no css allowed - not even inline styles",
		},
	],
};
