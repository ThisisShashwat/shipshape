import type { ProgramPack } from "../../model/program.ts";
import { cssLibraries, frameworks } from "./plain-web.ts";

/** Packages that give a site a server or a database: the page asks for a static website. */
const serverAndDatabase = [
	"express",
	"koa",
	"fastify",
	"flask",
	"django",
	"fastapi",
	"mongoose",
	"mongodb",
	"sqlite3",
	"better-sqlite3",
	"pg",
	"mysql",
	"mysql2",
	"prisma",
	"sequelize",
	"firebase",
	"@supabase/supabase-js",
];

const imageFiles = [
	"*.png",
	"*.jpg",
	"*.jpeg",
	"*.gif",
	"*.webp",
	"*.svg",
	"*.avif",
];

export const swirl: ProgramPack = {
	id: "swirl",
	name: "Swirl",
	page: "https://swirl.hackclub.com/pages/requirements.html",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-SWIRL-1",
			title: "Written in HTML, CSS and JavaScript only",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "languagesWithin",
				allowed: ["HTML", "CSS", "JavaScript"],
				minShare: 0.05,
			},
			fix: "This program takes websites made with HTML and CSS, and JavaScript if you like. Rewrite the parts in another language as HTML, CSS or JavaScript, or ask the program whether yours may stay.",
			says: "Frameworks and other languages are not permitted.",
		},
		{
			id: "PROG-SWIRL-2",
			title: "No framework or CSS framework among the packages",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "dependenciesAbsent",
				names: [...frameworks, ...cssLibraries],
			},
			fix: "Frameworks (React, Vue and the like, and CSS frameworks such as Tailwind and Bootstrap) are not permitted here. Take them out of package.json and write the pages in plain HTML, CSS and JavaScript.",
			says: "Frameworks and other languages are not permitted.",
		},
		{
			id: "PROG-SWIRL-3",
			title: "No server or database among the packages",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "dependenciesAbsent", names: serverAndDatabase },
			fix: "A Swirl site is static: the browser reads the files as they are, with no server or database behind them. Remove the server or database package, and keep what the pages need in the files themselves.",
			says: "It must be a static website (no backend or databases).",
		},
		{
			id: "PROG-SWIRL-4",
			title: "CSS, in a file or in a page",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "cssPresent" },
			fix: "The program asks for HTML and CSS, and shipshape found neither a .css file nor a style tag or style attribute in your pages. Put your styles in a .css file that your pages link to.",
			says: "HTML and CSS are required, JavaScript is optional.",
		},
		{
			id: "PROG-SWIRL-5",
			title: "An image in the repository",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "filesPresent", globs: imageFiles },
			fix: "The program asks for text, color and an image on the site. Add the picture to the repository (a .png, .jpg, .gif, .webp or .svg file) and show it with an img tag, so the page does not depend on someone else's server.",
			says: "Have text, color, and an image",
		},
		{
			id: "PROG-SWIRL-6",
			title: "A favicon, as a file or linked in a page",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "faviconPresent" },
			fix: 'The program asks for a favicon (the small icon in the browser tab) and a page title, and shipshape found neither an icon file nor a link tag with rel="icon" in your pages. Add an icon file named favicon.ico or icon.png to the repository and link it from the head of your pages with a link tag.',
			says: "Have a Favicon & Title",
		},
	],
};
