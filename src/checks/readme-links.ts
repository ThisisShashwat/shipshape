import { addressKey, mentionsAddress } from "../analyse/address.ts";
import type { TreeFacts } from "../model/github.ts";
import type { Evidence } from "../model/outcome.ts";
import type { ReadmeImage } from "../model/readme.ts";
import type { Check } from "./context.ts";
import { readReadme } from "./readme-read.ts";
import { counted } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const shownImages = 5;

/** Paths are case-sensitive on GitHub, so `Docs/Shot.png` does not find `docs/shot.png`. */
function filesOf(tree: TreeFacts): ReadonlySet<string> {
	return new Set(
		tree.entries.filter((e) => e.type === "blob").map((e) => e.path),
	);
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
	const hosted = pictures.filter((image) => image.localPath === undefined);
	const local = pictures.filter((image) => image.localPath !== undefined);
	const tree = gathered(facts.tree, "The list of files");
	const files = tree.ok ? filesOf(tree.value) : undefined;
	const exists = (image: ReadmeImage) =>
		image.localPath !== undefined && files?.has(image.localPath) === true;
	const missing = local.filter((image) => !exists(image));
	const evidence: Evidence[] = [
		{
			label: "Pictures in the README",
			value: pictures
				.slice(0, shownImages)
				.map((image) => {
					const status =
						image.localPath === undefined
							? "hosted elsewhere, not loaded by shipshape"
							: files === undefined
								? "file list not read"
								: exists(image)
									? "in the repository"
									: "not in the repository";
					return `${image.src} (${status})`;
				})
				.join("\n"),
			...link,
		},
	];
	if (local.some(exists) || hosted.length > 0) {
		const brokenNote =
			missing.length > 0
				? ` ${counted(missing.length, "image")} point at files that are not in the repository (${missing.map((image) => image.src).join(", ")}).`
				: "";
		return {
			kind: "met",
			summary: `The README shows the project in ${counted(pictures.length, "picture")}.${brokenNote}`,
			evidence,
		};
	}
	if (!tree.ok) return unreadable("The list of files", tree);
	if (tree.value.truncated) {
		return {
			kind: "met",
			summary:
				"The README shows pictures from files in the repository; the list of files was cut by GitHub, so they could not all be confirmed.",
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The README points at ${counted(missing.length, "picture")} that ${missing.length === 1 ? "is" : "are"} not in the repository, so GitHub shows a broken image. Commit the file, or fix the path (it is case-sensitive).`,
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
	return {
		kind: found ? "met" : "notMet",
		summary: found
			? "The README links to the Playable URL."
			: "The README does not link to the Playable URL. A link near the top lets anyone who opens the repository try the project in one click.",
		evidence: [
			{
				label: "Playable URL",
				value: playable,
				url: read.source.url,
				source: read.source,
			},
			{ label: "In the README", value: found ? "yes" : "no" },
		],
	};
};

export const readmeLinkChecks: Record<string, Check> = {
	"README-IMAGE": readmeImage,
	"README-DEMO-LINK": readmeDemoLink,
};
