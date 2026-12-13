import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { Submission } from "../model/submission.ts";

/** The query keys of a link that fills the form, short so a link stays pasteable. */
const keys = {
	codeUrl: "code",
	playableUrl: "play",
	screenshotUrl: "shot",
	description: "about",
	type: "type",
} as const;

/** What a field of a link may hold: a link to a project is a few hundred characters, a description a few sentences. */
const longest = {
	codeUrl: 500,
	playableUrl: 500,
	screenshotUrl: 500,
	description: 1000,
};

const textFields = [
	"codeUrl",
	"playableUrl",
	"screenshotUrl",
	"description",
] as const;

/**
 * A link that opens the web app's Check page with the form filled in, from the page's own address
 * (`base`, with no hash). Empty fields are left out, and a project type is kept only when exactly
 * one was given (the form's selector takes one). It fills the form and nothing more: a person
 * presses Check, so opening a link asks no site anything. Only the project's own addresses and
 * description go in it: never a token, an answer or a program choice.
 */
export function formLink(submission: Submission, base: string): string {
	const query = new URLSearchParams();
	for (const field of textFields) {
		const value = (submission[field] ?? "").trim();
		if (value !== "") query.set(keys[field], value.slice(0, longest[field]));
	}
	const [only, ...more] = submission.types ?? [];
	if (only !== undefined && more.length === 0) query.set(keys.type, only);
	return `${base}#/check?${query}`;
}

/** The submission a link holds, or `undefined` when the hash is not such a link. A field that is not known is dropped, and a type that is not a project type is ignored. */
export function submissionFromHash(hash: string): Submission | undefined {
	const match = /^#\/check\?(.*)$/.exec(hash);
	if (!match) return undefined;
	const query = new URLSearchParams(match[1]);
	const field = (name: keyof typeof longest) =>
		(query.get(keys[name]) ?? "").trim().slice(0, longest[name]);
	const type = query.get(keys.type) ?? "";
	const [codeUrl, playableUrl, screenshotUrl, description] = textFields.map(
		field,
	) as [string, string, string, string];
	if (codeUrl + playableUrl + screenshotUrl + description === "") {
		return undefined;
	}
	return {
		codeUrl,
		playableUrl,
		...(screenshotUrl === "" ? {} : { screenshotUrl }),
		...(description === "" ? {} : { description }),
		...((projectTypes as readonly string[]).includes(type)
			? { types: [type as ProjectType] }
			: {}),
	};
}
