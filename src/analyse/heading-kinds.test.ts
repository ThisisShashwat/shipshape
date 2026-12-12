import { describe, expect, it } from "vitest";
import { headingWords } from "../catalogue/readme-words.ts";
import type { SectionKind } from "../model/readme.ts";
import { headingKinds } from "./heading-kinds.ts";

describe("headingKinds", () => {
	it.each<[string, SectionKind[]]>([
		["Installation", ["setup"]],
		["Getting Started", ["setup"]],
		["🚀 Quick-start", ["setup", "run"]],
		["How to install", ["setup"]],
		["Prerequisites", ["setup"]],
		["Usage", ["run"]],
		["How to Play", ["run", "controls"]],
		["Running locally", ["run"]],
		["Commands", ["run"]],
		["Demo", ["run"]],
		["About", ["what"]],
		["What is this?", ["what"]],
		["Overview", ["what"]],
		["Built With", ["tech"]],
		["Tech Stack", ["tech"]],
		["How it works", ["tech"]],
		["Acknowledgements", ["credits"]],
		["Credits", ["credits"]],
		["Build instructions", ["setup", "build"]],
		["Assembly", ["build"]],
		["Flashing the firmware", ["build"]],
		["Controls", ["controls", "run"]],
		["Keyboard", ["controls"]],
		["Shortcuts", ["run"]],
		["Global Shortcuts (Desktop App, OS-level)", ["run"]],
		["Keyboard Shortcuts", ["run", "controls"]],
		["Hotkeys", ["run"]],
		["Key bindings", ["run", "controls"]],
		["Download", ["setup"]],
		["⬇️ Downloads", ["setup"]],
		["Download and install", ["setup"]],
		["Downloading the game", ["setup"]],
		["Use", ["run"]],
		["Using the app", ["run"]],
		["Examples", ["run"]],
		["Synopsis", ["run"]],
		["🧱 Building Blocks", []],
		["Build status", []],
		["Build badges", []],
		["Running tests", []],
		["Testing", []],
		["Run the unit tests", []],
		["Use cases", []],
		["Terms of Use", []],
		["Fair use", []],
		["Don't use this in production", []],
		["Features", []],
		["License", []],
		["Roadmap", []],
		["", []],
	])("%j is %j", (heading, expected) => {
		expect(headingKinds(heading).sort()).toEqual([...expected].sort());
	});

	it("does not take a word inside a longer word", () => {
		expect(headingKinds("Built-in rules")).toEqual([]);
		expect(headingKinds("Startup ideas")).toEqual([]);
		expect(headingKinds("Aboutface")).toEqual([]);
	});

	it("knows every kind in the word lists", () => {
		const sample: Record<SectionKind, string> = {
			what: "About",
			setup: "Install",
			run: "Usage",
			tech: "Built with",
			credits: "Credits",
			build: "Assembly",
			controls: "Controls",
		};
		for (const kind of Object.keys(headingWords) as SectionKind[]) {
			expect(headingKinds(sample[kind])).toContain(kind);
		}
	});
});
