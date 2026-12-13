import { type CodeProvider, readableProviders } from "../model/code-url.ts";

/** How a person knows each code host. */
export const providerName: Record<CodeProvider, string> = {
	github: "GitHub",
	gitlab: "GitLab",
	bitbucket: "Bitbucket",
	codeberg: "Codeberg",
	sourcehut: "SourceHut",
	other: "an unknown host",
};

/** The hosts that are read, as a phrase: `GitHub and GitLab`. */
export const readableNames = (() => {
	const names = readableProviders.map((provider) => providerName[provider]);
	return names.length < 2
		? (names[0] ?? "")
		: `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
})();

/** Whether the host's API names a repository's license (GitHub, GitLab); on the others a license is found only as a file. */
export const namesLicense: Record<CodeProvider, boolean> = {
	github: true,
	gitlab: true,
	bitbucket: false,
	codeberg: false,
	sourcehut: false,
	other: false,
};
