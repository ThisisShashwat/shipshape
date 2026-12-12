import { ruleById } from "../../catalogue/index.ts";
import type { Answer, Result } from "../../model/outcome.ts";
import { plainText } from "../../report/plain-text.ts";
import { statusLabel } from "../../report/status-label.ts";
import { questionOf } from "../questions.ts";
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

/** One rule's result: its title and id, the status in words, the label, what was found, the evidence, the question if it has one, and the fix. */
export function ResultRow({ result, current = false, onAnswer }: Props) {
	const rule = ruleById.get(result.ruleId);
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
				{rule?.title ?? result.ruleId} <code>{result.ruleId}</code>
			</h4>
			<p class="tags">
				<span class={`status status-${result.status}`}>
					<span aria-hidden="true">{statusSymbol[result.status]}</span>{" "}
					{statusLabel(result)}
				</span>
				<span class={`tag tag-${label.kind}`}>{label.text}</span>
				{rule ? (
					<span class="tag">
						{rule.level === "required" ? "Required" : "Recommended"}
					</span>
				) : null}
			</p>
			<p class="summary">{plainText(result.summary)}</p>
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
