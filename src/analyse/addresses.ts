/** The web addresses written in some text, without the punctuation that ends a sentence. */
export const addressesIn = (text: string): string[] =>
	(text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []).map((url) =>
		url.replace(/[.,;:!?]+$/, ""),
	);
