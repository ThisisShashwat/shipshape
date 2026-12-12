/**
 * How a Home Assistant add-on shows (Home Assistant's developer documentation, "Create and share a
 * repository", read 2026-12-13). Home Assistant calls them apps now and the files keep their names.
 */

/** A repository of add-ons has a `repository.yaml` (or `.yml`, `.json`) at its root: without it Home Assistant does not load the repository. */
export const addOnRepositoryFile = /^repository\.(ya?ml|json)$/;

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
 * The link of the one-click install the documentation tells an add-on's README to carry: it opens
 * the dialog that adds the repository, with its address filled in.
 */
export const addOnInstallLink =
	/^https?:\/\/my\.home-assistant\.io\/redirect\/supervisor_add_addon_repository\b/i;
