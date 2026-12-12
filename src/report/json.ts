import type { Report } from "../model/report.ts";

/**
 * The report as JSON: the `Report` itself, indented, with a newline at the end. Its shape is
 * versioned by `schemaVersion`; a reader checks it before it reads anything else.
 */
export function toJson(report: Report): string {
	return `${JSON.stringify(report, null, 2)}\n`;
}
