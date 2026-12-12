import { signal } from "@preact/signals";
import type { Persistence, Saved, Theme } from "./storage.ts";

/**
 * The settings: the theme, and the GitHub token with the choice to remember it on this device. The
 * token lives in memory; it is written to storage only while "remember" is on.
 */
export function createSettings(
	persistence: Persistence,
	saved: Pick<Saved, "theme" | "rememberToken" | "token">,
) {
	const theme = signal<Theme>(saved.theme);
	const token = signal(saved.token);
	const rememberToken = signal(saved.rememberToken);

	const saveToken = () =>
		persistence.update({
			rememberToken: rememberToken.value,
			token: token.value,
		});

	return {
		theme,
		token,
		rememberToken,
		setTheme(next: Theme) {
			theme.value = next;
			persistence.update({ theme: next });
		},
		/** A token pasted with spaces or a line break around it is still the token. */
		setToken(next: string) {
			token.value = next.trim();
			saveToken();
		},
		setRemember(on: boolean) {
			rememberToken.value = on;
			saveToken();
		},
		/** Drop the token from memory and from storage, and stop remembering. */
		forgetToken() {
			token.value = "";
			rememberToken.value = false;
			saveToken();
		},
		/** Back to the defaults, for "clear everything". */
		reset() {
			theme.value = "system";
			token.value = "";
			rememberToken.value = false;
		},
	};
}

export type Settings = ReturnType<typeof createSettings>;

/** Show the theme: `data-theme` on the page picks light or dark, and none follows the system. */
export function applyTheme(theme: Theme, root: HTMLElement): void {
	if (theme === "system") delete root.dataset.theme;
	else root.dataset.theme = theme;
}
