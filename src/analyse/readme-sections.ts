import type { ReadmeCodeBlock, ReadmeSection } from "../model/readme.ts";
import { headingKinds } from "./heading-kinds.ts";
import type { Block } from "./readme-blocks.ts";
import { isHandInstall, isStoreInstall } from "./readme-install.ts";
import { isStartStep } from "./readme-start.ts";

/** Each heading with what is under it, up to the next heading of the same or a higher level. */
export function buildSections(blocks: readonly Block[]): ReadmeSection[] {
	const sections: ReadmeSection[] = [];
	let open: ReadmeSection[] = [];
	for (const block of blocks) {
		if (block.kind === "heading") {
			open = open.filter((section) => section.level < block.level);
			const section: ReadmeSection = {
				heading: block.text,
				level: block.level,
				kinds: headingKinds(block.text),
				words: 0,
				codeBlocks: 0,
				numberedItems: 0,
				bulletItems: 0,
				tableRows: 0,
				installSentences: 0,
				storeInstalls: 0,
			};
			sections.push(section);
			open.push(section);
			continue;
		}
		const startsProject =
			block.kind === "prose" &&
			block.form === "list" &&
			isStartStep(block.text);
		const installsByHand =
			block.kind === "prose" &&
			block.form === "paragraph" &&
			isHandInstall(block.text);
		const installsByStore =
			block.kind === "prose" &&
			block.form !== "table" &&
			isStoreInstall(block.text);
		for (const section of open) {
			if (block.kind === "prose") {
				section.words += block.words;
				if (block.form === "table") section.tableRows += 1;
				if (installsByHand) section.installSentences += 1;
				if (installsByStore) section.storeInstalls += 1;
				if (startsProject && section.startStep === undefined) {
					section.startStep = block.text;
				}
			} else if (block.kind === "code") section.codeBlocks += 1;
			else if (block.ordered) section.numberedItems += 1;
			else section.bulletItems += 1;
		}
	}
	return sections;
}

/** The code blocks, each with the heading it sits under. */
export function buildCodeBlocks(blocks: readonly Block[]): ReadmeCodeBlock[] {
	const found: ReadmeCodeBlock[] = [];
	let section: string | undefined;
	for (const block of blocks) {
		if (block.kind === "heading") section = block.text;
		else if (block.kind === "code") {
			found.push({
				text: block.text,
				...(block.lang ? { lang: block.lang } : {}),
				...(section ? { section } : {}),
			});
		}
	}
	return found;
}
