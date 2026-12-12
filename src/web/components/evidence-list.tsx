import { utcTime } from "../../catalogue/why-text.ts";
import type { Evidence } from "../../model/outcome.ts";
import { oneLine } from "../../report/plain-text.ts";

const valueLimit = 300;
/** A value of several lines shows this many lines, each cut at `lineLimit`. */
const shownLines = 8;
const lineLimit = 200;

/** An address that may be a link: only http and https, since evidence can hold text a submission supplied. */
function webAddress(url: string | undefined): string | undefined {
	if (url === undefined) return undefined;
	try {
		const parsed = new URL(url);
		return parsed.protocol === "http:" || parsed.protocol === "https:"
			? parsed.href
			: undefined;
	} catch {
		return undefined;
	}
}

function Value({ item }: { item: Evidence }) {
	const lines = item.value.split(/\r?\n/).filter((line) => line.trim() !== "");
	if (lines.length > 1) {
		const more = lines.length - shownLines;
		return (
			<>
				<pre>
					{lines
						.slice(0, shownLines)
						.map((line) => oneLine(line, lineLimit))
						.join("\n")}
				</pre>
				{more > 0 ? (
					<span class="more">({more} more lines not shown)</span>
				) : null}
			</>
		);
	}
	const text = oneLine(item.value, valueLimit) || "(empty)";
	const href = webAddress(item.url);
	return href ? (
		<a href={href} target="_blank" rel="noopener noreferrer">
			{text}
		</a>
	) : (
		text
	);
}

/** What a result found, each item with its label, its value, a link where there is one and where it was read. */
export function EvidenceList({ evidence }: { evidence: readonly Evidence[] }) {
	return (
		<dl class="evidence">
			{evidence.map((item, index) => (
				<div key={`${item.label}-${index}`}>
					<dt>{oneLine(item.label, 120)}</dt>
					<dd>
						<Value item={item} />
						{item.source ? (
							<span class="source">
								{" "}
								({oneLine(item.source.label, 80)}, read{" "}
								{utcTime(item.source.readAt)})
							</span>
						) : null}
					</dd>
				</div>
			))}
		</dl>
	);
}
