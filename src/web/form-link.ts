import { type ProjectType, projectTypes } from "../model/project-type.ts";
import type { CheckForm } from "./check-run.ts";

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

/**
 * A link that opens the Check page with the form filled in, from the page's own address (`base`,
 * with no hash). Empty fields are left out. It fills the form and nothing more: a person presses
 * Check, so opening a link asks no site anything.
 */
export function formLink(form: CheckForm, base: string): string {
	const query = new URLSearchParams();
	for (const field of [
		"codeUrl",
		"playableUrl",
		"screenshotUrl",
		"description",
	] as const) {
		const value = form[field].trim();
		if (value !== "") query.set(keys[field], value.slice(0, longest[field]));
	}
	if (form.type !== "") query.set(keys.type, form.type);
	return `${base}#/check?${query}`;
}

/** The form a link holds, or `undefined` when the hash is not such a link. A field that is not known is dropped, and a type that is not a project type is ignored. */
export function formFromHash(hash: string): CheckForm | undefined {
	const match = /^#\/check\?(.*)$/.exec(hash);
	if (!match) return undefined;
	const query = new URLSearchParams(match[1]);
	const field = (name: keyof typeof longest) =>
		(query.get(keys[name]) ?? "").trim().slice(0, longest[name]);
	const type = query.get(keys.type) ?? "";
	const form: CheckForm = {
		codeUrl: field("codeUrl"),
		playableUrl: field("playableUrl"),
		screenshotUrl: field("screenshotUrl"),
		description: field("description"),
		type: (projectTypes as readonly string[]).includes(type)
			? (type as ProjectType)
			: "",
	};
	return form.codeUrl === "" &&
		form.playableUrl === "" &&
		form.screenshotUrl === "" &&
		form.description === ""
		? undefined
		: form;
}
