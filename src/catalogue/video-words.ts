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

/**
 * A path on a file-sharing host that cannot be a video: a folder (`/drive/folders/<id>`), or a file
 * named as an archive, an installer or a document. A Drive folder or build archive given as the
 * Playable URL is a file share for `PLAY-FORM` to judge, not a demo video for the video-host rules.
 */
export const notVideoPath =
	/(?:^|\/)folders\/|\.(?:zip|7z|rar|tar|gz|tgz|exe|msi|dmg|pkg|deb|apk|ipa|pdf|docx?|pptx?|xlsx?)$/i;
