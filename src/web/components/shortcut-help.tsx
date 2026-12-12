/** What each shortcut does on the Check page, in the order a person meets them. */
const shortcuts: readonly { keys: readonly string[]; does: string }[] = [
	{
		keys: ["y", "n", "u", "a"],
		does: "Answer the question you are on: yes, no, not sure, does not apply. Then you move to the next question.",
	},
	{ keys: ["j", "k"], does: "Go to the next or the previous result." },
	{
		keys: ["]", "["],
		does: "Jump to the next or the previous question waiting for an answer.",
	},
	{ keys: ["c"], does: "Copy the review comment." },
	{ keys: ["/"], does: "Go to the form." },
	{ keys: ["?"], does: "Show or hide this list." },
];

/** The list of shortcuts. Everything it names also has a button, so the keys are a convenience. */
export function ShortcutHelp({ id }: { id: string }) {
	return (
		<section id={id} class="help" aria-label="Keyboard shortcuts">
			<h3>Keyboard shortcuts</h3>
			<ul>
				{shortcuts.map((shortcut) => (
					<li key={shortcut.keys.join("")}>
						{shortcut.keys.map((key) => (
							<kbd key={key}>{key}</kbd>
						))}{" "}
						{shortcut.does}
					</li>
				))}
			</ul>
			<p class="small">
				Shortcuts do nothing while you type in a field, or with Ctrl, Alt or the
				system key held.
			</p>
		</section>
	);
}
