/** What a row of an imported file can say about a submission. There is no field for a person: names, emails, addresses and birthdays are not read. */
export type ImportField =
	| "codeUrl"
	| "playableUrl"
	| "screenshotUrl"
	| "description"
	| "types"
	| "previousSubmissionDate";

/**
 * The names a column may have for each field, written as the import compares them: lower case,
 * letters and digits only (so `Code URL`, `code_url` and `CODE-URL` are all `codeurl`). A column with
 * any other name is not read, and its values are dropped when the file is.
 */
export const importHeaders: Record<ImportField, readonly string[]> = {
	codeUrl: [
		"codeurl",
		"code",
		"codelink",
		"repo",
		"repourl",
		"repository",
		"repositoryurl",
		"githuburl",
		"sourceurl",
	],
	playableUrl: [
		"playableurl",
		"playable",
		"playablelink",
		"demourl",
		"demo",
		"demolink",
		"liveurl",
		"playurl",
	],
	screenshotUrl: ["screenshot", "screenshoturl", "screenshotlink"],
	description: ["description", "desc", "projectdescription"],
	types: ["type", "types", "projecttype", "projecttypes"],
	previousSubmissionDate: [
		"previoussubmissiondate",
		"previoussubmission",
		"previousdate",
		"earliersubmissiondate",
	],
};

/** How each field is called in a message to the person who made the file. */
export const importFieldNames: Record<ImportField, string> = {
	codeUrl: "Code URL",
	playableUrl: "Playable URL",
	screenshotUrl: "Screenshot",
	description: "Description",
	types: "Type",
	previousSubmissionDate: "Previous submission date",
};
