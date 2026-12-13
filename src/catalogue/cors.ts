/**
 * What a page on the web app's own origin may read of other sites, as measured in a real Chromium
 * by `scripts/probe-cors.ts` (run by hand, never part of the test suite). Each entry is one kind of
 * address and what a `fetch` with `mode: "cors"` got: an answer the page could read (a site that
 * sends `Access-Control-Allow-Origin`), or a failed request (it does not). A site can change this
 * at any time, so every entry carries the day it was observed, and the architecture document's
 * table says the same in prose.
 */
export type CorsObservation = {
	/** What a person calls it. */
	service: string;
	/** A host, or `*.example.com` for every subdomain of it. */
	host: string;
	/** The address that was asked, with `<name>` where a name goes. */
	address: string;
	/** The page could read the answer. */
	readable: boolean;
	/** The day it was observed, `YYYY-MM-DD`. */
	observed: string;
	/** What the browser saw, and what it means for a check. */
	note: string;
};

const observed = "2026-12-13";

export const corsObservations: readonly CorsObservation[] = [
	{
		service: "GitHub API",
		host: "api.github.com",
		address: "https://api.github.com/repos/<owner>/<repo>",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "GitHub raw files",
		host: "raw.githubusercontent.com",
		address: "https://raw.githubusercontent.com/<owner>/<repo>/<branch>/<path>",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "itch.io game data",
		host: "*.itch.io",
		address: "https://<creator>.itch.io/<game>/data.json",
		readable: true,
		observed,
		note: 'The title, price, tags and pictures of a game, and no more: not whether it plays in the browser, not its downloads, not its description. 200 for a game, 404 {"errors":["invalid game"]} for a game that is not there and {"errors":["invalid user"]} for a creator that is not there, each with `Access-Control-Allow-Origin: *`. A 429 has no CORS header, so the browser reports it as a failed request. itch.io limits how fast it is asked, and the limit is not a simple count: one script asking one request at a time drew none in 110 requests (80 for this data, 30 for the page, up to 1.6 a second), but a Queue in the web app, which sends three requests to itch.io for each row (this data once and the game page twice, within about a second, a row every two seconds) lost 9 of 60 reads of this data and had 10 of 60 page requests refused (112 seconds), and each refusal cleared within seconds. With the pace of `pacedHosts` in `src/fetch/browser.ts` (three requests at once, then one a second) the same Queue lost none (178 seconds).',
	},
	{
		service: "itch.io game page",
		host: "*.itch.io",
		address: "https://<creator>.itch.io/<game>",
		readable: false,
		observed,
		note: "200 with no `Access-Control-Allow-Origin` (`net::ERR_FAILED`): the markup that says whether a game has a browser version or downloads cannot be read.",
	},
	{
		service: "itch.io embed widget",
		host: "itch.io",
		address: "https://itch.io/embed/<game id>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin`.",
	},
	{
		service: "itch.io oEmbed address",
		host: "itch.io",
		address: "https://itch.io/oembed?url=<game page>&format=json",
		readable: false,
		observed,
		note: "A plain request is answered 404 as well, so there is no such endpoint to read.",
	},
	{
		service: "itch.io wharf API",
		host: "itch.io",
		address:
			"https://itch.io/api/1/x/wharf/latest?target=<creator>/<game>&channel_name=<channel>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin`, and it lists only what was pushed with the itch.io upload tool, not uploads made on the website.",
	},
	{
		service: "Modrinth API",
		host: "api.modrinth.com",
		address: "https://api.modrinth.com/v2/project/<slug>",
		readable: true,
		observed,
		note: "200, and 404 for a project that is not there, with `Access-Control-Allow-Origin: *`. Modrinth asks for a unique `User-Agent`, which a browser cannot set; it answered a browser's own.",
	},
	{
		service: "Chrome Web Store listing",
		host: "chromewebstore.google.com",
		address: "https://chromewebstore.google.com/detail/<name>/<extension id>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`).",
	},
	{
		service: "Chrome update check",
		host: "clients2.google.com",
		address:
			"https://clients2.google.com/service/update2/crx?response=updatecheck&x=id%3D<extension id>%26uc",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`): the one address that answers for an extension id without a page cannot be read either.",
	},
	{
		service: "Firefox Add-ons API",
		host: "addons.mozilla.org",
		address: "https://addons.mozilla.org/api/v5/addons/addon/<slug>/",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "PyPI JSON API",
		host: "pypi.org",
		address: "https://pypi.org/pypi/<name>/json",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "crates.io API",
		host: "crates.io",
		address: "https://crates.io/api/v1/crates/<name>",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "npm registry",
		host: "registry.npmjs.org",
		address: "https://registry.npmjs.org/<name>/latest",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *`.",
	},
	{
		service: "TestFlight beta page",
		host: "testflight.apple.com",
		address: "https://testflight.apple.com/join/<code>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`), for a beta that is open, for one that takes no new testers and for a code that does not exist (a 404). The command line reads the page.",
	},
	{
		service: "Apple app lookup",
		host: "itunes.apple.com",
		address: "https://itunes.apple.com/lookup?id=<app id>&country=<country>",
		readable: true,
		observed,
		note: "200 with `Access-Control-Allow-Origin: *` and the type `text/javascript` (the body is JSON), for an app the store lists and for an id it does not (`resultCount` 0, still a 200). Apple documents this endpoint; it answers for one store at a time.",
	},
	{
		service: "App Store page",
		host: "apps.apple.com",
		address: "https://apps.apple.com/<country>/app/id<app id>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`).",
	},
	{
		service: "Google Play listing",
		host: "play.google.com",
		address: "https://play.google.com/store/apps/details?id=<package>&hl=en",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`), for a listed app and for a package it does not have (a 404). The page of a listed app is over a megabyte and its title is near the end, so the web app does not ask for it. A Play test link (`/apps/testing/<package>`) sends every request to a sign-in page.",
	},
	{
		service: "Discord invite endpoint",
		host: "discord.com",
		address: "https://discord.com/api/v10/invites/<code>?with_expiration=true",
		readable: true,
		observed,
		note: "200 for a live invite, and 404 with a JSON message (`Unknown Invite`, `Invite is expired`) for one that is gone, each with `Access-Control-Allow-Origin` set to the page's own origin. Discord documents this endpoint.",
	},
	{
		service: "Discord invite page",
		host: "discord.com",
		address: "https://discord.com/invite/<code>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`). The short form `discord.gg/<code>` and a bot's install link (`discord.com/oauth2/authorize?client_id=...`) were measured the same.",
	},
	{
		service: "Steam Workshop item page",
		host: "steamcommunity.com",
		address: "https://steamcommunity.com/sharedfiles/filedetails/?id=<item id>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`). The page is a 200 titled `Steam Workshop::<name>` for an item anyone can see and a 500 titled `Steam Workshop` for an id with no item; Steam answers 429 to a client that asks more than about twenty pages a minute. The published-file API (`ISteamRemoteStorage/GetPublishedFileDetails`) answers a POST with no key but sends no CORS header either, and answers a GET with 405.",
	},
	{
		service: "Roblox game page",
		host: "www.roblox.com",
		address: "https://www.roblox.com/games/<place id>",
		readable: false,
		observed,
		note: 'No `Access-Control-Allow-Origin` (`net::ERR_FAILED`), for a game and for a place Roblox does not have. The page redirects to its name, is titled `<name> | Play on Roblox`, and a missing place ends in `/request-error?code=404`. `apis.roblox.com/universes/v1/places/<id>/universe` answers `{"universeId":null}` for a missing place but was not measured in a browser and is not used.',
	},
	{
		service: "Docker Hub API",
		host: "hub.docker.com",
		address:
			"https://hub.docker.com/v2/namespaces/<namespace>/repositories/<name>",
		readable: false,
		observed,
		note: "No `Access-Control-Allow-Origin` (`net::ERR_FAILED`).",
	},
];
