import { useState } from "preact/hooks";
import { utcTime } from "../../catalogue/why-text.ts";
import type { AppState } from "../app-state.ts";
import { downloadText } from "../share.ts";
import type { Theme } from "../storage.ts";

const themes: readonly { id: Theme; label: string }[] = [
	{ id: "system", label: "Follow my system" },
	{ id: "light", label: "Light" },
	{ id: "dark", label: "Dark" },
];

/** The optional GitHub token, how many GitHub requests are left, the theme, and the data this browser keeps. */
export function SettingsPage({ app }: { app: AppState }) {
	const { settings, check } = app;
	const [message, setMessage] = useState("");
	const [confirmClear, setConfirmClear] = useState(false);
	const state = check.state.value;
	const rateLimit =
		state.status === "done" ? state.report.rateLimit : undefined;
	const token = settings.token.value;
	const remember = settings.rememberToken.value;

	async function importFile(file: File | undefined) {
		if (!file) return;
		const imported = app.importData(await file.text());
		setMessage(
			imported
				? `Imported the answers for ${imported.projects} ${imported.projects === 1 ? "project" : "projects"}.`
				: "That file is not a shipshape export, so nothing was changed.",
		);
	}

	return (
		<div class="settings">
			<h2 id="page-title" tabIndex={-1}>
				Settings
			</h2>

			<section aria-labelledby="token-heading">
				<h3 id="token-heading">GitHub token</h3>
				<p>
					Optional. Without a token GitHub lets this page read 60 things an hour
					from your network, and a check reads 10 to 17 (two more when you give
					the date of an earlier submission): it opens your newest commits a few
					at a time and stops once three of them have changed the project. A
					token with no permissions raises the limit to 5,000 an hour, and then
					a check opens all ten of the newest commits, so the report lists every
					one. The token is sent to api.github.com and to no other site, and it
					is never put in a report, an export or a link.
				</p>
				<label>
					Token
					<input
						type="password"
						autoComplete="off"
						spellcheck={false}
						value={token}
						onInput={(event) => settings.setToken(event.currentTarget.value)}
					/>
				</label>
				<label class="inline">
					<input
						type="checkbox"
						checked={remember}
						onChange={(event) =>
							settings.setRemember(event.currentTarget.checked)
						}
					/>
					Remember it on this device
				</label>
				<p class="small">
					{remember
						? "The token is kept in this browser's storage, where anyone who can use this browser profile can read it."
						: "The token stays in memory and is gone when you reload or close the page."}
				</p>
				<button
					type="button"
					class="plain"
					disabled={token === "" && !remember}
					onClick={() => {
						settings.forgetToken();
						setMessage("The token is forgotten.");
					}}
				>
					Forget the token
				</button>
			</section>

			<section aria-labelledby="limit-heading">
				<h3 id="limit-heading">GitHub requests</h3>
				<p>
					{rateLimit
						? `${rateLimit.remaining} of ${rateLimit.limit} left, resets at ${utcTime(rateLimit.resetAt)}.`
						: "Run a check to see how many are left."}
				</p>
			</section>

			<section>
				<fieldset>
					<legend>Theme</legend>
					{themes.map((theme) => (
						<label class="inline" key={theme.id}>
							<input
								type="radio"
								name="theme"
								value={theme.id}
								checked={settings.theme.value === theme.id}
								onChange={() => settings.setTheme(theme.id)}
							/>
							{theme.label}
						</label>
					))}
				</fieldset>
			</section>

			<section aria-labelledby="data-heading">
				<h3 id="data-heading">What this browser keeps</h3>
				<p>
					Your answers to the questions, the last project you checked and these
					settings, so a reload loses nothing. It stays in this browser: there
					is no server and no account. The export holds the answers and the
					theme, never the token or the project.
				</p>
				<div class="row">
					<button
						type="button"
						onClick={() => {
							downloadText("shipshape-answers.json", app.exportData());
							setMessage(
								"Your answers are downloaded as shipshape-answers.json.",
							);
						}}
					>
						Export answers
					</button>
					<label class="inline">
						Import answers
						<input
							type="file"
							accept="application/json,.json"
							onChange={(event) => {
								void importFile(event.currentTarget.files?.[0]);
								event.currentTarget.value = "";
							}}
						/>
					</label>
				</div>
				{confirmClear ? (
					<p class="row" role="alert">
						This forgets your answers, the saved project and these settings.
						<button
							type="button"
							onClick={() => {
								app.clearEverything();
								setConfirmClear(false);
								setMessage("Everything this browser kept is cleared.");
							}}
						>
							Yes, clear everything
						</button>
						<button
							type="button"
							class="plain"
							onClick={() => setConfirmClear(false)}
						>
							Keep it
						</button>
					</p>
				) : (
					<button
						type="button"
						class="plain"
						onClick={() => setConfirmClear(true)}
					>
						Clear everything
					</button>
				)}
			</section>
			<p role="status" class="notice">
				{message}
			</p>
		</div>
	);
}
