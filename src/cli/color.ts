import { styleText } from "node:util";
import { plain, type Style } from "../report/style.ts";
import type { Io } from "./io.ts";

const colored: Style = (looks, text) =>
	styleText([...looks], text, { validateStream: false });

/**
 * Colour only for a person at a terminal: not when the output is piped or redirected, not with
 * `--no-color`, and not when the `NO_COLOR` variable is set to anything but nothing (no-color.org).
 */
export function chooseStyle(noColor: boolean, io: Io): Style {
	const off = noColor || !io.color || (io.env.NO_COLOR ?? "") !== "";
	return off ? plain : colored;
}
