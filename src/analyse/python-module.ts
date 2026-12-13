type Table = Record<string, unknown>;

const isTable = (value: unknown): value is Table =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Where a Python project says its package is named, from the text of its `pyproject.toml` files
 * (`[project] name`, or Poetry's): the folder the package's code is in, so lower case with `_` for
 * `-`. The first file that parses decides; one that does not is no answer, and the rest are not
 * tried. The parser is given in (`parseToml` of `toml.ts`), because the engine fetches it only for
 * a project that has a `pyproject.toml` to read (src/engine/gather-entry.ts).
 */
export function pythonModuleName(
	parse: (text: string) => Table,
	texts: readonly string[],
): string | undefined {
	for (const text of texts) {
		try {
			const toml = parse(text);
			const project = isTable(toml.project) ? toml.project : {};
			const tool = isTable(toml.tool) ? toml.tool : {};
			const poetry = isTable(tool.poetry) ? tool.poetry : {};
			const name = project.name ?? poetry.name;
			if (typeof name === "string")
				return name.toLowerCase().replace(/-/g, "_");
		} catch {
			return undefined;
		}
	}
	return undefined;
}
