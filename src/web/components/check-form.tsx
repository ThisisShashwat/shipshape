import { projectTypeTitles } from "../../catalogue/type-titles.ts";
import { type ProjectType, projectTypes } from "../../model/project-type.ts";
import type { CheckForm } from "../check-run.ts";

type Props = {
	form: CheckForm;
	running: boolean;
	/** The Code URL was left empty when the person asked for a check. */
	missingCodeUrl: boolean;
	onChange: (change: Partial<CheckForm>) => void;
	onSubmit: () => void;
};

/** The four things a submission has, and the project type, which the person may set when the guess is wrong. */
export function CheckFormView({
	form,
	running,
	missingCodeUrl,
	onChange,
	onSubmit,
}: Props) {
	return (
		<form
			aria-label="Check a project"
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			<label>
				Code URL
				<input
					type="text"
					inputMode="url"
					autoComplete="off"
					spellcheck={false}
					id="code-url"
					placeholder="https://github.com/you/your-project"
					value={form.codeUrl}
					aria-invalid={missingCodeUrl}
					aria-describedby={missingCodeUrl ? "code-url-problem" : undefined}
					onInput={(event) => onChange({ codeUrl: event.currentTarget.value })}
				/>
			</label>
			{missingCodeUrl ? (
				<p id="code-url-problem" role="alert" class="problem">
					Enter the Code URL, the link to your repository on GitHub.
				</p>
			) : null}
			<label>
				Playable URL
				<input
					type="text"
					inputMode="url"
					autoComplete="off"
					spellcheck={false}
					placeholder="https://you.github.io/your-project/"
					value={form.playableUrl}
					onInput={(event) =>
						onChange({ playableUrl: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				Screenshot URL
				<input
					type="text"
					inputMode="url"
					autoComplete="off"
					spellcheck={false}
					placeholder="https://… a link to the image"
					value={form.screenshotUrl}
					onInput={(event) =>
						onChange({ screenshotUrl: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				Description
				<textarea
					rows={3}
					value={form.description}
					onInput={(event) =>
						onChange({ description: event.currentTarget.value })
					}
				/>
			</label>
			<label>
				Project type
				<select
					value={form.type}
					onChange={(event) =>
						onChange({ type: event.currentTarget.value as ProjectType | "" })
					}
				>
					<option value="">Work it out from the project</option>
					{projectTypes.map((type) => (
						<option key={type} value={type}>
							{projectTypeTitles[type]}
						</option>
					))}
				</select>
			</label>
			<button type="submit" disabled={running}>
				{running ? "Checking…" : "Check"}
			</button>
		</form>
	);
}
