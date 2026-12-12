import type { ProjectType } from "../model/project-type.ts";

/** What each project type is, in words, for a person choosing one. The same words as the project types table of docs/ship-requirements.md. */
export const projectTypeTitles: Record<ProjectType, string> = {
	"web-app": "Website or web application",
	"game-web": "Game played in the browser",
	"game-download": "Game that is downloaded and run",
	"game-platform": "Game for a console, handheld or retro system",
	"game-roblox": "Roblox game",
	"mobile-app": "Android or iOS app",
	"desktop-app": "Windows, Mac or Linux application",
	cli: "Command-line tool",
	library: "Package other projects import",
	"browser-extension": "Browser extension",
	bot: "Discord or Slack bot",
	"mod-plugin": "Mod or plugin for another program",
	"docker-image": "Docker image",
	"low-level": "Operating system, firmware-level or emulated software",
	contribution: "Pull request to someone else's project",
	"self-hosted": "Software people run on their own server",
	hardware: "PCB, wiring, 3D-printed or electronics project",
};
