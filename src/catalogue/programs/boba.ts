import type { ProgramPack } from "../../model/program.ts";

const scriptFiles = ["*.js", "*.mjs", "*.cjs", "*.jsx", "*.ts", "*.tsx"];
const imageFiles = [
	"*.png",
	"*.jpg",
	"*.jpeg",
	"*.gif",
	"*.webp",
	"*.svg",
	"*.avif",
];

/** The sentence of the requirements page that names both the CSS feature and the image. */
const features =
	"At least 5 HTML & CSS features. With at least one being CSS and at least one being an image.";

export const boba: ProgramPack = {
	id: "boba",
	name: "Boba Drops",
	page: "https://boba.hackclub.com/requirements.html",
	readOn: "2026-12-13",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-BOBA-1",
			title: "Written in HTML and CSS only",
			level: "required",
			appliesTo: "all",
			predicate: {
				kind: "languagesWithin",
				allowed: ["HTML", "CSS"],
				minShare: 0.05,
			},
			fix: "This program is for websites made with HTML and CSS only. Rewrite the parts in another language as HTML or CSS, or ask the program whether yours may stay: other Hack Club programs take JavaScript.",
			says: "HTML & CSS only.",
		},
		{
			id: "PROG-BOBA-2",
			title: "No JavaScript or TypeScript files",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "filesAbsent", globs: scriptFiles },
			fix: "Boba Drops is for HTML and CSS, so a script file does not belong in the project. Take the JavaScript out and keep the page to HTML and CSS; another Hack Club program is the place for a site that needs scripts.",
			says: "No JavaScript or other languages, this program is for beginners mastering the basics.",
		},
		{
			id: "PROG-BOBA-3",
			title: "A CSS file",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "filesPresent", globs: ["*.css"] },
			fix: "The program asks for at least one CSS feature. Put your styles in a .css file that your HTML links to. If they are in a style tag instead, say so in the README so a reviewer knows where to look.",
			says: features,
		},
		{
			id: "PROG-BOBA-4",
			title: "An image in the repository",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "filesPresent", globs: imageFiles },
			fix: "The program asks for at least one image on the page. Add the picture to the repository (a .png, .jpg, .gif, .webp or .svg file) and show it with an img tag, so the page does not depend on someone else's server.",
			says: features,
		},
		{
			id: "PROG-BOBA-5",
			title: "The site is on GitHub Pages",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "hostIn", hosts: ["*.github.io"] },
			fix: "Boba Drops asks you to host the site on GitHub Pages. Turn Pages on in the repository's settings and use the github.io address as the Playable URL. If you use your own domain on Pages, tell the reviewer.",
			says: "Members will build their own personal website using HTML & CSS, host it on GitHub Pages, and submit it.",
			page: "https://boba.hackclub.com",
		},
		{
			id: "PROG-BOBA-6",
			title: "No script, event handler or javascript: link in the pages",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "pagesWithout", feature: "javascript" },
			fix: "Boba Drops is for HTML and CSS, so a page should hold no JavaScript: no script tag, no onclick or other event handler attribute and no javascript: link. Take them out and keep each page to HTML and CSS; another Hack Club program is the place for a site that needs scripts.",
			says: "No JavaScript or other languages, this program is for beginners mastering the basics.",
		},
	],
};
