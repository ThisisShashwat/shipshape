import { projectTypeTitles } from "../../catalogue/type-titles.ts";
import type { ProgramPack } from "../../model/program.ts";
import { type ProjectType, projectTypes } from "../../model/project-type.ts";
import type { CheckForm } from "../check-run.ts";
import { ProgramChoice } from "./program-choice.tsx";

type Props = {
	form: CheckForm;
	running: boolean;
	/** The Code URL was left empty when the person asked for a check. */
	missingCodeUrl: boolean;
	/** The programs there are (none until their file has loaded) and the one chosen: the choice sits with the rest of what is asked. */
	programs: readonly ProgramPack[];
	/** The app's clock, for the end dates the choice of program shows. */
	now: () => Date;
	program: string;
	onProgram: (id: string) => void;
	onChange: (change: Partial<CheckForm>) => void;
	onSubmit: () => void;
};

/** The four things a submission has, the project type, which the person may set when the guess is wrong, and the program whose rules are checked too. */
export function CheckFormView({
	form,
	running,
	missingCodeUrl,
	programs,
	now,
	program,
	onProgram,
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
					Enter the Code URL, the link to your repository on GitHub, GitLab or
					Codeberg.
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
			<label>
				Date of the earlier submission (optional)
				<input
					type="date"
					value={form.previousSubmissionDate}
					aria-describedby="earlier-hint"
					onInput={(event) =>
						onChange({ previousSubmissionDate: event.currentTarget.value })
					}
				/>
			</label>
			<p id="earlier-hint" class="small">
				For an update: shows what changed in the repository after that day.
			</p>
			<ProgramChoice
				programs={programs}
				now={now}
				value={program}
				onChange={onProgram}
			/>
			<button type="submit" disabled={running}>
				{running ? "Checking…" : "Check"}
			</button>
		</form>
	);
}
