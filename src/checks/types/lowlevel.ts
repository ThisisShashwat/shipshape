import {
	emulatorImageExtensions,
	emulatorPrograms,
} from "../../catalogue/low-level-words.ts";
import type { ReleaseAsset } from "../../model/github.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { list, readmeOf } from "../readme-text.ts";
import { namesText, readReleaseFiles } from "./builds.ts";

const extensionOf = (name: string): string =>
	name.slice(name.lastIndexOf(".") + 1).toLowerCase();

/** A line of a README code block with its prompt and `sudo` taken off. */
const commandOf = (line: string): string =>
	line
		.trim()
		.replace(/^\$\s*/, "")
		.replace(/^sudo\s+/, "");

const isEmulatorCommand = (line: string): boolean => {
	const command = commandOf(line).toLowerCase();
	return emulatorPrograms.some(
		(program) =>
			command.startsWith(program) &&
			/^[\w-]*(\s|$)/.test(command.slice(program.length)),
	);
};

/** The emulator command lines of the README's code blocks, as written. */
function emulatorCommands(blocks: readonly { text: string }[]): string[] {
	return blocks
		.flatMap((block) => block.text.split(/\r?\n/))
		.filter(isEmulatorCommand)
		.map((line) => line.trim());
}

/** What an emulator command says about the release: which of its files it names. */
function commandText(line: string, assets: readonly ReleaseAsset[]): string {
	const named = assets.find((asset) => line.includes(asset.name));
	return named
		? `${line} (names the release file ${named.name})`
		: `${line} (names no file of the release)`;
}

const lowEmuRelease: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link } = target;
	const readme = readmeOf(facts);
	const commands = emulatorCommands(readme.summary?.codeBlocks ?? []);
	const mentionsEmulator =
		commands.length > 0 || (readme.summary?.mentions.emulator.length ?? 0) > 0;
	if (link.kind !== "release") {
		return mentionsEmulator
			? {
					kind: "notMet",
					summary:
						"The README runs the project in an emulator, but the Playable URL is not a GitHub release: link the release that holds the built image, so it runs with no building.",
					evidence: [
						{
							label: "Emulator in the README",
							value: list(commands) || "mentioned",
						},
					],
				}
			: {
					kind: "notApplicable",
					summary:
						"Nothing shows that the project runs in an emulator, and the Playable URL is not a release (GAME-NO-EMU-VIDEO asks for a video of it on the real hardware).",
				};
	}
	const read = readReleaseFiles(facts, link);
	if ("stop" in read) return read.stop;
	const assets = read.files?.assets ?? [];
	const images = assets.filter((asset) =>
		emulatorImageExtensions.includes(extensionOf(asset.name)),
	);
	if (images.length === 0) {
		return {
			kind: "notMet",
			summary: read.files
				? `The release ${read.files.tag} has no built image an emulator can start (.iso, .img, .bin, .elf, .qcow2 and the like): attach the built system, not only the source.`
				: "There is no release: attach a built image (.iso, .img and the like) to a GitHub release.",
			evidence: [
				{
					label: "Release files",
					value: read.files ? namesText(assets) : "no release",
				},
			],
		};
	}
	return question(
		"Does the release run in the emulator with no building and no extra files?",
		[
			["Release files", namesText(assets)],
			[
				"The emulator command",
				commands.length > 0
					? list(commands.map((line) => commandText(line, assets)))
					: "none in the README",
			],
		],
	);
};

export const lowLevelChecks: Record<string, Check> = {
	"LOW-EMU-RELEASE": lowEmuRelease,
};
