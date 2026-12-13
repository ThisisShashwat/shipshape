import { useState } from "preact/hooks";
import { verdictText } from "../../catalogue/verdict-text.ts";
import { utcTime } from "../../catalogue/why-text.ts";
import type { Report } from "../../model/report.ts";
import { plainText } from "../../report/plain-text.ts";
import { tally, tallyLine } from "../../report/status-label.ts";
import { isUncertainGuess } from "../../report/type-guess.ts";
import { cliCommand, unreadableHere } from "../results.ts";
import { copyText } from "../share.ts";

/**
 * The verdict, what it means, the counts, and, when a browser could not read some pages, what to
 * run to read them. The heading takes focus when a check finishes, so a keyboard user lands on it.
 */
export function VerdictBanner({ report }: { report: Report }) {
	const [copied, setCopied] = useState("");
	const text = verdictText[report.verdict];
	const limited = unreadableHere(report.results).length;
	const { rateLimit } = report;
	const command = cliCommand(report.submission, report.program?.id);

	async function copyCommand() {
		setCopied(
			(await copyText(command))
				? "The command is copied."
				: "The browser did not allow copying: select the command and copy it.",
		);
	}

	return (
		<section
			class={`banner banner-${report.verdict}`}
			aria-labelledby="verdict"
		>
			<h2 id="verdict" tabIndex={-1}>
				Verdict: {text.label}
			</h2>
			<p class="print-only">
				Checked {utcTime(report.generatedAt)}:{" "}
				{plainText(report.submission.codeUrl)}
			</p>
			<p>{text.summary}</p>
			<p class="counts">{tallyLine(tally(report.results))}.</p>
			{report.program ? (
				<p class="counts">
					Rules of {report.program.name}:{" "}
					{tallyLine(tally(report.program.results))}.
				</p>
			) : null}
			{limited > 0 ? (
				<p class="limited">
					{limited === 1
						? "1 rule could not be read because this is a browser, which may not read other sites."
						: `${limited} rules could not be read because this is a browser, which may not read other sites.`}{" "}
					The command line tool reads them:
					<code class="command">{command}</code>
					<button
						type="button"
						class="plain"
						onClick={() => void copyCommand()}
					>
						Copy the command
					</button>{" "}
					<span role="status">{copied}</span>
				</p>
			) : null}
			<p>{text.next}</p>
			<p class="small">
				Project type:{" "}
				{report.types.chosen.length > 0
					? report.types.chosen.join(", ")
					: "not recognised (choose one above and check again)"}
				{report.types.overridden
					? " (chosen by you)"
					: ` (${report.types.confidence} confidence${isUncertainGuess(report.types) ? "; if it is wrong, choose the right one above and check again" : ""})`}
				{rateLimit
					? `. ${rateLimit.service ?? "GitHub"} requests left: ${rateLimit.remaining} of ${rateLimit.limit}, reset at ${utcTime(rateLimit.resetAt)}`
					: ""}
				.
			</p>
		</section>
	);
}
