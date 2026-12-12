import { describe, expect, it } from "vitest";
import { readHtml } from "./readme-html.ts";

describe("readHtml", () => {
	it("finds an image with and without alt text", () => {
		const read = readHtml(
			'<p><img src="docs/a.png" alt="the board" width="300"><img src="b.png"></p>',
		);
		expect(read.images).toEqual([
			{ src: "docs/a.png", alt: "the board" },
			{ src: "b.png", alt: "" },
		]);
	});

	it("ignores an image tag without a source", () => {
		expect(readHtml("<img alt='nothing'>").images).toEqual([]);
	});

	it("finds a link and its text, and a link around an image", () => {
		const read = readHtml(
			'<a href="https://example.com/demo">Try it</a> <a href="/docs"><img src="logo.png"></a>',
		);
		expect(read.links).toEqual([
			{ url: "https://example.com/demo", text: "Try it" },
			{ url: "/docs", text: "" },
		]);
		expect(read.images).toEqual([{ src: "logo.png", alt: "" }]);
	});

	it("finds the link in half of a pair", () => {
		expect(readHtml('<a href="https://example.com">').links).toEqual([
			{ url: "https://example.com", text: "" },
		]);
		expect(readHtml("</a>").links).toEqual([]);
	});

	it("marks headings with their level", () => {
		const read = readHtml(
			'<h1 align="center">My <b>App</b></h1><h3>Notes</h3>',
		);
		expect(read.pieces).toEqual([
			{ kind: "heading", level: 1, text: "My App" },
			{ kind: "heading", level: 3, text: "Notes" },
		]);
	});

	it("splits text at block tags and collapses whitespace", () => {
		const read = readHtml(
			"<p>First   paragraph\n with a break</p><div>Second</div>Loose<br>after",
		);
		expect(read.pieces).toEqual([
			{ kind: "text", text: "First paragraph with a break" },
			{ kind: "text", text: "Second" },
			{ kind: "text", text: "Loose" },
			{ kind: "text", text: "after" },
		]);
	});

	it("decodes entities", () => {
		expect(readHtml("<p>Tom &amp; Jerry &mdash; &lt;3</p>").pieces).toEqual([
			{ kind: "text", text: "Tom & Jerry — <3" },
		]);
	});

	it("leaves out comments, scripts, styles and preformatted text", () => {
		const read = readHtml(
			"<!-- hidden --><p>shown</p><script>var a = 1</script><style>p{}</style><pre>code here</pre>",
		);
		expect(read.pieces).toEqual([{ kind: "text", text: "shown" }]);
	});

	it("reads the picture element's image", () => {
		const read = readHtml(
			'<picture><source srcset="dark.png"><img src="light.png" alt="logo"></picture>',
		);
		expect(read.images).toEqual([{ src: "light.png", alt: "logo" }]);
	});

	it("survives broken markup and empty input", () => {
		expect(readHtml("")).toEqual({ images: [], links: [], pieces: [] });
		expect(readHtml("<div><p>open <b>never closed").pieces).toEqual([
			{ kind: "text", text: "open never closed" },
		]);
		expect(readHtml("<<<>>> & <").images).toEqual([]);
	});
});
