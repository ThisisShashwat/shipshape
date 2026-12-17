import type { ProgramPack } from "../../model/program.ts";

/**
 * What a game engine leaves in a repository: its project file (Godot, Unity, Unreal, GameMaker,
 * Defold, Construct, RPG Maker, Flax). The page says engine-less and then lists tiers of graphics
 * libraries, never engines, and names the JavaScript canvas and Pygame as fine.
 */
const engineProjectFiles = [
	"project.godot",
	"*.uproject",
	"*.yyp",
	"**/ProjectSettings/ProjectVersion.txt",
	"game.project",
	"*.c3p",
	"*.rmmzproject",
	"*.rmmvproject",
	"*.rpgproject",
	"*.flaxproj",
];

/**
 * Packages that call themselves a game engine (Phaser, Babylon.js, PlayCanvas, Excalibur, melonJS,
 * Ursina, Panda3D, Pyxel). Not here: Pygame, which the page names as fine; three.js and Pixi.js,
 * which draw and are not engines; and game libraries that do not use the word.
 */
const engineNames = [
	"phaser",
	"babylonjs",
	"@babylonjs/*",
	"playcanvas",
	"excalibur",
	"melonjs",
	"ursina",
	"panda3d",
	"pyxel",
];

const fix =
	"This program is for games made without a game engine. Build the game on a graphics library or from scratch (the JavaScript canvas, Pygame and OpenGL all count), or ask the program whether yours may stay.";
const says =
	"Your challenge is to make a video game without making use of a game engine.";

export const mipmap: ProgramPack = {
	id: "mipmap",
	name: "Mipmap",
	page: "https://mipmap.hackclub.com",
	readOn: "2026-12-16",
	status: "ongoing",
	statusObserved: "2026-12-17",
	endDate: "2027-01-01",
	rules: [
		{
			id: "PROG-MIPMAP-1",
			title: "The project has no game engine's project file",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "filesAbsent", globs: engineProjectFiles },
			fix,
			says,
		},
		{
			id: "PROG-MIPMAP-2",
			title: "The project does not depend on a game engine",
			level: "required",
			appliesTo: "all",
			predicate: { kind: "dependenciesAbsent", names: engineNames },
			fix,
			says,
		},
	],
};
