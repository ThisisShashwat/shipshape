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
	])("reads %s", (text, found) => {
		expect(statedTechnology(text)).toBe(found);
	});

	it.each([
		// One technology is not enough, as one name from the repository is not enough for README-TECH.
		"This website is made using the Django framework.",
		"Written in Python by one person.",
		"Built with [Flutter](https://flutter.dev) for a contest.",
		"Made with love.",
		"Made With Love and Care by the team",
		"made with ❤️ for Hack Club",
		"Written in 2024 and 2025.",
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

	it("counts a name once however it is cased", () => {
		expect(statedTechnology("built with React and react")).toBeUndefined();
	});

	it("goes on to a later sentence when the first is not about technology", () => {
		expect(
			statedTechnology(
				"Made with love. Also written in Go and Rust for speed.",
			),
		).toBe("written in Go and Rust");
	});
});
