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

	it("reads a heading that holds only a picture as the picture's alt text, and still lists the picture", () => {
		const read = readHtml(
			'<h2><picture><source media="(prefers-color-scheme: dark)" srcset="d.png"><img src="l.png" alt="How to install" width="166"></picture></h2><p>Unpack it.</p>',
		);
		expect(read.pieces).toEqual([
			{ kind: "heading", level: 2, text: "How to install" },
			{ kind: "text", text: "Unpack it." },
		]);
		expect(read.images).toEqual([{ src: "l.png", alt: "How to install" }]);
	});

	it("joins a heading's own words and the alt text of its picture, and gives no text to a picture with no alt", () => {
		expect(
			readHtml('<h1><img src="logo.png" alt="OptiCore"> keeps PCs clean</h1>')
				.pieces,
		).toEqual([
			{ kind: "heading", level: 1, text: "OptiCore keeps PCs clean" },
		]);
		expect(readHtml('<h2><img src="x.png"></h2>').pieces).toEqual([]);
	});

	it("does not turn the alt text of a picture outside a heading into text", () => {
		expect(
			readHtml('<p><img src="b.svg" alt="Build status"></p>').pieces,
		).toEqual([]);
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

	it("reads the cells of one table row as one piece, marked as inside a table", () => {
		const read = readHtml(
			'<p>Before.</p><table><tr><td>Docs</td><td><a href="/d"><img src="d.svg"></a></td></tr><tr><td>Build</td><td>passing</td></tr></table><p>After.</p>',
		);
		expect(read.pieces).toEqual([
			{ kind: "text", text: "Before." },
			{ kind: "text", text: "Docs", inTable: true },
			{ kind: "text", text: "Build passing", inTable: true },
			{ kind: "text", text: "After." },
		]);
	});

	it("marks text in a table inside a table, and not the text after the outer one", () => {
		const read = readHtml(
			"<table><tr><td><table><tr><td>Inner</td></tr></table></td><td>Outer</td></tr></table>after",
		);
		expect(read.pieces).toEqual([
			{ kind: "text", text: "Inner", inTable: true },
			{ kind: "text", text: "Outer", inTable: true },
			{ kind: "text", text: "after" },
		]);
	});

	it("keeps a paragraph inside a cell apart from the rest of its row", () => {
		const read = readHtml(
			"<table><tr><td><img src='logo.png'></td><td><p>A tool for notes.</p><p>Second line.</p></td></tr></table>",
		);
		expect(read.pieces).toEqual([
			{ kind: "text", text: "A tool for notes.", inTable: true },
			{ kind: "text", text: "Second line.", inTable: true },
		]);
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

	it("finds the address of a video tag and of the sources inside one", () => {
		const read = readHtml(
			'<video src="https://github.com/user-attachments/assets/1" controls></video>' +
				'<video controls><source src="https://example.com/demo.mp4" type="video/mp4"><source src="https://example.com/demo.webm"></video>',
		);
		expect(read.videos).toEqual([
			"https://github.com/user-attachments/assets/1",
			"https://example.com/demo.mp4",
			"https://example.com/demo.webm",
		]);
	});

	it("finds a source in half of a pair, as a video inside a list or a table gives it", () => {
		expect(readHtml('<source src="https://example.com/a.mp4">').videos).toEqual(
			["https://example.com/a.mp4"],
		);
		expect(readHtml('<video src="https://example.com/a.mp4">').videos).toEqual([
			"https://example.com/a.mp4",
		]);
	});

	it("leaves out sound, pictures and a video with no address", () => {
		expect(
			readHtml(
				'<audio controls><source src="https://example.com/song.mp3"></audio>',
			).videos,
		).toEqual([]);
		expect(
			readHtml('<picture><source srcset="dark.png"><img src="a.png"></picture>')
				.videos,
		).toEqual([]);
		expect(readHtml("<video controls></video>").videos).toEqual([]);
		// Half of a pair: the source is seen without its audio tag, so its file name says it is sound.
		expect(
			readHtml('<source src="https://example.com/song.mp3?x=1">').videos,
		).toEqual([]);
	});

	it("reads a source after sound has ended as a video's again", () => {
		expect(
			readHtml(
				'<audio><source src="https://example.com/s.mp3"></audio><video><source src="https://example.com/v.mp4"></video>',
			).videos,
		).toEqual(["https://example.com/v.mp4"]);
	});

	it("survives broken markup and empty input", () => {
		expect(readHtml("")).toEqual({
			images: [],
			links: [],
			videos: [],
			pieces: [],
		});
		expect(readHtml("<div><p>open <b>never closed").pieces).toEqual([
			{ kind: "text", text: "open never closed" },
		]);
		expect(readHtml("<<<>>> & <").images).toEqual([]);
	});
});
