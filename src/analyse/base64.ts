/** Bytes as base64 text: how a file that is not text travels in a fact, which is JSON. */
export function toBase64(bytes: Uint8Array): string {
	// `String.fromCharCode` takes its arguments one by one, so a long file goes in pieces.
	const piece = 0x8000;
	let binary = "";
	for (let at = 0; at < bytes.length; at += piece) {
		binary += String.fromCharCode(...bytes.subarray(at, at + piece));
	}
	return btoa(binary);
}

/** The bytes of base64 text, or `undefined` when the text is not base64. */
export function fromBase64(text: string): Uint8Array | undefined {
	try {
		return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
	} catch {
		return undefined;
	}
}
