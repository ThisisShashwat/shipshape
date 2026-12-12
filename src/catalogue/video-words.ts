/**
 * Words on a link or beside it that say it is a demo video. They decide whether a Google Drive or
 * Discord link in a README is a video (the demo) or some other file, because those hosts serve both.
 */
export const videoLinkWords = [
	"demo",
	"video",
	"watch",
	"walkthrough",
	"walk-through",
	"recording",
	"screencast",
	"showcase",
	"preview",
	"clip",
	"trailer",
	"gameplay",
] as const;

export const videoLinkPattern = new RegExp(
	`\\b(?:${videoLinkWords.join("|")})`,
	"i",
);
