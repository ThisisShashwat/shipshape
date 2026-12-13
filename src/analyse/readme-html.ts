import { Parser } from "htmlparser2";

export type HtmlImage = { src: string; alt: string };
export type HtmlLink = { url: string; text: string };
/**
 * A run of text between block tags, or a heading (`<h1>` to `<h6>`). `inTable` marks text inside a
 * `<table>`: the cells of one row are one piece, as a Markdown table's row is one block.
 */
export type HtmlPiece =
	| { kind: "heading"; level: number; text: string }
	| { kind: "text"; text: string; inTable?: true };
export type HtmlRead = {
	images: HtmlImage[];
	links: HtmlLink[];
	/** The addresses a `<video src>` or a `<source src>` names: a demo embedded in the page. */
	videos: string[];
	pieces: HtmlPiece[];
};

const blockTags = new Set([
	"p",
	"div",
	"li",
	"ul",
	"ol",
	"tr",
	"table",
	"br",
	"hr",
	"details",
	"summary",
	"blockquote",
	"section",
	"article",
	"header",
	"footer",
	"center",
	"figure",
	"figcaption",
]);
const headingTag = /^h([1-6])$/;
/** The cells of a row are one piece of text, apart by a space: they end no piece. */
const cellTags = new Set(["td", "th"]);
/**
 * A sound file by its name. The Markdown parser may hand `<audio>`, `<source>` and `</audio>` over
 * as three separate pieces, so a `<source>` is not always seen inside its `<audio>`.
 */
const audioFile = /\.(?:mp3|wav|m4a|aac|flac|oga|opus|weba)(?:[?#]|$)/i;
const skippedTags = new Set(["script", "style", "pre", "head"]);

/**
 * What a piece of HTML from a README holds: its images (`<img>`), its links (`<a href>`), its
 * embedded videos (`<video src>`, and the `<source src>` inside one; the `<source>` of an `<audio>`
 * is sound, not a demo), and its text split at block tags, with the headings marked (a heading that
 * holds only a picture reads as the picture's alt text, as a Markdown heading does). A fragment may
 * be only half of a pair (`<a href="...">` in one inline node, `</a>` in the next): its link is
 * still found, with no text.
 */
export function readHtml(fragment: string): HtmlRead {
	const read: HtmlRead = { images: [], links: [], videos: [], pieces: [] };
	let buffer = "";
	let heading = 0;
	let skipping = 0;
	let inAudio = 0;
	let tables = 0;
	let link: HtmlLink | undefined;

	const flush = () => {
		const text = buffer.replace(/\s+/g, " ").trim();
		buffer = "";
		if (text === "") return;
		read.pieces.push(
			heading > 0
				? { kind: "heading", level: heading, text }
				: tables > 0
					? { kind: "text", text, inTable: true }
					: { kind: "text", text },
		);
	};

	const parser = new Parser({
		onopentag(name, attributes) {
			if (skippedTags.has(name)) skipping += 1;
			if (name === "img" && attributes.src) {
				read.images.push({ src: attributes.src, alt: attributes.alt ?? "" });
				// A heading drawn as a picture (`<h2><img alt="Installation"></h2>`) is the picture's alt text.
				if (heading > 0 && attributes.alt) buffer += ` ${attributes.alt} `;
			}
			if (name === "a" && attributes.href) {
				link = { url: attributes.href, text: "" };
				read.links.push(link);
			}
			if (name === "audio") inAudio += 1;
			const isMedia =
				name === "video" ||
				(name === "source" &&
					inAudio === 0 &&
					!audioFile.test(attributes.src ?? ""));
			if (isMedia && attributes.src) read.videos.push(attributes.src);
			const level = headingTag.exec(name)?.[1];
			if (level) {
				flush();
				heading = Number(level);
			} else if (blockTags.has(name)) {
				flush();
				if (name === "table") tables += 1;
			} else if (cellTags.has(name)) {
				buffer += " ";
			}
		},
		ontext(data) {
			if (skipping > 0) return;
			buffer += data;
			if (link) link.text += data;
		},
		onclosetag(name) {
			if (skippedTags.has(name)) skipping = Math.max(0, skipping - 1);
			if (name === "audio") inAudio = Math.max(0, inAudio - 1);
			if (name === "a") {
				if (link) link.text = link.text.replace(/\s+/g, " ").trim();
				link = undefined;
			}
			if (headingTag.test(name)) {
				flush();
				heading = 0;
			} else if (blockTags.has(name)) {
				flush();
				if (name === "table") tables = Math.max(0, tables - 1);
			} else if (cellTags.has(name)) {
				buffer += " ";
			}
		},
	});
	parser.write(fragment);
	parser.end();
	flush();
	return read;
}
