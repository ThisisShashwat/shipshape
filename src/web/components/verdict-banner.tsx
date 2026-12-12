import { verdictText } from "../../catalogue/verdict-text.ts";
import { utcTime } from "../../catalogue/why-text.ts";
import type { Report } from "../../model/report.ts";
import { tally, tallyLine } from "../../report/status-label.ts";
import { cliCommand, unreadableHere } from "../results.ts";

/**
 * The verdict, what it means, the counts, and, when a browser could not read some pages, what to
 * run to read them. The heading takes focus when a check finishes, so a keyboard user lands on it.
 */
export function VerdictBanner({ report }: { report: Report }) {
	const text = verdictText[report.verdict];
	const limited = unreadableHere(report.results).length;
	const { rateLimit } = report;
	return (
		<section
			class={`banner banner-${report.verdict}`}
			aria-labelledby="verdict"
		>
			<h2 id="verdict" tabIndex={-1}>
				Verdict: {text.label}
			</h2>
			<p>{text.summary}</p>
			<p class="counts">{tallyLine(tally(report.results))}.</p>
			{limited > 0 ? (
				<p class="limited">
					{limited === 1
						? "1 rule could not be read because this is a browser, which may not read other sites."
						: `${limited} rules could not be read because this is a browser, which may not read other sites.`}{" "}
					The command line tool reads them:
					<code class="command">{cliCommand(report.submission)}</code>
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
					: ` (${report.types.confidence} confidence)`}
				{rateLimit
					? `. GitHub requests left: ${rateLimit.remaining} of ${rateLimit.limit}, reset at ${utcTime(rateLimit.resetAt)}`
					: ""}
				.
			</p>
		</section>
	);
}
