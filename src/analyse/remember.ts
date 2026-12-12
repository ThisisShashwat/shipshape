/** A text this long is worth remembering the result for; a short one is cheaper to work out again. */
const longText = 200;
/** How many results are kept: a README, a description and a few more are in play at once. */
const kept = 16;

/**
 * Makes `work`, a function of a text alone, remember its result for the last few long texts. A
 * README is read by many rules, and a report is built again from the same facts each time an
 * answer changes, so without this most of a report's time went on working out the same things
 * about the same text. Short texts (a phrase, a term) are not kept: they are cheap, and would push
 * the README out. The result is shared between callers, so it must not be changed.
 */
export function rememberLong<T>(
	work: (text: string) => T,
): (text: string) => T {
	const results = new Map<string, T>();
	return (text) => {
		if (text.length < longText) return work(text);
		if (results.has(text)) return results.get(text) as T;
		const result = work(text);
		if (results.size >= kept) {
			const oldest = results.keys().next();
			if (!oldest.done) results.delete(oldest.value);
		}
		results.set(text, result);
		return result;
	};
}
