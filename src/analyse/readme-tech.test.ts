import { describe, expect, it } from "vitest";
import { statedTechnology } from "./readme-tech.ts";

// Every README line here is hand-made (synthetic).
describe("statedTechnology", () => {
	it.each([
		[
			"## A quiz game, built with Flutter and Appwrite.",
			"built with Flutter and Appwrite",
		],
		[
			"It is powered by **Node.js**, Express and MongoDB",
			"powered by Node.js Express and MongoDB",
		],
		[
			"Built with [React](https://react.dev) and [Vite](https://vite.dev) for a contest.",
			"Built with React and Vite",
		],
		["Coded in Rust and C++, with no unsafe code.", "Coded in Rust and C++"],
		[
			"The game was built entirely in **Unity 6** using **C#**.",
			"built entirely in Unity 6 using C#",
		],
		["Made entirely with React and Vite.", "Made entirely with React and Vite"],
		// One tool named right after the phrase is enough.
		[
			"This website is made using the Django framework.",
			"made using the Django framework",
		],
		["Written in Python by one person.", "Written in Python"],
		// The cell after "Built with" is the tools; only "Built in" alone in a cell is held back (below).
		["| Built with | React, Vite |", "Built with React Vite"],
		["Built in Rust and TypeScript.", "Built in Rust and TypeScript"],
		["A game built in pure Flutter.", "built in pure Flutter"],
		[
			"A stealth game built in Godot 4 where the only way to see is to make noise",
			"built in Godot 4",
		],
		[
			"Built with [Flutter](https://flutter.dev) for a contest.",
			"Built with Flutter",
		],
		["It is written in a pure Rust.", "written in a pure Rust"],
		["This project uses Redis for its queue.", "uses Redis"],
		// Names further on count from two of them.
		["Built with love, React and Vite.", "Built with love React and Vite"],
	])("reads %s", (text, found) => {
		expect(statedTechnology(text)).toBe(found);
	});

	it.each([
		// A feeling or a debt before the one name is not a tool.
		"Built with the help of Alice.",
		"Made with a lot of Coffee.",
		"Built with love and Alice.",
		"Built with love, React and react.",
		// A heading and a lower-case word are not a tool.
		"## Uses\n\nThis is for lists.",
		"It uses your camera.",
		"Made with love.",
		"Made With Love and Care by the team",
		"made with ❤️ for Hack Club",
		"Written in 2024 and 2025.",
		// "built in" is a tool only when a tool follows: a length of time, a way of working and a feature are not.
		"Built in a day, then polished for a week.",
		"Built in 36 hours.",
		"## Built in Public",
		"Built in public, one commit at a time.",
		"It has a built in editor with themes.",
		"| Built in | Read more |",
		"Made entirely in India by Priya.",
		"Written entirely by hand.",
		"Powered by coffee and music.",
		"The tool was built by Alice and Bob.",
		"Nothing about how it was made.",
		"",
	])("finds nothing in %j", (text) => {
		expect(statedTechnology(text)).toBeUndefined();
	});

	it("takes lower-case names only when the repository shows them", () => {
		expect(statedTechnology("made using django and html")).toBeUndefined();
		expect(
			statedTechnology("made using django and html", ["Django", "HTML"]),
		).toBe("made using django and html");
	});

	it("takes one lower-case name right after the phrase when the repository shows it", () => {
		expect(statedTechnology("made using django")).toBeUndefined();
		expect(statedTechnology("made using django", ["Django"])).toBe(
			"made using django",
		);
	});

	it("counts a later name once however it is cased", () => {
		expect(
			statedTechnology("built with love, React and react"),
		).toBeUndefined();
	});

	it("goes on to a later sentence when the first is not about technology", () => {
		expect(
			statedTechnology(
				"Made with love. Also written in Go and Rust for speed.",
			),
		).toBe("written in Go and Rust");
	});
});
