import { ruleById } from "../../catalogue/index.ts";
import type { Result } from "../../model/outcome.ts";
import { plainText } from "../../report/plain-text.ts";
import { statusLabel } from "../../report/status-label.ts";
import { rowLabel } from "../results.ts";
import { EvidenceList } from "./evidence-list.tsx";

/** A symbol beside the status word; the word is what says it, so the symbol is hidden from a screen reader. */
const statusSymbol: Record<Result["status"], string> = {
	pass: "✓",
	fail: "✗",
	warn: "!",
	review: "?",
	na: "–",
};

/** One rule's result: its title and id, the status in words, the label, what was found, the evidence and the fix. */
export function ResultRow({ result }: { result: Result }) {
	const rule = ruleById.get(result.ruleId);
	const label = rowLabel(result);
	return (
		<li class={`result result-${result.status}`} data-rule={result.ruleId}>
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
			{result.fix ? (
				<p class="fix">
					<strong>How to fix it:</strong> {plainText(result.fix)}
				</p>
			) : null}
		</li>
	);
}
