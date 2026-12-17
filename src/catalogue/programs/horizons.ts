import type { ProgramPack } from "../../model/program.ts";

export const horizons: ProgramPack = {
	id: "horizons",
	name: "Horizons",
	page: "https://guides.horizons.hackclub.com/guides/shipping-guide/",
	readOn: "2026-12-12",
	status: "ended",
	statusObserved: "2026-12-17",
	endDate: "2026-08-31",
	rules: [
		{
			id: "PROG-HORIZONS-1",
			title: "The README says the project is for Horizons",
			level: "recommended",
			appliesTo: "all",
			predicate: { kind: "readmeMentions", words: ["horizons"] },
			fix: "Add a line to the README saying the project is made for Horizons, so a reviewer opening the repository knows which program it belongs to.",
			says: "Ideally include that it is a project for #horizons.",
		},
		{
			id: "PROG-HORIZONS-2",
			title: "A Steps to Reproduce section in the README",
			level: "recommended",
			appliesTo: ["hardware"],
			predicate: { kind: "readmeSection", words: ["steps to reproduce"] },
			fix: "Add a section headed Steps to Reproduce to the README: what to order, how to assemble it, how to flash the firmware, in the order someone would do them.",
			says: "Write a Steps to Reproduce section in your README",
		},
		{
			id: "PROG-HORIZONS-3",
			title: "The README lists the Android app's minSdk",
			level: "recommended",
			appliesTo: ["mobile-app"],
			condition: {
				predicate: {
					kind: "filesPresent",
					globs: [
						"build.gradle",
						"build.gradle.kts",
						"AndroidManifest.xml",
						"*.apk",
					],
				},
				describes: "an Android project",
			},
			predicate: {
				kind: "readmeMentions",
				words: ["minsdk", "min sdk", "minimum sdk"],
			},
			fix: "Write in the README the lowest Android version the app runs on (its minSdk) and the permissions it asks for, so a reviewer knows which phone to use.",
			says: "list the minSdk and any permissions the app requests.",
		},
		{
			id: "PROG-HORIZONS-4",
			title: "Two or three renders in the README of a 3D model",
			level: "recommended",
			appliesTo: ["hardware"],
			condition: {
				predicate: {
					kind: "filesPresent",
					globs: ["*.stl", "*.3mf", "*.step", "*.stp", "*.f3d", "*.fcstd"],
				},
				describes: "a 3D model",
			},
			predicate: { kind: "readmeImagesAtLeast", count: 2 },
			fix: "Add two or three pictures of the model to the README, rendered from different sides, so a reviewer sees what it looks like without opening a CAD program.",
			says: "Add 2 to 3 renders to the README",
		},
	],
};
