import { whyText } from "../../catalogue/why-text.ts";
import type { Answer, Result } from "../../model/outcome.ts";
import type { Question } from "../../model/rule.ts";
import { plainText } from "../../report/plain-text.ts";
import { answerChoices } from "../../report/questions.ts";

type Props = {
	result: Result;
	question: Question;
	onAnswer: (answer: Answer | undefined) => void;
};

/**
 * The question of an assisted rule, with the four answers as buttons. Each shows its key and
 * declares it through `aria-keyshortcuts`, and the answer given is `aria-pressed`, so it is never
 * shown by colour alone.
 */
export function QuestionPanel({ result, question, onAnswer }: Props) {
	const unreadable =
		result.review?.kind === "unavailable" ? result.review.why : undefined;
	return (
		<fieldset class="question">
			<legend>
				<strong>Question:</strong> {question.text}
			</legend>
			{question.hint ? <p class="hint">{question.hint}</p> : null}
			{question.evidence.length > 0 ? (
				<p class="hint">
					Look at:{" "}
					{question.evidence.map((label) => plainText(label)).join(", ")}.
				</p>
			) : null}
			{unreadable ? (
				<p class="hint">
					shipshape could not read this here ({plainText(whyText(unreadable))}),
					so please open the link yourself and answer from what you see.
				</p>
			) : null}
			<div class="answers">
				{answerChoices.map((choice) => (
					<button
						type="button"
						key={choice.answer}
						class="answer"
						aria-pressed={result.answer === choice.answer}
						aria-keyshortcuts={choice.key}
						onClick={() => onAnswer(choice.answer)}
					>
						{choice.label} <kbd>{choice.key}</kbd>
					</button>
				))}
				{result.answer ? (
					<button
						type="button"
						class="plain"
						onClick={() => onAnswer(undefined)}
					>
						Clear my answer
					</button>
				) : null}
			</div>
		</fieldset>
	);
}
