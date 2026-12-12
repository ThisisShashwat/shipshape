import { whyText } from "../catalogue/why-text.ts";
import type { Facts } from "../model/facts.ts";

/** The docs files of the repository that were read, and why none were when the read failed. */
export type DocsRead = {
	files: { path: string; text: string }[];
	/** Set when the docs folder could not be read (a rate limit, a network failure); not set when there is simply no docs folder. */
	note?: string;
};

/** What the docs files hold, for the rules that look beyond the README. A fact never gathered reads as no files. */
export function readDocs(facts: Facts): DocsRead {
	const docs = facts.docs;
	if (docs === undefined) return { files: [] };
	if (!docs.ok) {
		return {
			files: [],
			note: `the docs files could not be read (${whyText(docs.why)})`,
		};
	}
	return {
		files: Object.entries(docs.value).flatMap(([path, file]) =>
			file.ok ? [{ path, text: file.text }] : [],
		),
	};
}
