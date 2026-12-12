import type { ProgramPack } from "../../model/program.ts";

/** The words of the page that name the three groups that are not allowed: frameworks, CSS libraries, build tools and bundlers. */
const frameworks = [
	"react",
	"react-dom",
	"preact",
	"vue",
	"svelte",
	"solid-js",
	"@angular/core",
	"next",
	"nuxt",
	"astro",
];
const cssLibraries = ["tailwindcss", "@tailwindcss/*", "bootstrap", "bulma"];
const buildTools = [
	"vite",
	"webpack",
	"rollup",
	"parcel",
	"esbuild",
	"gulp",
	"grunt",
];

const codeFiles = ["*.html", "*.htm", "*.css", "*.js", "*.mjs"];

export const spud: ProgramPack = {
	id: "spud",
	name: "You Spud, We Spud",
	page: "https://youspudwespud.sami-s.dev",
	readOn: "2026-12-13",
	rules: [
		{
			id: "PROG-SPUD-1",
			title: "Written in plain HTML, CSS and JavaScript",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "languagesWithin",
				allowed: ["HTML", "CSS", "JavaScript"],
				minShare: 0.1,
			},
			fix: "This program is for pages made with plain HTML, CSS and JavaScript only. Rewrite the parts in another language (TypeScript, for one) as plain JavaScript, or ask the program whether yours may stay.",
			says: "Build something small with plain HTML, CSS, and JS.",
		},
		{
			id: "PROG-SPUD-2",
			title: "No framework, CSS library or bundler among the packages",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "dependenciesAbsent",
				names: [...frameworks, ...cssLibraries, ...buildTools],
			},
			fix: "Frameworks (React, Vue and the like), CSS libraries (Tailwind, Bootstrap) and build tools or bundlers are not allowed here. Remove them from package.json and write the page in plain HTML, CSS and JavaScript.",
			says: "Build something under 10KB, no frameworks, no React, no Tailwind.",
		},
		{
			id: "PROG-SPUD-3",
			title: "No framework, CSS library or build tool configuration files",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "filesAbsent",
				globs: [
					"vite.config.*",
					"webpack.config.*",
					"rollup.config.*",
					".parcelrc",
					"gulpfile.*",
					"gruntfile.*",
					"tailwind.config.*",
					"angular.json",
					"next.config.*",
					"nuxt.config.*",
					"svelte.config.*",
					"astro.config.*",
				],
			},
			fix: "A configuration file for a framework, a CSS library or a bundler means the page is built by one. Take them out and keep only the HTML, CSS and JavaScript files the browser reads as they are.",
			says: 'The page lists "Build tools / bundlers" among what is not allowed.',
		},
		{
			id: "PROG-SPUD-4",
			title: "The HTML, CSS and JavaScript files add up to under 10 kB",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "sizeAtMostKb", kb: 10, among: codeFiles },
			fix: "The page, its styles and its script have to stay under 10 kB together, counted as the files sit in the repository, not zipped or minified. Cut what the page can do without, or merge repeated code.",
			says: "That's the size of your real files as they sit on disk, not a gzipped or minified-then-measured number.",
		},
		{
			id: "PROG-SPUD-5",
			title: "Every file of the repository together under 10 kB",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "sizeAtMostKb", kb: 10, among: ["**"] },
			fix: "The program counts the total size of all your files. A README, a picture or a license may push the total over: if so, make them smaller, or tell the reviewer which files you think should not count.",
			says: "Total size counted across all your files combined.",
		},
	],
};
