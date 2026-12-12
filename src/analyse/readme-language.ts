import {
	englishFunctionWords,
	otherScripts,
} from "../catalogue/language-words.ts";
import { readmeThresholds } from "../catalogue/thresholds.ts";
import type { ReadmeLanguage } from "../model/readme.ts";

const english = new Set(englishFunctionWords);
const urlPattern = /\b(?:https?:\/\/|www\.)\S+/gi;
/** A word: a run of letters, or one Chinese or Japanese character (which has no spaces around it). */
const wordPattern =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|\p{L}+/gu;

const scriptCounters = otherScripts.map(({ name, script }) => ({
	name,
	pattern: new RegExp(`\\p{Script=${script}}`, "gu"),
}));

const count = (text: string, pattern: RegExp): number =>
	text.match(pattern)?.length ?? 0;

/** The script most of the letters are written in, when it is not Latin (more than half of them). */
function dominantScript(text: string): string | undefined {
	const letters = count(text, /\p{L}/gu);
	const byName = new Map<string, number>();
	for (const { name, pattern } of scriptCounters) {
		byName.set(name, (byName.get(name) ?? 0) + count(text, pattern));
	}
	const [name, total] = [...byName].sort((a, b) => b[1] - a[1])[0] ?? [];
	return name !== undefined && total !== undefined && total * 2 > letters
		? name
		: undefined;
}

/**
 * A guess at whether the prose of a README is English, from the share of its words that are common
 * English words (`the`, `and`, `of`: about one word in five in English prose, almost none in any
 * other language). Prose that is too short to tell, or that is a mix with enough English in it, is
 * English: the guess only says "not English" when it is clear, because a rule that steps aside for
 * a README it cannot read must not do so for one it can. Pure.
 */
export function guessLanguage(prose: string): ReadmeLanguage {
	const words = (prose.replace(urlPattern, " ").match(wordPattern) ?? []).map(
		(word) => word.toLowerCase(),
	);
	const hits = words.filter((word) => english.has(word)).length;
	const englishShare = words.length === 0 ? 0 : hits / words.length;
	const script = dominantScript(prose);
	const enough =
		words.length >=
		(script === undefined
			? readmeThresholds.languageMinLatinWords
			: readmeThresholds.languageMinWords);
	const clear = enough && englishShare < readmeThresholds.languageEnglishShare;
	return {
		english: !clear,
		words: words.length,
		englishShare,
		...(script === undefined ? {} : { script }),
	};
}
