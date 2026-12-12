/** Put text on the clipboard. The async API needs a secure page and a user gesture; the old way is the fallback. Says whether either worked. */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return copyWithSelection(text);
	}
}

/** The fallback: select the text in a hidden field and ask the browser to copy the selection. */
function copyWithSelection(text: string): boolean {
	const field = document.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.position = "fixed";
	field.style.opacity = "0";
	document.body.append(field);
	try {
		field.select();
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		field.remove();
	}
}

/** Offer text to the person as a file to save, through a Blob and a temporary link. */
export function downloadText(
	filename: string,
	text: string,
	type = "application/json",
): void {
	const url = URL.createObjectURL(new Blob([text], { type }));
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
}
