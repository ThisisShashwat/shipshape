import { addressKey, mentionsAddress } from "../analyse/address.ts";
import { namedInCommand } from "../analyse/package-mention.ts";
import { isLogoPicture } from "../analyse/readme-pictures.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Fact } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { TreeFacts } from "../model/github.ts";
import type { ReadmePicture } from "../model/image.ts";
import type { Evidence } from "../model/outcome.ts";
import type { ReadmeImage } from "../model/readme.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { readReadme } from "./readme-read.ts";
import { describeShot, didNotLoad } from "./screenshot-read.ts";
import { counted, listed } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const shownImages = 5;

/** Paths are case-sensitive on GitHub, so `Docs/Shot.png` does not find `docs/shot.png`. */
function filesOf(tree: TreeFacts): ReadonlySet<string> {
	return new Set(
		tree.entries.filter((e) => e.type === "blob").map((e) => e.path),
	);
}

/** Whether a picture of the README shows, is broken, or cannot be told from here, and the words for the evidence. */
type Standing = {
	state: "shows" | "broken" | "unknown";
	text: string;
	/** A broken picture's own reason, for the summary. */
	reason?: string;
};

/** A picture that is a file of the repository: found in the file list, missing from it, or the list was not read. */
function localStanding(
	image: ReadmeImage,
	tree: Fact<TreeFacts>,
	files: ReadonlySet<string> | undefined,
): Standing {
	if (files === undefined) {
		return { state: "unknown", text: "file list not read" };
	}
	if (image.localPath !== undefined && files.has(image.localPath)) {
		return { state: "shows", text: "in the repository" };
	}
	const cut = tree.ok && tree.value.truncated;
	return {
		state: cut ? "unknown" : "broken",
		text: "not in the repository",
		reason: "is not in the repository",
	};
}

/**
 * A picture hosted at a web address, from what loading it showed. A picture that was not loaded (it
 * came after the first few) or whose load could not be judged here (a browser that is offline, a site
 * that refuses a browser) is not held against the README.
 */
function hostedStanding(
	picture: ReadmePicture | undefined,
	facts: Facts,
): Standing {
	if (picture === undefined) {
		return {
			state: "unknown",
			text: "hosted elsewhere, not loaded by shipshape",
		};
	}
	const { load } = picture;
	if (!load.ok) {
		const why = whyText(load.why);
		return didNotLoad(load.why, facts)
			? {
					state: "broken",
					text: `does not load: ${why}`,
					reason: why,
				}
			: { state: "unknown", text: `could not be loaded here: ${why}` };
	}
	if (load.value.kind === "bytes" && load.value.file.kind !== "image") {
		const what = describeShot(load.value);
		return { state: "broken", text: `is ${what}`, reason: `it is ${what}` };
	}
	return { state: "shows", text: `loads, ${describeShot(load.value)}` };
}

const readmeImage: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { images } = read.readme.summary;
	const link = { url: read.source.url, source: read.source };
	const pictures = images.filter((image) => !image.badge);
	if (pictures.length === 0) {
		return {
			kind: "notMet",
			summary:
				images.length === 0
					? "The README has no picture of the project."
					: "The README has only badges (status icons), no picture of the project.",
			evidence: [
				{
					label: "Images in the README",
					value:
						images.length === 0
							? "none"
							: `${counted(images.length, "badge")}, no pictures`,
					...link,
				},
			],
		};
	}
	const loads = gathered(facts.readmePictures, "The pictures of the README");
	if (!loads.ok) return unreadable("The pictures of the README", loads);
	const tree = gathered(facts.tree, "The list of files");
	const files = tree.ok ? filesOf(tree.value) : undefined;
	const standings = pictures.map((image) => ({
		image,
		standing:
			image.localPath === undefined
				? hostedStanding(
						loads.value.find((picture) => picture.src === image.src),
						facts,
					)
				: localStanding(image, tree, files),
	}));
	const evidence: Evidence[] = [
		{
			label: "Pictures in the README",
			value: standings
				.slice(0, shownImages)
				.map(({ image, standing }) => `${image.src} (${standing.text})`)
				.join("\n"),
			...link,
		},
	];
	const broken = standings.filter(
		({ standing }) => standing.state === "broken",
	);
	const missing = broken.filter(({ image }) => image.localPath !== undefined);
	const dead = broken.filter(({ image }) => image.localPath === undefined);
	const showing = standings.filter(
		({ standing }) => standing.state !== "broken",
	);
	const hostedOpen = showing.some(
		({ image, standing }) =>
			image.localPath === undefined && standing.state === "unknown",
	);
	const brokenNote = [
		missing.length > 0
			? ` ${counted(missing.length, "image")} point at files that are not in the repository (${missing.map(({ image }) => image.src).join(", ")}).`
			: "",
		dead.length > 0
			? ` ${counted(dead.length, "picture")} hosted elsewhere ${dead.length === 1 ? "does" : "do"} not load: ${dead.map(({ image, standing }) => `${image.src} (${standing.reason})`).join("; ")}.`
			: "",
	].join("");
	if (
		standings.some(({ standing }) => standing.state === "shows") ||
		hostedOpen
	) {
		if (showing.every(({ image }) => isLogoPicture(image.src))) {
			return {
				kind: "borderline",
				summary: `The README's ${showing.length === 1 ? "only picture looks" : `${showing.length} pictures all look`} like a logo or a banner (${listed(
					showing.map(({ image }) => image.src),
					3,
				)}), which does not show what the project does.${brokenNote} A screenshot, photo or recording would.`,
				evidence,
			};
		}
		return {
			kind: "met",
			summary: `The README shows the project in ${counted(showing.length, "picture")}.${brokenNote}`,
			evidence,
		};
	}
	if (showing.length > 0) {
		// Only pictures that are files of the repository, and the list of files could not settle them.
		if (!tree.ok) return unreadable("The list of files", tree);
		return {
			kind: "met",
			summary: `The README shows pictures from files in the repository; the list of files was cut by ${hostName(facts)}, so they could not all be confirmed.`,
			evidence,
		};
	}
	const onlyMissing = dead.length === 0;
	return {
		kind: "notMet",
		summary: onlyMissing
			? `The README points at ${counted(missing.length, "picture")} that ${missing.length === 1 ? "is" : "are"} not in the repository, so ${hostName(facts)} shows a broken image. Commit the file, or fix the path (it is case-sensitive).`
			: `The README points at ${counted(broken.length, "picture")} that ${broken.length === 1 ? "does" : "do"} not show, so ${hostName(facts)} shows a broken image.${brokenNote} Fix the link, or commit the picture to the repository and point at that file.`,
		evidence,
	};
};

const readmeDemoLink: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const playable = facts.submission.playableUrl.trim();
	if (addressKey(playable) === undefined) {
		return {
			kind: "notApplicable",
			summary:
				"There is no Playable URL that is a web address to look for in the README.",
		};
	}
	const found = mentionsAddress(read.readme.text, playable);
	const link = {
		label: "Playable URL",
		value: playable,
		url: read.source.url,
		source: read.source,
	};
	if (found) {
		return {
			kind: "met",
			summary: "The README links to the Playable URL.",
			evidence: [link, { label: "In the README", value: "yes" }],
		};
	}
	// A package or an image is used by its name, so a README that says how to install or run it by
	// that name has pointed the reader to it, as well as a link would.
	const named = namedInCommand(facts.playableLink, read.readme.summary);
	if (named !== undefined) {
		return {
			kind: "met",
			summary: `The README does not link to the Playable URL, but it names the ${named.noun} in a command, which is how a reader uses it.`,
			evidence: [
				link,
				{
					label: "In the README",
					value: `no link, the ${named.noun} is named`,
				},
				{ label: "Command naming it", value: named.line },
			],
		};
	}
	return {
		kind: "notMet",
		summary:
			"The README does not link to the Playable URL. A link near the top lets anyone who opens the repository try the project in one click.",
		evidence: [link, { label: "In the README", value: "no" }],
	};
};

export const readmeLinkChecks: Record<string, Check> = {
	"README-IMAGE": readmeImage,
	"README-DEMO-LINK": readmeDemoLink,
};
