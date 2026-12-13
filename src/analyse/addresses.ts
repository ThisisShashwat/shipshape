/** A web address in free text: up to the first space, bracket or quote. */
export const urlPattern = /https?:\/\/[^\s<>"')\]]+/gi;

/** What ends a sentence, and is no part of the address before it. */
export const trailingPunctuation = /[.,;:!?]+$/;

/** The web addresses written in some text, without the punctuation that ends a sentence. */
export const addressesIn = (text: string): string[] =>
	(text.match(urlPattern) ?? []).map((address) =>
		address.replace(trailingPunctuation, ""),
	);
