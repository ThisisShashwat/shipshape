import type { UrlIdName, UrlIds, UrlKind } from "../model/url.ts";
import type { HostOrigin } from "./hosts.ts";

/**
 * What a link to one service looks like, so that `classifyUrl` can name its kind and pick the ids
 * out of it. The first shape that matches wins, so a narrow shape goes before a broad one.
 */
export type LinkShape = {
	/** A lower-case slug: `npm`, `chrome-web-store`, `discord-install`. */
	service: string;
	kind: UrlKind;
	/** Host patterns, as in `HostEntry`. */
	hosts: string[];
	/** Matched against the decoded path (which starts with `/`). Named groups become ids. */
	path?: RegExp;
	/** Query parameters that become ids: parameter name to id name. */
	query?: Record<string, UrlIdName>;
	/** Query parameters that must be present for the shape to match. */
	requireQuery?: string[];
	/** The part of the host before the matched pattern becomes this id (`creator.itch.io`). */
	subdomainId?: UrlIdName;
	/** Ids that are always true of this service. */
	fixed?: UrlIds;
	origin: HostOrigin;
	/** Real-looking links of this shape. A test checks that each one classifies as this shape. */
	examples: string[];
};

function shape(
	kind: UrlKind,
	service: string,
	hosts: string | string[],
	rest: Partial<Omit<LinkShape, "kind" | "service" | "hosts" | "examples">> & {
		examples: string[];
	},
): LinkShape {
	return {
		kind,
		service,
		hosts: [hosts].flat(),
		origin: "shipshape",
		...rest,
	};
}

const scoped = "(?<name>@[^/]+/[^/]+|[^/]+)";

const packages: LinkShape[] = [
	shape("package", "npm", "npmjs.com", {
		origin: "guidelines",
		path: new RegExp(`^/package/${scoped}`),
		examples: [
			"https://www.npmjs.com/package/left-pad",
			"https://www.npmjs.com/package/@scope/pkg/v/1.2.3",
		],
	}),
	shape("package", "pypi", "pypi.org", {
		origin: "guidelines",
		path: /^\/project\/(?<name>[^/]+)/,
		examples: [
			"https://pypi.org/project/requests/",
			"https://pypi.org/project/requests/2.0.0/",
		],
	}),
	shape("package", "pypi", "pypi.python.org", {
		origin: "guidelines",
		path: /^\/pypi\/(?<name>[^/]+)/,
		examples: ["https://pypi.python.org/pypi/requests"],
	}),
	shape("package", "crates", "crates.io", {
		origin: "guidelines",
		path: /^\/crates\/(?<name>[^/]+)/,
		examples: [
			"https://crates.io/crates/serde",
			"https://crates.io/crates/serde/1.0.0",
		],
	}),
	shape("package", "rubygems", "rubygems.org", {
		path: /^\/gems\/(?<name>[^/]+)/,
		examples: ["https://rubygems.org/gems/rails"],
	}),
	shape("package", "nuget", "nuget.org", {
		path: /^\/packages\/(?<name>[^/]+)/,
		examples: ["https://www.nuget.org/packages/Newtonsoft.Json"],
	}),
	shape("package", "go", "pkg.go.dev", {
		path: /^\/(?<name>[^/@]*\.[^/@]*(?:\/[^/@]+)*)/,
		examples: [
			"https://pkg.go.dev/github.com/spf13/cobra",
			"https://pkg.go.dev/github.com/spf13/cobra@v1.8.0",
		],
	}),
	shape(
		"package",
		"maven",
		["central.sonatype.com", "search.maven.org", "mvnrepository.com"],
		{
			path: /^\/artifact\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
			examples: [
				"https://central.sonatype.com/artifact/org.apache.commons/commons-lang3",
				"https://mvnrepository.com/artifact/com.google.guava/guava",
			],
		},
	),
	shape("package", "homebrew", "formulae.brew.sh", {
		path: /^\/formula\/(?<name>[^/]+)/,
		examples: ["https://formulae.brew.sh/formula/wget"],
	}),
	shape("package", "aur", "aur.archlinux.org", {
		path: /^\/packages\/(?<name>[^/]+)/,
		examples: ["https://aur.archlinux.org/packages/yay"],
	}),
	shape("package", "pub", "pub.dev", {
		path: /^\/packages\/(?<name>[^/]+)/,
		examples: ["https://pub.dev/packages/http"],
	}),
	shape("package", "packagist", "packagist.org", {
		path: /^\/packages\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://packagist.org/packages/laravel/framework"],
	}),
	shape("package", "hex", "hex.pm", {
		path: /^\/packages\/(?<name>[^/]+)/,
		examples: ["https://hex.pm/packages/phoenix"],
	}),
	shape("package", "jsr", "jsr.io", {
		path: /^\/(?<name>@[^/]+\/[^/]+)/,
		examples: ["https://jsr.io/@std/path"],
	}),
	// The package pages of the other language ecosystems.
	shape("package", "hackage", "hackage.haskell.org", {
		path: /^\/package\/(?<name>[^/]+)/,
		examples: ["https://hackage.haskell.org/package/aeson-2.2.0.0"],
	}),
	shape("package", "clojars", "clojars.org", {
		path: /^\/(?!(?:search|login|projects|groups|users|dashboard|verify|password|register)(?:\/|$))(?:(?<namespace>[^/]+)\/)?(?<name>[^/]+)/,
		examples: [
			"https://clojars.org/ring",
			"https://clojars.org/org.clojure/core.async",
		],
	}),
	shape("package", "juliahub", "juliahub.com", {
		path: /^\/ui\/Packages\/(?:General\/)?(?<name>[^/]+)/,
		examples: ["https://juliahub.com/ui/Packages/General/Plots"],
	}),
	shape("package", "cran", "cran.r-project.org", {
		path: /^\/(?:web\/packages\/|package=)(?<name>[^/]+)/,
		examples: [
			"https://cran.r-project.org/web/packages/ggplot2/index.html",
			"https://cran.r-project.org/package=ggplot2",
		],
	}),
	shape("package", "metacpan", "metacpan.org", {
		path: /^\/(?:pod|dist|release)\/(?<name>[^/]+)/,
		examples: ["https://metacpan.org/pod/Mojolicious"],
	}),
	shape("package", "luarocks", "luarocks.org", {
		path: /^\/modules\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://luarocks.org/modules/luarocks/busted"],
	}),
	shape("package", "ocaml", "ocaml.org", {
		path: /^\/p\/(?<name>[^/]+)/,
		examples: ["https://ocaml.org/p/lwt/latest"],
	}),
	shape("package", "swift-package-index", "swiftpackageindex.com", {
		path: /^\/(?!(?:packages|search|docs|blog|try-in-a-playground|add-a-package|supporters|privacy|faq)(?:\/|$))(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://swiftpackageindex.com/vapor/vapor"],
	}),
	shape("package", "cocoapods", "cocoapods.org", {
		path: /^\/pods\/(?<name>[^/]+)/,
		examples: ["https://cocoapods.org/pods/Alamofire"],
	}),
	shape("package", "elm", "package.elm-lang.org", {
		path: /^\/packages\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://package.elm-lang.org/packages/elm/core/latest/"],
	}),
	shape("package", "nimble", "nimble.directory", {
		path: /^\/pkg\/(?<name>[^/]+)/,
		examples: ["https://nimble.directory/pkg/jester"],
	}),
	shape("package", "conda", "anaconda.org", {
		path: /^\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://anaconda.org/conda-forge/numpy"],
	}),
	// An Arduino library is published to the Library Manager, whose pages live on the docs site
	// (the older address redirects there) and, for PlatformIO, to its registry.
	shape("package", "arduino-libraries", "docs.arduino.cc", {
		path: /^\/libraries\/(?<name>[^/]+)/,
		examples: ["https://docs.arduino.cc/libraries/arduinojson/"],
	}),
	shape("package", "arduino-libraries", "arduino.cc", {
		path: /^\/reference\/en\/libraries\/(?<name>[^/]+)/,
		examples: ["https://www.arduino.cc/reference/en/libraries/arduinojson/"],
	}),
	shape("package", "platformio", "registry.platformio.org", {
		path: /^\/libraries\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: [
			"https://registry.platformio.org/libraries/bblanchon/ArduinoJson",
		],
	}),
];

const containerImages: LinkShape[] = [
	shape("store", "docker-hub", "hub.docker.com", {
		origin: "guidelines",
		path: /^\/r\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: [
			"https://hub.docker.com/r/someone/thing",
			"https://hub.docker.com/r/someone/thing/tags",
		],
	}),
	shape("store", "docker-hub", "hub.docker.com", {
		origin: "guidelines",
		path: /^\/_\/(?<name>[^/]+)/,
		fixed: { namespace: "library" },
		examples: ["https://hub.docker.com/_/nginx"],
	}),
	shape("store", "docker-hub", "hub.docker.com", {
		origin: "guidelines",
		path: /^\/repository\/docker\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: [
			"https://hub.docker.com/repository/docker/someone/thing/general",
		],
	}),
	shape("store", "ghcr", "ghcr.io", {
		origin: "guidelines",
		path: /^\/(?<namespace>[^/]+)\/(?<name>[^/:@]+)/,
		examples: [
			"https://ghcr.io/someone/thing",
			"https://ghcr.io/someone/thing:latest",
		],
	}),
	shape("store", "ghcr", "github.com", {
		origin: "guidelines",
		path: /^\/(?<namespace>[^/]+)\/(?<repo>[^/]+)\/pkgs\/container\/(?<name>[^/]+)/,
		examples: ["https://github.com/someone/repo/pkgs/container/thing"],
	}),
	shape("store", "ghcr", "github.com", {
		origin: "guidelines",
		path: /^\/(?:users|orgs)\/(?<namespace>[^/]+)\/packages\/container\/package\/(?<name>[^/]+)/,
		examples: [
			"https://github.com/users/someone/packages/container/package/thing",
		],
	}),
	shape("store", "quay", "quay.io", {
		origin: "guidelines",
		path: /^\/repository\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://quay.io/repository/someone/thing"],
	}),
	shape("store", "quay", "quay.io", {
		origin: "guidelines",
		path: /^\/(?!repository\/)(?<namespace>[^/]+)\/(?<name>[^/:@]+)/,
		examples: ["https://quay.io/someone/thing"],
	}),
	shape("store", "gcr", ["gcr.io", "*.gcr.io"], {
		origin: "guidelines",
		path: /^\/(?<namespace>[^/]+)\/(?<name>[^/:@]+)/,
		examples: [
			"https://gcr.io/someproject/thing",
			"https://eu.gcr.io/someproject/thing",
		],
	}),
	shape("store", "ecr-public", ["public.ecr.aws", "gallery.ecr.aws"], {
		origin: "guidelines",
		path: /^\/(?:repository\/)?(?<namespace>[^/]+)\/(?<name>[^/:@]+)/,
		examples: [
			"https://public.ecr.aws/someone/thing",
			"https://gallery.ecr.aws/someone/thing",
		],
	}),
];

const extensionStores: LinkShape[] = [
	shape("store", "chrome-web-store", "chromewebstore.google.com", {
		origin: "guidelines",
		path: /^\/detail\/(?:(?<slug>[^/]+)\/)?(?<extensionId>[^/]+)/,
		examples: [
			"https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh",
			"https://chromewebstore.google.com/detail/ddkjiahejlhfcafbddmgiahcphecmpfh",
		],
	}),
	shape("store", "chrome-web-store", "chrome.google.com", {
		origin: "guidelines",
		path: /^\/webstore\/detail\/(?:(?<slug>[^/]+)\/)?(?<extensionId>[^/]+)/,
		examples: [
			"https://chrome.google.com/webstore/detail/google-translate/aapbdbdomjkkjkaonfhkkikfgjllcleb",
		],
	}),
	shape("store", "firefox-addons", "addons.mozilla.org", {
		origin: "guidelines",
		path: /^\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?(?:firefox|android)\/addon\/(?<slug>[^/]+)/,
		examples: [
			"https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/",
			"https://addons.mozilla.org/firefox/addon/ublock-origin",
			"https://addons.mozilla.org/en-US/android/addon/ublock-origin/",
		],
	}),
	shape("store", "edge-addons", "microsoftedge.microsoft.com", {
		path: /^\/addons\/detail\/(?:(?<slug>[^/]+)\/)?(?<extensionId>[^/]+)/,
		examples: [
			"https://microsoftedge.microsoft.com/addons/detail/ublock-origin/odfafepnkmbhccpbejgmiehpchacaeak",
		],
	}),
];

const appStores: LinkShape[] = [
	shape("store", "play-store", "play.google.com", {
		origin: "guidelines",
		path: /^\/store\/apps\/details\/?$/,
		query: { id: "packageId" },
		requireQuery: ["id"],
		examples: [
			"https://play.google.com/store/apps/details?id=com.example.app&hl=en",
		],
	}),
	shape("test-release", "play-testing", "play.google.com", {
		origin: "guidelines",
		path: /^\/apps\/testing\/(?<packageId>[^/]+)/,
		examples: ["https://play.google.com/apps/testing/com.example.app"],
	}),
	shape("store", "app-store", ["apps.apple.com", "itunes.apple.com"], {
		origin: "guidelines",
		path: /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id(?<appId>\d+)(?:\/|$)/,
		examples: [
			"https://apps.apple.com/us/app/some-app/id1234567890",
			"https://apps.apple.com/app/id1234567890",
			"https://apps.apple.com/us/app/idiot-game/id1234567890?mt=8",
			"https://itunes.apple.com/us/app/some-app/id1234567890",
		],
	}),
	shape("test-release", "testflight", "testflight.apple.com", {
		origin: "guidelines",
		path: /^\/join\/(?<code>[^/]+)/,
		examples: ["https://testflight.apple.com/join/AbCd1234"],
	}),
	shape("store", "microsoft-store", "apps.microsoft.com", {
		path: /^\/(?:store\/)?detail\/(?:[^/]+\/)?(?<appId>[^/?]+)/,
		examples: [
			"https://apps.microsoft.com/detail/9nblggh4nns1",
			"https://apps.microsoft.com/store/detail/some-app/9NBLGGH4NNS1",
		],
	}),
	shape("store", "microsoft-store", "microsoft.com", {
		path: /^\/(?:[a-z]{2}-[a-z]{2}\/)?(?:store\/apps|p)\/(?:[^/]+\/)?(?<appId>[^/?]+)/,
		examples: [
			"https://www.microsoft.com/store/apps/9NBLGGH4NNS1",
			"https://www.microsoft.com/en-us/p/some-app/9nblggh4nns1",
		],
	}),
	shape("store", "flathub", "flathub.org", {
		path: /^\/(?:[a-z]{2}\/)?apps\/(?<appId>[^/]+)/,
		examples: [
			"https://flathub.org/apps/org.gimp.GIMP",
			"https://flathub.org/en/apps/org.gimp.GIMP",
		],
	}),
	shape("store", "snap", "snapcraft.io", {
		path: /^\/(?!(?:store|docs|blog|about|contact|iot|core|build|login|snaps|search|accounts)(?:\/|$))(?<name>[^/]+)\/?$/,
		examples: ["https://snapcraft.io/spotify"],
	}),
	shape("store", "apt", ["packages.debian.org", "packages.ubuntu.com"], {
		path: /^\/(?:[^/]+\/)*(?<name>[^/]+)\/?$/,
		examples: [
			"https://packages.debian.org/bookworm/curl",
			"https://packages.ubuntu.com/jammy/curl",
		],
	}),
	shape("store", "homebrew-cask", "formulae.brew.sh", {
		path: /^\/cask\/(?<name>[^/]+)/,
		examples: ["https://formulae.brew.sh/cask/firefox"],
	}),
	shape("store", "roblox", "roblox.com", {
		origin: "guidelines",
		path: /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?games\/(?<placeId>\d+)/,
		examples: [
			"https://www.roblox.com/games/1818/Classic-Crossroads",
			"https://www.roblox.com/en/games/1818",
		],
	}),
];

const modHosts: LinkShape[] = [
	shape("store", "modrinth", "modrinth.com", {
		origin: "guidelines",
		path: /^\/(?<projectType>mod|plugin|datapack|shader|resourcepack|modpack|project)\/(?<slug>[^/]+)/,
		examples: [
			"https://modrinth.com/mod/sodium",
			"https://modrinth.com/plugin/luckperms",
			"https://modrinth.com/project/AANobbMI",
		],
	}),
	shape("store", "curseforge", ["curseforge.com", "legacy.curseforge.com"], {
		origin: "guidelines",
		path: /^\/(?!(?:members|account|search|projects)\/)(?<game>[^/]+)\/(?<category>[^/]+)\/(?<slug>[^/]+)/,
		examples: [
			"https://www.curseforge.com/minecraft/mc-mods/jei",
			"https://legacy.curseforge.com/minecraft/modpacks/rlcraft",
		],
	}),
	shape("store", "curseforge", "curseforge.com", {
		origin: "guidelines",
		path: /^\/projects\/(?<slug>\d+)/,
		examples: ["https://www.curseforge.com/projects/238222"],
	}),
	shape("store", "steam-workshop", "steamcommunity.com", {
		origin: "guidelines",
		path: /^\/(?:sharedfiles|workshop)\/filedetails\/?$/,
		query: { id: "workshopId" },
		requireQuery: ["id"],
		examples: [
			"https://steamcommunity.com/sharedfiles/filedetails/?id=123456789",
			"https://steamcommunity.com/workshop/filedetails/?id=123456789",
		],
	}),
	shape("store", "vscode-marketplace", "marketplace.visualstudio.com", {
		origin: "guidelines",
		path: /^\/items\/?$/,
		query: { itemName: "item" },
		requireQuery: ["itemName"],
		examples: [
			"https://marketplace.visualstudio.com/items?itemName=ms-python.python",
		],
	}),
	shape("store", "open-vsx", "open-vsx.org", {
		origin: "guidelines",
		path: /^\/extension\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://open-vsx.org/extension/redhat/java"],
	}),
	shape("store", "hangar", "hangar.papermc.io", {
		origin: "guidelines",
		path: /^\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://hangar.papermc.io/someone/thing"],
	}),
	shape("store", "thunderstore", "thunderstore.io", {
		origin: "guidelines",
		path: /^\/c\/(?<game>[^/]+)\/p\/(?<namespace>[^/]+)\/(?<name>[^/]+)/,
		examples: ["https://thunderstore.io/c/valheim/p/someone/thing/"],
	}),
	shape("store", "spigot", "spigotmc.org", {
		path: /^\/resources\/(?<slug>[^/]+)/,
		examples: ["https://www.spigotmc.org/resources/essentialsx.9089/"],
	}),
	shape("store", "bukkit", "dev.bukkit.org", {
		path: /^\/projects\/(?<slug>[^/]+)/,
		examples: ["https://dev.bukkit.org/projects/worldedit"],
	}),
	shape("store", "nexusmods", "nexusmods.com", {
		path: /^\/(?<game>[^/]+)\/mods\/(?<slug>\d+)/,
		examples: ["https://www.nexusmods.com/skyrimspecialedition/mods/266"],
	}),
	shape("store", "jetbrains-marketplace", "plugins.jetbrains.com", {
		path: /^\/plugin\/(?<slug>[^/]+)/,
		examples: ["https://plugins.jetbrains.com/plugin/6610-php"],
	}),
];

const invites: LinkShape[] = [
	shape("invite", "discord-install", ["discord.com", "discordapp.com"], {
		origin: "guidelines",
		path: /^\/(?:api\/(?:v\d+\/)?)?oauth2\/authorize\/?$/,
		query: {
			client_id: "clientId",
			scope: "scope",
			permissions: "permissions",
		},
		examples: [
			"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot%20applications.commands&permissions=8",
			"https://discord.com/api/oauth2/authorize?client_id=123456789012345678&scope=bot",
			"https://discordapp.com/oauth2/authorize?client_id=123456789012345678",
		],
	}),
	shape("invite", "discord-server-invite", "discord.gg", {
		origin: "guidelines",
		// `discord.gg/invite/<code>` redirects to the same page as `discord.gg/<code>` (observed 2026-12-13).
		path: /^\/(?:invite\/)?(?<inviteCode>[^/]+)/,
		examples: ["https://discord.gg/AbCdEf", "https://discord.gg/invite/AbCdEf"],
	}),
	shape("invite", "discord-server-invite", ["discord.com", "discordapp.com"], {
		origin: "guidelines",
		path: /^\/invite\/(?<inviteCode>[^/]+)/,
		examples: ["https://discord.com/invite/AbCdEf"],
	}),
	shape("store", "discord-app-directory", "discord.com", {
		path: /^\/application-directory\/(?<appId>\d+)/,
		examples: ["https://discord.com/application-directory/123456789012345678"],
	}),
	shape("invite", "slack-install", "slack.com", {
		origin: "guidelines",
		path: /^\/oauth(?:\/v2)?\/authorize\/?$/,
		query: { client_id: "clientId", scope: "scope", user_scope: "userScope" },
		examples: [
			"https://slack.com/oauth/v2/authorize?client_id=123.456&scope=chat:write,commands",
		],
	}),
	shape("invite", "slack-join", "join.slack.com", {
		origin: "guidelines",
		path: /^\/t\/(?<name>[^/]+)\/shared_invite\/(?<inviteCode>[^/]+)/,
		examples: ["https://join.slack.com/t/someteam/shared_invite/zt-abc-def"],
	}),
	shape("invite", "slack-channel", "*.slack.com", {
		origin: "guidelines",
		path: /^\/archives\/(?<code>[^/]+)/,
		subdomainId: "name",
		examples: ["https://someteam.slack.com/archives/C0123456789"],
	}),
	// The link Slack's own app shows for a channel: the team id (T...) and the channel id (C...).
	shape("invite", "slack-channel", "app.slack.com", {
		origin: "shipshape",
		path: /^\/client\/(?<name>T[A-Z0-9]+)\/(?<code>[A-Z0-9]+)/,
		examples: ["https://app.slack.com/client/T0123456789/C0123456789"],
	}),
	shape("store", "slack-app-directory", "slack.com", {
		path: /^\/apps\/(?<appId>[A-Za-z0-9]+)/,
		examples: ["https://slack.com/apps/A0F7XDUAZ-giphy"],
	}),
];

const videos: LinkShape[] = [
	shape("video", "youtube", ["youtube.com", "*.youtube.com"], {
		origin: "guidelines",
		path: /^\/watch\/?$/,
		query: { v: "videoId" },
		requireQuery: ["v"],
		examples: [
			"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
			"https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
		],
	}),
	shape(
		"video",
		"youtube",
		["youtube.com", "*.youtube.com", "youtube-nocookie.com"],
		{
			origin: "guidelines",
			path: /^\/(?:shorts|embed|live|v)\/(?<videoId>[^/?]+)/,
			examples: [
				"https://www.youtube.com/shorts/abcdefghijk",
				"https://www.youtube.com/embed/dQw4w9WgXcQ",
				"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
			],
		},
	),
	shape("video", "youtube", "youtu.be", {
		origin: "guidelines",
		path: /^\/(?<videoId>[^/?]+)/,
		examples: [
			"https://youtu.be/dQw4w9WgXcQ",
			"https://youtu.be/dQw4w9WgXcQ?t=5",
		],
	}),
	shape("video", "vimeo", "vimeo.com", {
		origin: "guidelines",
		path: /^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|album\/\d+\/video\/)?(?<videoId>\d+)(?:\/|$)/,
		examples: [
			"https://vimeo.com/76979871",
			"https://vimeo.com/76979871/abcdef1234",
			"https://vimeo.com/channels/staffpicks/76979871",
		],
	}),
	shape("video", "vimeo", "player.vimeo.com", {
		origin: "guidelines",
		path: /^\/video\/(?<videoId>\d+)/,
		examples: ["https://player.vimeo.com/video/76979871"],
	}),
	shape("video", "loom", "loom.com", {
		path: /^\/(?:share|embed)\/(?<videoId>[^/?]+)/,
		examples: ["https://www.loom.com/share/0123456789abcdef0123456789abcdef"],
	}),
	shape("video", "streamable", "streamable.com", {
		path: /^\/(?:e\/)?(?<videoId>[a-z0-9]+)\/?$/,
		examples: [
			"https://streamable.com/abc123",
			"https://streamable.com/e/abc123",
		],
	}),
	shape("video", "github-attachment", "github.com", {
		origin: "guidelines",
		path: /^\/user-attachments\/(?:assets|files)\/(?<videoId>[^/]+)/,
		examples: [
			"https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc",
		],
	}),
	// The rest of a video site (a channel, a playlist, a profile) is not a video, so it is not a way
	// to try a project either.
	shape(
		"unknown",
		"youtube",
		["youtube.com", "*.youtube.com", "youtu.be", "youtube-nocookie.com"],
		{
			origin: "guidelines",
			examples: [
				"https://www.youtube.com/@someone",
				"https://www.youtube.com/playlist?list=PL123",
			],
		},
	),
	shape("unknown", "vimeo", ["vimeo.com", "*.vimeo.com"], {
		origin: "guidelines",
		examples: [
			"https://vimeo.com/someone",
			"https://vimeo.com/channels/staffpicks",
		],
	}),
	shape("unknown", "loom", ["loom.com", "*.loom.com"], {
		examples: ["https://www.loom.com/looms/videos"],
	}),
	shape("unknown", "streamable", "streamable.com", {
		examples: ["https://streamable.com/settings/profile"],
	}),
];

const otherShapes: LinkShape[] = [
	shape("hosted", "github-pages", "*.github.io", {
		origin: "guidelines",
		path: /^\/(?<repo>[^/]+)?/,
		subdomainId: "owner",
		examples: [
			"https://someone.github.io/thing/",
			"https://someone.github.io/",
		],
	}),
	shape("hosted", "itch", "*.itch.io", {
		origin: "guidelines",
		path: /^\/(?<game>[^/]+)?/,
		subdomainId: "creator",
		examples: ["https://someone.itch.io/thing", "https://someone.itch.io/"],
	}),
	shape("hosted", "figma-prototype", "figma.com", {
		path: /^\/(?:proto|board)\/(?<slug>[^/]+)/,
		examples: ["https://www.figma.com/proto/AbCdEf/Some-App"],
	}),
	// A release page of GitLab and of Codeberg, the three ways each shows one: the list, the latest
	// and a tag (Codeberg also links a file of a release). The specific shapes come before the list.
	shape("release", "gitlab-latest-release", "gitlab.com", {
		path: /^\/(?<owner>.+?)\/(?<repo>[^/]+)\/-\/releases\/permalink\/latest(?:\/|$)/,
		examples: ["https://gitlab.com/group/project/-/releases/permalink/latest"],
	}),
	shape("release", "gitlab-release-tag", "gitlab.com", {
		path: /^\/(?<owner>.+?)\/(?<repo>[^/]+)\/-\/releases\/(?<tag>[^/]+)/,
		examples: [
			"https://gitlab.com/group/project/-/releases/v1.0",
			"https://gitlab.com/group/sub/project/-/releases/v1.0",
		],
	}),
	shape("release", "gitlab-releases", "gitlab.com", {
		path: /^\/(?<owner>.+?)\/(?<repo>[^/]+)\/-\/releases(?:\/|$)/,
		examples: [
			"https://gitlab.com/group/project/-/releases",
			"https://gitlab.com/group/sub/project/-/releases/",
		],
	}),
	shape("release", "codeberg-release-asset", "codeberg.org", {
		path: /^\/(?<owner>[^/]+)\/(?<repo>[^/]+)\/releases\/download\/(?<tag>[^/]+)\/(?<file>[^/]+)$/,
		examples: [
			"https://codeberg.org/someone/thing/releases/download/v1.0/thing.zip",
		],
	}),
	shape("release", "codeberg-release-tag", "codeberg.org", {
		path: /^\/(?<owner>[^/]+)\/(?<repo>[^/]+)\/releases\/tag\/(?<tag>[^/]+)/,
		examples: ["https://codeberg.org/someone/thing/releases/tag/v1.0"],
	}),
	shape("release", "codeberg-latest-release", "codeberg.org", {
		path: /^\/(?<owner>[^/]+)\/(?<repo>[^/]+)\/releases\/latest(?:\/|$)/,
		examples: ["https://codeberg.org/someone/thing/releases/latest"],
	}),
	shape("release", "codeberg-releases", "codeberg.org", {
		path: /^\/(?<owner>[^/]+)\/(?<repo>[^/]+)\/releases(?:\/|$)/,
		examples: [
			"https://codeberg.org/someone/thing/releases",
			"https://codeberg.org/someone/thing/releases/",
		],
	}),
];

/** Every shape, in the order they are tried. */
export const linkShapes: readonly LinkShape[] = [
	...packages,
	...containerImages,
	...extensionStores,
	...appStores,
	...modHosts,
	...invites,
	...videos,
	...otherShapes,
];
