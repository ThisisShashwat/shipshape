/**
 * What an itch.io game page is built from. itch.io marks a game that plays in the browser with an
 * `iframe_placeholder` box (the "Run game" button) and lists each uploaded file with an icon for its
 * platform. These class names are not documented by itch.io: they were observed on the pages of a
 * browser game and a downloadable game on 2026-12-12, so a change on their side shows as "no browser
 * version" and "no download", and the rules say they come from the page's markup.
 */
export const itchBrowserPlayClass = "iframe_placeholder";

export type ItchPlatform = "windows" | "linux" | "macos" | "android";

/** The icon class of an uploaded file, and the platform it stands for. */
export const itchPlatformClasses: Readonly<Record<string, ItchPlatform>> = {
	"icon-windows8": "windows",
	"icon-tux": "linux",
	"icon-apple": "macos",
	"icon-android": "android",
};
