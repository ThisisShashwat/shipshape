import { describe, expect, it } from "vitest";
import { type PageText, pageLimits } from "../model/playable.ts";
import { summarisePage } from "./page.ts";

// Synthetic pages: made up to hold one thing each.
function page(body: string, more: Partial<PageText> = {}): PageText {
	return {
		url: "https://app.example.com/play/",
		status: 200,
		contentType: "text/html; charset=utf-8",
		headers: {},
		body,
		truncated: false,
		...more,
	};
}

describe("summarisePage", () => {
	it("reads the title, the links and the visible text of an ordinary page", () => {
		const summary = summarisePage(
			page(`<!doctype html><html><head><title>
				  Snake  &amp; friends </title><style>body{color:red}</style></head>
				<body><h1>Snake</h1><p>Eat the <b>apples</b>.</p>
				<script>var hidden = "do not show";</script>
				<noscript>Turn on JavaScript</noscript>
				<a href="/about">About us</a> <a href="https://github.com/o/r">Source</a>
				</body></html>`),
		);
		expect(summary.html).toBe(true);
		expect(summary.title).toBe("Snake & friends");
		expect(summary.text).toBe("Snake Eat the apples. About us Source");
		expect(summary.links).toEqual([
			{ href: "https://app.example.com/about", text: "About us" },
			{ href: "https://github.com/o/r", text: "Source" },
		]);
		expect(summary.forms).toEqual([]);
		expect(summary.passwordFields).toBe(0);
		expect(summary.protection).toEqual([]);
	});

	it("leaves out javascript:, mailto:, fragment-only and empty links", () => {
		const summary = summarisePage(
			page(
				`<a href="javascript:void(0)">a</a><a href="mailto:x@example.com">b</a>
				<a href="#top">c</a><a href="">d</a><a>e</a><a href="tel:123">f</a>
				<a href="docs/start.html?x=1#y">g</a>`,
			),
		);
		expect(summary.links).toEqual([
			{ href: "https://app.example.com/play/docs/start.html?x=1#y", text: "g" },
		]);
	});

	it("finds a sign-in form: its action, method and what it asks for", () => {
		const summary = summarisePage(
			page(
				`<form action="/session" method="POST">
					<input type="hidden" name="csrf" value="x">
					<input name="user">
					<input type="PASSWORD" name="pass">
					<textarea name="note"></textarea>
					<select name="role"></select>
					<input type="submit" value="Sign in">
				</form>`,
			),
		);
		expect(summary.forms).toEqual([
			{
				action: "https://app.example.com/session",
				method: "post",
				fields: ["text", "password", "textarea", "select"],
			},
		]);
		expect(summary.passwordFields).toBe(1);
	});

	it("counts a password field that is outside any form (a page built by script)", () => {
		const summary = summarisePage(
			page('<div><input type="password"><input type="email"></div>'),
		);
		expect(summary.forms).toEqual([]);
		expect(summary.passwordFields).toBe(1);
	});

	it("keeps each form apart, and a form with no action or method is a get with no action", () => {
		const summary = summarisePage(
			page(
				'<form><input type="search"></form><form action="/x"><input type="text"></form>',
			),
		);
		expect(summary.forms).toEqual([
			{ method: "get", fields: ["search"] },
			{ action: "https://app.example.com/x", method: "get", fields: ["text"] },
		]);
	});

	it("lists the iframes, resolved against the page", () => {
		const summary = summarisePage(
			page(
				'<iframe src="https://www.youtube.com/embed/abc"></iframe><iframe src="/embed/game"></iframe><iframe></iframe>',
			),
		);
		expect(summary.iframes).toEqual([
			"https://www.youtube.com/embed/abc",
			"https://app.example.com/embed/game",
		]);
	});

	it("resolves links against the final address of the page, which is the one it was read from", () => {
		const summary = summarisePage(
			page('<a href="next">n</a>', { url: "https://other.example.org/a/b" }),
		);
		expect(summary.links[0]?.href).toBe("https://other.example.org/a/next");
	});

	it("an answer that is not HTML has nothing in it", () => {
		for (const contentType of [
			"application/json",
			"image/png",
			"application/zip",
		]) {
			expect(
				summarisePage(
					page("<title>x</title><a href='/a'>a</a>", { contentType }),
				),
			).toEqual({
				html: false,
				links: [],
				iframes: [],
				forms: [],
				passwordFields: 0,
				text: "",
				protection: [],
			});
		}
	});

	it("an answer with no content type is HTML when it starts like a page", () => {
		const { contentType: _ignored, ...bare } = page("");
		expect(
			summarisePage({ ...bare, body: "<!DOCTYPE html><title>Hi</title>" })
				.title,
		).toBe("Hi");
		expect(summarisePage({ ...bare, body: "plain words, no tags" }).html).toBe(
			false,
		);
	});

	it("reads the title of a bot-protection page as a sign", () => {
		const summary = summarisePage(
			page("<html><head><title>Just a moment...</title></head><body></body>"),
		);
		expect(summary.protection).toEqual([
			'Cloudflare (the page is titled "Just a moment...")',
		]);
	});

	it("reads a challenge header as a sign, on an HTML page or not, once with the title", () => {
		const headers = { "cf-mitigated": "challenge" };
		expect(
			summarisePage(page("<title>Hello</title>", { headers })).protection,
		).toEqual(["Cloudflare (cf-mitigated: challenge)"]);
		expect(
			summarisePage(page("{}", { headers, contentType: "application/json" }))
				.protection,
		).toEqual(["Cloudflare (cf-mitigated: challenge)"]);
		expect(
			summarisePage(page("<title>Just a moment...</title>", { headers }))
				.protection,
		).toHaveLength(2);
	});

	it("takes the first title only, not one inside a picture", () => {
		const summary = summarisePage(
			page(
				"<title>The page</title><body><svg><title>A circle</title></svg></body>",
			),
		);
		expect(summary.title).toBe("The page");
	});

	it("keeps at most the limits of links, frames, forms and text", () => {
		const links = Array.from(
			{ length: pageLimits.links + 20 },
			(_, n) => `<a href="/p${n}">p${n}</a>`,
		).join("");
		const frames = "<iframe src='/f'></iframe>".repeat(pageLimits.iframes + 5);
		const forms = "<form></form>".repeat(pageLimits.forms + 3);
		const words = `<p>${"word ".repeat(1000)}</p>`;
		const summary = summarisePage(page(links + frames + forms + words));
		expect(summary.links).toHaveLength(pageLimits.links);
		expect(summary.iframes).toHaveLength(pageLimits.iframes);
		expect(summary.forms).toHaveLength(pageLimits.forms);
		expect(summary.text).toHaveLength(pageLimits.textCharacters);
	});

	it("does not stop on broken markup", () => {
		const summary = summarisePage(
			page('<div><p>one<a href="/x">two<form><input type=password></div>'),
		);
		expect(summary.html).toBe(true);
		expect(summary.passwordFields).toBe(1);
		expect(summary.links).toHaveLength(1);
	});

	it("an empty body of an HTML page is an HTML page with nothing in it", () => {
		expect(summarisePage(page(""))).toMatchObject({
			html: true,
			text: "",
			links: [],
		});
	});
});

// Synthetic: made up in the shape of the markup observed on two itch.io game pages (a game that plays
// in the browser and a downloadable one) on 2026-12-12.
describe("summarisePage on an itch.io page", () => {
	const itch = (body: string) =>
		summarisePage(
			page(`<html><body>${body}</body></html>`, {
				url: "https://someone.itch.io/a-game",
			}),
		);

	it("sees a browser version, from the box that holds the Run game button", () => {
		expect(
			itch(
				'<div class="game_frame"><div class="iframe_placeholder  init_game_btn"><button>Run game</button></div></div>',
			).itch,
		).toEqual({ browserPlay: true, platforms: [], description: "" });
	});

	it("sees a browser version that starts by itself, from the embed the game is already in", () => {
		// The shape of a page whose game loads without a button (observed on 2026-12-12): a
		// `html_embed_widget` holding the frame, and no Run game box at all.
		const summary = itch(
			'<div id="view_html_game_1" class="view_html_game_page view_game_page page_widget base_widget ready"><div id="html_embed_2" class="html_embed_widget base_widget embed_wrapper"><div class="game_frame game_loaded" data-width="1366"><iframe src="https://html-classic.itch.zone/html/1/index.html"></iframe></div></div></div>',
		);
		expect(summary.itch).toEqual({
			browserPlay: true,
			platforms: [],
			description: "",
		});
	});

	it("does not take a downloadable game's page for a browser game", () => {
		// The frame's style is in the CSS of every itch.io page; only the markup says a game is embedded.
		const summary = itch(
			'<style>.game_frame{background:#000}</style><div class="header_buy_row"><p>A downloadable game for Windows</p><div class="buy_row"></div></div><div class="upload_list_widget"><div class="upload"><span class="icon icon-windows8"></span></div></div>',
		);
		expect(summary.itch).toEqual({
			browserPlay: false,
			platforms: ["windows"],
			description: "",
		});
	});

	it("sees the platforms of the uploaded files, each once", () => {
		const summary = itch(
			'<div class="upload_list_widget"><div class="upload"><span class="icon icon-windows8"></span><span class="icon icon-tux"></span></div><div class="upload"><span class="icon icon-windows8"></span><span class="icon icon-apple"></span><span class="icon icon-android"></span></div></div>',
		);
		expect(summary.itch?.browserPlay).toBe(false);
		expect(summary.itch?.platforms.sort()).toEqual([
			"android",
			"linux",
			"macos",
			"windows",
		]);
	});

	it("says nothing offered when the page has neither", () => {
		expect(itch("<p>Coming soon</p>").itch).toEqual({
			browserPlay: false,
			platforms: [],
			description: "",
		});
	});

	it("reads the game's description box apart from the rest of the page", () => {
		// The box sits below a header and a list of files that use up the first 2,000 characters of text.
		const header = `<div class="header">${"Game title and buy row. ".repeat(120)}</div>`;
		const summary = itch(
			`${header}<div class="columns"><div class="left_col column"><div class="formatted_description user_formatted"><p>Controls: <b>WASD</b> to move.<br>Press <kbd>space</kbd> to jump.</p><p>On Windows, click <a href="/x">More info</a> then Run anyway.<img src="/shot.png"></p></div><div class="more_information_toggle">Updated 2 days ago</div></div></div>`,
		);
		expect(summary.itch?.description).toBe(
			"Controls: WASD to move. Press space to jump. On Windows, click More info then Run anyway.",
		);
		expect(summary.text).toHaveLength(pageLimits.textCharacters);
		expect(summary.text).not.toContain("Run anyway");
	});

	it("keeps reading the box through nested elements, and stops at the box's own end", () => {
		const summary = itch(
			'<div class="formatted_description"><div><ul><li>one</li><li>two <span>three</span></li></ul></div>four</div><p>outside</p>',
		);
		expect(summary.itch?.description).toBe("one two three four");
	});

	it("leaves out the scripts and styles inside the description box", () => {
		const summary = itch(
			'<div class="formatted_description"><style>.x{color:red}</style><p>Hello</p><script>var secret = 1</script></div>',
		);
		expect(summary.itch?.description).toBe("Hello");
	});

	it("joins the text of every description box on the page", () => {
		const summary = itch(
			'<div class="formatted_description">First.</div><div class="post"><div class="formatted_description">Second.</div></div>',
		);
		expect(summary.itch?.description).toBe("First. Second.");
	});

	it("cuts the description at its own limit", () => {
		const summary = itch(
			`<div class="formatted_description">${"word ".repeat(2000)}</div>`,
		);
		expect(summary.itch?.description).toHaveLength(
			pageLimits.itchDescriptionCharacters,
		);
	});

	it("does not read a description box on a page that is not on itch.io", () => {
		const summary = summarisePage(
			page('<div class="formatted_description">Controls: WASD</div>'),
		);
		expect(summary.itch).toBeUndefined();
	});

	it("reads the markers of itch.io pages only", () => {
		const summary = summarisePage(
			page('<div class="iframe_placeholder"></div>'),
		);
		expect(summary).not.toHaveProperty("itch");
	});
});
