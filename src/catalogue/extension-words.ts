/**
 * Words in a README that say how to load an extension that is not in a store: Chrome's and Edge's
 * "Load unpacked" and developer mode, Firefox's temporary add-on page. Matched as whole words after
 * lower-casing and dropping punctuation, so `chrome://extensions` is "chrome extensions". Evidence
 * for EXT-PENDING, shown to a person.
 */
export const extensionLoadWords: readonly string[] = [
	"load unpacked",
	"chrome://extensions",
	"edge://extensions",
	"about:debugging",
	"about:addons",
	"developer mode",
	"load temporary add-on",
	"load temporary addon",
	"temporary add-on",
	"temporary addon",
	"install from file",
	"drag and drop the crx",
];

/** Words that say the extension has been sent to a store and is waiting for its review. */
export const extensionProofWords: readonly string[] = [
	"submitted to the chrome web store",
	"submitted to the firefox",
	"submitted to firefox",
	"submitted for review",
	"submitted to the store",
	"under review",
	"in review",
	"pending review",
	"review pending",
	"awaiting review",
	"waiting for review",
	"waiting for approval",
	"awaiting approval",
	"pending approval",
	"store review",
	"in the review queue",
];

/**
 * A picture whose file name or description names a store's developer pages: the kind of image that
 * shows a submission waiting for review. Only a hint for the person who judges the proof.
 */
export const proofImagePattern =
	/store|dashboard|developer|review|submission|submitted|console/i;
