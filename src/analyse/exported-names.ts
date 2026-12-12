import { withoutComments } from "./source-text.ts";

const extensionOf = (path: string): string =>
	path.slice(path.lastIndexOf(".") + 1).toLowerCase();

// Which names a file exports

const identifier = /^[A-Za-z_$][\w$]*$/;

/** The names of `a, b as c, type d`: what each is called outside (`c` for `b as c`). */
function listNames(list: string): string[] {
	return list
		.split(",")
		.map((item) => item.trim().replace(/^type\s+/, ""))
		.map(
			(item) =>
				item
					.split(/\s+as\s+/)
					.pop()
					?.trim() ?? "",
		)
		.filter((name) => identifier.test(name) && name !== "default");
}

function javascriptExports(text: string): string[] {
	const code = withoutComments(text);
	const declared = [
		...code.matchAll(
			/\bexport\s+(?:declare\s+)?(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/g,
		),
	].map((match) => match[1] ?? "");
	const listed = [
		...code.matchAll(/\bexport\s+(?:type\s+)?\{([^}]*)\}/g),
	].flatMap((match) => listNames(match[1] ?? ""));
	const assigned = [
		...code.matchAll(/\b(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*=/g),
	].map((match) => match[1] ?? "");
	const object = [
		...code.matchAll(/\bmodule\.exports\s*=\s*\{([^}]*)\}/g),
	].flatMap((match) =>
		(match[1] ?? "")
			.split(",")
			.map((item) => item.split(":")[0]?.trim() ?? "")
			.filter((name) => identifier.test(name)),
	);
	return [...declared, ...listed, ...assigned, ...object].filter(
		(name) => name !== "default",
	);
}

function pythonExports(text: string): string[] {
	const code = text.replace(/^\s*#.*$/gm, "");
	const all = [
		...code.matchAll(/__all__\s*\+?=\s*[[(]([^\])]*)[\])]/g),
	].flatMap((match) =>
		[...(match[1] ?? "").matchAll(/['"]([A-Za-z_]\w*)['"]/g)].map(
			(name) => name[1] ?? "",
		),
	);
	if (all.length > 0) return all;
	const defined = [
		...code.matchAll(/^(?:async\s+)?(?:def|class)\s+([A-Za-z]\w*)/gm),
	].map((match) => match[1] ?? "");
	const imported = [
		...code.matchAll(/^from\s+\.\S*\s+import\s+(\([^)]*\)|[^\n(]+)/gm),
	].flatMap((match) =>
		listNames((match[1] ?? "").replace(/[()\n]/g, " ").replace(/\s+/g, " ")),
	);
	return [...defined, ...imported].filter((name) => !name.startsWith("_"));
}

function rustExports(text: string): string[] {
	const code = withoutComments(text);
	const items = [
		...code.matchAll(
			/\bpub\s+(?:async\s+)?(?:unsafe\s+)?(?:const\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+([A-Za-z_]\w*)/g,
		),
	].map((match) => match[1] ?? "");
	const uses = [...code.matchAll(/\bpub\s+use\s+([^;]+);/g)].flatMap(
		(match) => {
			const path = match[1] ?? "";
			const group = /\{([^}]*)\}/.exec(path)?.[1];
			if (group !== undefined) return listNames(group.replace(/\bself\b/g, ""));
			const last = path.split("::").pop()?.trim() ?? "";
			return listNames(last === "*" ? "" : last);
		},
	);
	return [...items, ...uses];
}

/** The public names a source file declares, once each, in the order found. Other file types give none. */
export function exportedNames(path: string, text: string): string[] {
	const extension = extensionOf(path);
	let names: string[] = [];
	if (/^(?:[cm]?[jt]sx?)$/.test(extension)) names = javascriptExports(text);
	else if (extension === "py") names = pythonExports(text);
	else if (extension === "rs") names = rustExports(text);
	return [...new Set(names)];
}

/** Which of the names a text mentions as a whole word (an identifier's own boundaries), case kept. */
export function namesIn(names: readonly string[], text: string): string[] {
	return names.filter((name) => {
		const escaped = name.replace(/[$]/g, "\\$");
		return new RegExp(`(?<![\\w$])${escaped}(?![\\w$])`).test(text);
	});
}
