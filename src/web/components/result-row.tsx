import type { Answer, Result } from "../../model/outcome.ts";
import { plainText } from "../../report/plain-text.ts";
import { questionOf } from "../../report/questions.ts";
import { isProgramResult, levelOf, titleOf } from "../../report/rule-info.ts";
import { statusLabel } from "../../report/status-label.ts";
import { rowLabel } from "../results.ts";
import { EvidenceList } from "./evidence-list.tsx";
import { QuestionPanel } from "./question-panel.tsx";

/** A symbol beside the status word; the word is what says it, so the symbol is hidden from a screen reader. */
const statusSymbol: Record<Result["status"], string> = {
	pass: "✓",
	fail: "✗",
	warn: "!",
	review: "?",
	na: "–",
};

type Props = {
	result: Result;
	/** The row the keyboard is on. It can take focus, and says so to a screen reader. */
	current?: boolean;
	/** Given when the person can answer: a row whose rule asks a question then shows it. */
	onAnswer?: (answer: Answer | undefined) => void;
};

/** One rule's result: its title and id, the status in words, the label, what was found, the evidence, the question if it has one, and the fix. A rule of a program's pack also says what the program's page says. */
export function ResultRow({ result, current = false, onAnswer }: Props) {
	const level = levelOf(result);
	const label = rowLabel(result);
	const question = onAnswer ? questionOf(result) : undefined;
	return (
		<li
			class={`result result-${result.status}`}
			data-rule={result.ruleId}
			tabIndex={-1}
			aria-current={current ? "true" : undefined}
		>
			<h4>
				{titleOf(result)} <code>{result.ruleId}</code>
			</h4>
			<p class="tags">
				<span class={`status status-${result.status}`}>
					<span aria-hidden="true">{statusSymbol[result.status]}</span>{" "}
					{statusLabel(result)}
				</span>
				<span class={`tag tag-${label.kind}`}>{label.text}</span>
				{level ? (
					<span class="tag">
						{level === "required" ? "Required" : "Recommended"}
					</span>
				) : null}
			</p>
			<p class="summary">{plainText(result.summary)}</p>
			{isProgramResult(result) ? (
				<p class="says">
					<strong>The program's page says:</strong> {plainText(result.says)}
				</p>
			) : null}
			<EvidenceList evidence={result.evidence} />
			{question && onAnswer ? (
				<QuestionPanel
					result={result}
					question={question}
					onAnswer={onAnswer}
				/>
			) : null}
			{result.fix ? (
				<p class="fix">
					<strong>How to fix it:</strong> {plainText(result.fix)}
				</p>
			) : null}
		</li>
	);
}
