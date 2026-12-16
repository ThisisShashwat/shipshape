import {
	hacsInstallExclusions,
	hacsInstallVerb,
	hacsNames,
} from "../catalogue/home-assistant.ts";
import { handInstallActions } from "../catalogue/readme-words.ts";

/**
 * Whether a paragraph says two kinds of thing to do with files to install a project: get them,
 * unpack them, put them where the program looks ("download the zip, then copy the folder into
 * libraries"). One kind is a sentence about a download, and does not say what to do next. Pure.
 */
export const isHandInstall = (text: string): boolean =>
	handInstallActions.filter((pattern) => pattern.test(text)).length >= 2;

/**
 * Whether a paragraph has a sentence that names the community store (HACS, the Marketplace) and an
 * install verb, and is not about installing the store or about the project not being in it: the
 * install of an integration or a card written as a sentence instead of a list. Pure.
 */
export const isStoreInstall = (text: string): boolean =>
	text
		.split(/(?<=[.!?])\s+/)
		.some(
			(sentence) =>
				hacsNames.test(sentence) &&
				hacsInstallVerb.test(sentence) &&
				!hacsInstallExclusions.some((pattern) => pattern.test(sentence)),
		);
