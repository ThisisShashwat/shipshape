import { programStatusNote } from "../../catalogue/describe.ts";
import type { Answer } from "../../model/outcome.ts";
import type { ProgramReport } from "../../model/report.ts";
import { tally, tallyLine } from "../../report/status-label.ts";
import { applyingResults, isOtherKind } from "../results.ts";
import { ResultRow } from "./result-row.tsx";

type Props = {
	program: ProgramReport;
	/** When the report was made (its `generatedAt`): a program's end date is said against that day. */
	checkedAt: string;
	/** The rule the keyboard is on. */
	cursor?: string | undefined;
	/** Given when the person can answer: a rule that raised a question then shows it. */
	onAnswer?: (ruleId: string, answer: Answer | undefined) => void;
};

/** A program's rules, under its name: where they come from, how they came out, then the results that apply and, apart, the ones written for other kinds of project. */
export function ProgramSection({
	program,
	checkedAt,
	cursor,
	onAnswer,
}: Props) {
	const applying = applyingResults(program);
	const notApplicable = program.results.filter(isOtherKind);
	const note = programStatusNote(program, checkedAt);
	return (
		<section class="group" aria-labelledby="program-title">
			<h3 id="program-title">Rules of {program.name}</h3>
			<p class="small">
				They come from{" "}
				<a href={program.page} target="_blank" rel="noopener noreferrer">
					{program.name}'s page
				</a>
				, read {program.readOn}, and are checked on top of the rules above.{" "}
				{tallyLine(tally(program.results))}.
			</p>
			{note === undefined ? null : <p class="small program-status">{note}</p>}
			<ul class="results">
				{applying.map((result) => (
					<ResultRow
						key={result.ruleId}
						result={result}
						current={cursor === result.ruleId}
						{...(onAnswer
							? { onAnswer: (answer) => onAnswer(result.ruleId, answer) }
							: {})}
					/>
				))}
			</ul>
			{notApplicable.length > 0 ? (
				<details class="not-applicable">
					<summary>
						Rules of {program.name} written for other kinds of project (
						{notApplicable.length})
					</summary>
					<p>{notApplicable.map((result) => result.ruleId).join(", ")}</p>
				</details>
			) : null}
		</section>
	);
}
