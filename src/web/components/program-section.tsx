import type { ProgramReport } from "../../model/report.ts";
import { byAttention, tally, tallyLine } from "../../report/status-label.ts";
import { ResultRow } from "./result-row.tsx";

/** A program's rules, under its name: where they come from, how they came out, then the results that apply and, apart, the ones written for other kinds of project. */
export function ProgramSection({ program }: { program: ProgramReport }) {
	const applying = byAttention(
		program.results.filter((r) => r.status !== "na"),
	);
	const notApplicable = program.results.filter((r) => r.status === "na");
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
			<ul class="results">
				{applying.map((result) => (
					<ResultRow key={result.ruleId} result={result} />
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
