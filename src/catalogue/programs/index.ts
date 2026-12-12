import type { ProgramPack } from "../../model/program.ts";
import { hackcraft } from "./hackcraft.ts";
import { horizons } from "./horizons.ts";
import { macondo } from "./macondo.ts";
import { polygon } from "./polygon.ts";
import { spud } from "./spud.ts";

/** Every program shipshape has a pack for, in the order `shipshape programs` lists them. */
export const programs: readonly ProgramPack[] = [
	macondo,
	horizons,
	hackcraft,
	polygon,
	spud,
];

export const programById: ReadonlyMap<string, ProgramPack> = new Map(
	programs.map((pack) => [pack.id, pack]),
);
