/** Every kind of project shipshape knows how to check. The ids are the ones in docs/ship-requirements.md. */
export const projectTypes = [
	"web-app",
	"game-web",
	"game-download",
	"game-platform",
	"game-roblox",
	"mobile-app",
	"desktop-app",
	"cli",
	"library",
	"browser-extension",
	"bot",
	"mod-plugin",
	"docker-image",
	"low-level",
	"contribution",
	"self-hosted",
	"hardware",
] as const;

export type ProjectType = (typeof projectTypes)[number];
