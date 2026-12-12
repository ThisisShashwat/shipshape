/** Source text without block comments and line comments, so a commented-out export is not counted. */
export function withoutComments(text: string): string {
	return text
		.replace(/\/\*[\s\S]*?\*\//g, " ")
		.replace(/(^|[^:"'])\/\/.*$/gm, "$1");
}
