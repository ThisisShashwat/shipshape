/**
 * How a Home Assistant add-on shows (Home Assistant's developer documentation, "Create and share a
 * repository", read 2026-12-13). Home Assistant calls them apps now and the files keep their names.
 */

/** A repository of add-ons has a `repository.yaml` (or `.yml`, `.json`) at its root: without it Home Assistant does not load the repository. */
export const addOnRepositoryFile = /^repository\.(ya?ml|json)$/;

/**
 * The files of one add-on, side by side in its folder (the folder is the repository's top when the
 * repository holds that one add-on and has no `repository.yaml`): `config.yaml` (or `.yml`, `.json`),
 * a `Dockerfile`, and one of its documentation, its AppArmor profile or its build file. File names,
 * in lower case. Of 832 saved repositories, 43 of the 47 add-ons with a `config.yaml` beside a
 * `Dockerfile` have a third one of them in that folder, and none of the 782 others does (two bots
 * have a `config.yaml` beside a `Dockerfile` and nothing more).
 */
export const addOnFolderFiles: readonly RegExp[] = [
	/^config\.(ya?ml|json)$/,
	/^dockerfile$/,
	/^(docs\.md|apparmor\.txt|build\.(ya?ml|json))$/,
];

/**
 * Repository topics of add-ons. `home-assistant-app` is left out on purpose: it is as often a
 * phone app for Home Assistant as an add-on (checked on the topic's repositories, 2026-12-13).
 */
export const addOnTopics: readonly string[] = [
	"home-assistant-addon",
	"home-assistant-addons",
	"homeassistant-addon",
	"hassio-addon",
	"hassio-addons",
];

/**
 * How a README says where an add-on is installed: Home Assistant's "add-on store", or the path
 * "Settings > Add-ons" (or "Apps", what Home Assistant calls them now). Of 49 saved add-on READMEs,
 * 40 say one of them. A bare "app store" is left out: it is as often Apple's.
 */
export const addOnStoreWords =
	/\badd-?ons?[\s-]+store\b|\bsettings\s*(?:→|->|>|&gt;)\s*(?:add-?ons|apps)\b/i;

/**
 * A heading that is about adding the repository to Home Assistant ("Add the repository", "Adding
 * this repository"), which no set-up word names. It starts with the verb: a README's title ("Social
 * Home add-on repository") also names the repository and is no instruction.
 */
export const addRepositoryHeading =
	/^[^\p{L}]*(?:add|adding|install|installing|use|using)\s.*\brepositor(?:y|ies)\b/iu;

/**
 * The link of the one-click install the documentation tells an add-on's README to carry: it opens
 * the dialog that adds the repository, with its address filled in.
 */
export const addOnInstallLink =
	/^https?:\/\/my\.home-assistant\.io\/redirect\/supervisor_add_addon_repository\b/i;

/**
 * How a repository for HACS (the Home Assistant Community Store: custom integrations, dashboard
 * cards, themes) shows. HACS's documentation (hacs.xyz/docs/publish/start and
 * hacs.xyz/docs/publish/integration, read 2026-12-16) says a repository needs a `hacs.json` "in the
 * root of your repository" and that an integration's files are in `custom_components/<name>/`,
 * which holds a `manifest.json`. Paths are compared in lower case.
 */
export const hacsFile = /^hacs\.json$/;
export const integrationManifest = /^custom_components\/[^/]+\/manifest\.json$/;

/**
 * The link of the one-click install HACS's documentation recommends a README to carry (it is made
 * at my.home-assistant.io/create-link/?redirect=hacs_repository): it opens the community store in
 * the reader's Home Assistant with the repository filled in. Home Assistant 2026.11 built HACS in as
 * the Marketplace (Settings > Marketplace, "Add from link"); both `hacs_repository` and
 * `marketplace_repository` answered "open a repository in the Marketplace" on 2026-12-16, and the
 * READMEs of recent repositories carry either.
 */
export const hacsInstallLink =
	/^https?:\/\/my\.home-assistant\.io\/redirect\/(?:hacs|marketplace)_repository\b/i;

/**
 * The heading of the section that says how an integration or a card is set up in Home Assistant
 * ("Configuration", "Set up", "Options"). It is switched on by configuring it there and used from
 * its entities or its card, so this section is its usage: there is no command to give. Of 35
 * READMEs of repositories for HACS, 6 of the 12 with no usage section by the usual words had one.
 */
export const configurationHeading =
	/^[^\p{L}]*(?:configuration|configuring|configure|set[ -]?up|options)\b/iu;

/** What a README calls the community store: HACS, or the Marketplace that replaced it in Home Assistant 2026.11. */
export const hacsNames = /\b(?:hacs|marketplace)\b/i;

/**
 * The verb of a sentence that installs through the community store: "Open Settings > Marketplace,
 * search for the card and install it", "HACS > Custom repositories > add this repo > install". Of 71
 * saved READMEs of repositories for HACS, 3 told the install only so, with no list of steps.
 */
export const hacsInstallVerb = /\b(?:install(?:ed)?|download)\b/i;

/**
 * What takes a sentence that names the store and an install verb out of the install: installing the
 * store itself ("Install HACS first", "make sure HACS is installed"), or any negation, which says
 * the project is not there ("not yet in the Marketplace, install it by hand").
 */
export const hacsInstallExclusions: readonly RegExp[] = [
	/\binstall(?:ed|ing)?\s+(?:the\s+)?(?:hacs|marketplace)\b/i,
	/\b(?:hacs|marketplace)\b.{0,25}\binstalled\b/i,
	/\b(?:not|no|never|without|cannot)\b|n['’]t\b/i,
];
