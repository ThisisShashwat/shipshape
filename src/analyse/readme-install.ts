import { handInstallActions } from "../catalogue/readme-words.ts";

/**
 * Whether a paragraph says two kinds of thing to do with files to install a project: get them,
 * unpack them, put them where the program looks ("download the zip, then copy the folder into
 * libraries"). One kind is a sentence about a download, and does not say what to do next. Pure.
 */
export const isHandInstall = (text: string): boolean =>
	handInstallActions.filter((pattern) => pattern.test(text)).length >= 2;
