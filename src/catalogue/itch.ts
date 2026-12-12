/**
 * What an itch.io game page is built from. itch.io marks a game that plays in the browser in one of
 * two ways: an `iframe_placeholder` box (the "Run game" button, for a game that starts when asked)
 * or an `html_embed_widget` (a game that starts by itself, the frame already holding the game), and
 * lists each uploaded file with an icon for its platform. These class names are not documented by
 * itch.io: they were observed on the pages of two browser games (one of each kind) and a downloadable
 * game on 2026-12-12 (the embed class is absent from the downloadable one), so a change on their side
 * shows as "no browser version" and "no download", and the rules say they come from the page's
 * markup.
 */
export const itchBrowserPlayClasses: readonly string[] = [
	"iframe_placeholder",
	"html_embed_widget",
];

/**
 * The box that holds the game's own description (controls, install notes, credits), below the
 * header and the list of files. Observed the same way as the classes above, on three game pages on
 * 2026-12-12: `<div class="formatted_description user_formatted">`. The visible text of the page
 * reaches a reader only up to its first 2,000 characters. The description starts near the top of that
 * text (about character 200) but runs past it on a long page (three of the six pages looked at), and
 * its end is where install notes and controls usually are, so this box is read apart, up to 4,000.
 */
export const itchDescriptionClass = "formatted_description";

export type ItchPlatform = "windows" | "linux" | "macos" | "android";

/** The icon class of an uploaded file, and the platform it stands for. */
export const itchPlatformClasses: Readonly<Record<string, ItchPlatform>> = {
	"icon-windows8": "windows",
	"icon-tux": "linux",
	"icon-apple": "macos",
	"icon-android": "android",
};
