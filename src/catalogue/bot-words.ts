/**
 * What an invite link for a bot has to hold. The numbers and scope names are from Discord's and
 * Slack's documentation of their install links (the guidelines ask for "the proper scopes").
 */
export const discordInvite = {
	/** A Discord id (a snowflake) is a whole number of this many digits. */
	clientIdDigits: { min: 17, max: 20 },
	/** A scope that makes the link add a bot, or its slash commands, to a server. */
	botScopes: ["bot", "applications.commands"],
} as const;

/** Heading words of a README section that explains hosting the bot oneself (matched as whole words). */
export const selfHostHeadingWords: readonly string[] = [
	"self host",
	"self hosted",
	"self hosting",
	"selfhost",
	"selfhosting",
	"host it yourself",
	"hosting",
	"deploy",
	"deployment",
	"run your own",
];

/** Files whose name says they set the project up or start it: one script instead of many manual steps. */
export const setupScriptPattern =
	/(^|\/)(install|setup|bootstrap|deploy|start|run)\.(sh|ps1|bat|cmd|py)$/i;
