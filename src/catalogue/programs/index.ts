import type { ProgramPack } from "../../model/program.ts";
import { bashed } from "./bashed.ts";
import { boba } from "./boba.ts";
import { cupid } from "./cupid.ts";
import { expedition } from "./expedition.ts";
import { fabricate } from "./fabricate.ts";
import { fallen } from "./fallen.ts";
import { flavorless } from "./flavorless.ts";
import { folktale } from "./folktale.ts";
import { hackcraft } from "./hackcraft.ts";
import { horizons } from "./horizons.ts";
import { macondo } from "./macondo.ts";
import { mipmap } from "./mipmap.ts";
import { polygon } from "./polygon.ts";
import { spud } from "./spud.ts";
import { storyboard } from "./storyboard.ts";
import { swirl } from "./swirl.ts";
import { torque } from "./torque.ts";
import { tty } from "./tty.ts";
import { twisted } from "./twisted.ts";

/** Every program shipshape has a pack for, in the order `shipshape programs` lists them. */
export const programs: readonly ProgramPack[] = [
	bashed,
	boba,
	cupid,
	expedition,
	fabricate,
	fallen,
	flavorless,
	folktale,
	hackcraft,
	horizons,
	macondo,
	mipmap,
	polygon,
	spud,
	storyboard,
	swirl,
	torque,
	tty,
	twisted,
];

export const programById: ReadonlyMap<string, ProgramPack> = new Map(
	programs.map((pack) => [pack.id, pack]),
);
