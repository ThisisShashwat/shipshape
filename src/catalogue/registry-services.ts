import type { HostOrigin } from "./hosts.ts";

/**
 * Where each kind of entry is published, by the `service` slug that `classifyUrl` gives a link
 * (see `link-shapes.ts`). `origin` says whether the guidelines name the host or shipshape added it.
 */
export type PublishingService = {
	service: string;
	/** What a person calls it, for the report. */
	label: string;
	origin: HostOrigin;
};

/** Package pages: a CLI or a library is published to one of these. */
export const packageServices: readonly PublishingService[] = [
	{ service: "npm", label: "npm", origin: "guidelines" },
	{ service: "pypi", label: "PyPI", origin: "guidelines" },
	{ service: "crates", label: "crates.io", origin: "guidelines" },
	{ service: "rubygems", label: "RubyGems", origin: "shipshape" },
	{ service: "nuget", label: "NuGet", origin: "shipshape" },
	{ service: "go", label: "pkg.go.dev", origin: "shipshape" },
	{ service: "maven", label: "Maven Central", origin: "shipshape" },
	{ service: "homebrew", label: "Homebrew", origin: "shipshape" },
	{ service: "aur", label: "the Arch User Repository", origin: "shipshape" },
	{ service: "pub", label: "pub.dev", origin: "shipshape" },
	{ service: "packagist", label: "Packagist", origin: "shipshape" },
	{ service: "hex", label: "Hex", origin: "shipshape" },
	{ service: "jsr", label: "JSR", origin: "shipshape" },
	{ service: "hackage", label: "Hackage", origin: "shipshape" },
	{ service: "clojars", label: "Clojars", origin: "shipshape" },
	{ service: "juliahub", label: "JuliaHub", origin: "shipshape" },
	{ service: "cran", label: "CRAN", origin: "shipshape" },
	{ service: "metacpan", label: "MetaCPAN", origin: "shipshape" },
	{ service: "luarocks", label: "LuaRocks", origin: "shipshape" },
	{ service: "ocaml", label: "the OCaml package site", origin: "shipshape" },
	{
		service: "swift-package-index",
		label: "the Swift Package Index",
		origin: "shipshape",
	},
	{ service: "cocoapods", label: "CocoaPods", origin: "shipshape" },
	{ service: "elm", label: "the Elm package site", origin: "shipshape" },
	{ service: "nimble", label: "Nimble", origin: "shipshape" },
	{ service: "conda", label: "Anaconda.org", origin: "shipshape" },
	{
		service: "arduino-libraries",
		label: "the Arduino Library Manager",
		origin: "shipshape",
	},
	{
		service: "platformio",
		label: "the PlatformIO Registry",
		origin: "shipshape",
	},
];

/** Where a browser extension is published. The guidelines name the first two. */
export const extensionStores: readonly PublishingService[] = [
	{ service: "firefox-addons", label: "Firefox Add-ons", origin: "guidelines" },
	{
		service: "chrome-web-store",
		label: "the Chrome Web Store",
		origin: "guidelines",
	},
	{
		service: "edge-addons",
		label: "Microsoft Edge Add-ons",
		origin: "shipshape",
	},
];

/** Where a mod or plugin is published. */
export const modHosts: readonly PublishingService[] = [
	{ service: "modrinth", label: "Modrinth", origin: "guidelines" },
	{ service: "curseforge", label: "CurseForge", origin: "guidelines" },
	{
		service: "steam-workshop",
		label: "the Steam Workshop",
		origin: "guidelines",
	},
	{
		service: "vscode-marketplace",
		label: "the VS Code Marketplace",
		origin: "guidelines",
	},
	{ service: "open-vsx", label: "Open VSX", origin: "guidelines" },
	{ service: "hangar", label: "Hangar", origin: "guidelines" },
	{ service: "thunderstore", label: "Thunderstore", origin: "guidelines" },
	{ service: "spigot", label: "SpigotMC", origin: "shipshape" },
	{ service: "bukkit", label: "BukkitDev", origin: "shipshape" },
	{ service: "nexusmods", label: "Nexus Mods", origin: "shipshape" },
	{
		service: "jetbrains-marketplace",
		label: "the JetBrains Marketplace",
		origin: "shipshape",
	},
];

/** Where a container image is published. */
export const imageHosts: readonly PublishingService[] = [
	{ service: "docker-hub", label: "Docker Hub", origin: "guidelines" },
	{
		service: "ghcr",
		label: "the GitHub Container Registry",
		origin: "guidelines",
	},
	{ service: "quay", label: "Quay", origin: "guidelines" },
	{ service: "gcr", label: "Google Container Registry", origin: "guidelines" },
	{ service: "ecr-public", label: "Amazon ECR Public", origin: "guidelines" },
];

/** Where a bot's test server or channel is: an invite to a Discord server, or a Slack join or channel link. */
export const serverInvites: readonly PublishingService[] = [
	{
		service: "discord-server-invite",
		label: "a Discord server invite",
		origin: "guidelines",
	},
	{
		service: "slack-join",
		label: "a Slack workspace invite",
		origin: "guidelines",
	},
	{
		service: "slack-channel",
		label: "a Slack channel link",
		origin: "guidelines",
	},
];

export const serviceLabel = (
	list: readonly PublishingService[],
	service: string | undefined,
): string | undefined => list.find((entry) => entry.service === service)?.label;

export const isService = (
	list: readonly PublishingService[],
	service: string | undefined,
): boolean =>
	service !== undefined && serviceLabel(list, service) !== undefined;
