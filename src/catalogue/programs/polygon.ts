import type { ProgramPack } from "../../model/program.ts";

export const polygon: ProgramPack = {
	id: "polygon",
	name: "Polygon",
	page: "https://polygon.hackclub.com",
	readOn: "2026-12-12",
	status: "ended",
	statusObserved: "2026-12-17",
	endDate: "2026-07-31",
	rules: [
		{
			id: "PROG-POLYGON-1",
			title: "Three.js is one of the packages",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "dependenciesPresent", names: ["three"] },
			fix: "The site should be made with Three.js. Install it with npm and list it in package.json; if you load it from a script tag instead, say so in the README so the reviewer knows.",
			says: "Your website SHOULD be ONLY made by Three.js",
		},
		{
			id: "PROG-POLYGON-2",
			title: "No framework or CSS library among the packages",
			level: "recommended",
			appliesTo: "all",
			predicate: {
				kind: "dependenciesAbsent",
				names: [
					"react",
					"react-dom",
					"@react-three/fiber",
					"vue",
					"svelte",
					"@angular/core",
					"tailwindcss",
					"@tailwindcss/*",
					"bootstrap",
				],
			},
			fix: "The site should use vanilla CSS and JavaScript with Three.js. Take the framework or CSS library out of package.json and write the page without it.",
			says: "Your website SHOULD be made only using vanilla CSS and JS",
		},
	],
};
