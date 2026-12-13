import { declaredPackages } from "../analyse/dependencies.ts";
import type { Facts } from "../model/facts.ts";
import type { FileTexts } from "../model/github.ts";

/**
 * The text of a starting README (see `skeleton.ts`, which decides what it holds). It is a file of
 * its own, fetched when a person asks for the README: most checks never need it.
 */

export type Section =
	| "intro"
	| "picture"
	| "demo"
	| "tech"
	| "bom"
	| "setup"
	| "run";

const languagesShown = 3;
const packagesShown = 6;

const placeholder = (what: string) => `[${what}]`;

type Commands = { from: string; setup?: string; run?: string };

/** What a manifest at the top of the project implies: the conventional commands of its tool, checked by the maker. */
function commandsOf(files: FileTexts | undefined): Commands | undefined {
	const text = (name: string) => {
		const file = files?.[name];
		return file?.ok ? file.text : undefined;
	};
	const manifest = text("package.json");
	if (manifest !== undefined) {
		let scripts: Record<string, unknown> = {};
		try {
			const parsed = JSON.parse(manifest) as {
				scripts?: Record<string, unknown>;
			};
			scripts = parsed.scripts ?? {};
		} catch {
			// A manifest that is not JSON still says how to install.
		}
		const run =
			typeof scripts.start === "string"
				? "npm start"
				: typeof scripts.dev === "string"
					? "npm run dev"
					: undefined;
		return {
			from: "package.json",
			setup: "npm install",
			...(run ? { run } : {}),
		};
	}
	const others: [string, Omit<Commands, "from">][] = [
		["requirements.txt", { setup: "pip install -r requirements.txt" }],
		["pyproject.toml", { setup: "pip install ." }],
		["Cargo.toml", { setup: "cargo build", run: "cargo run" }],
		["go.mod", { setup: "go build", run: "go run ." }],
		["Gemfile", { setup: "bundle install" }],
		["composer.json", { setup: "composer install" }],
	];
	for (const [name, commands] of others) {
		if (text(name) !== undefined) return { from: name, ...commands };
	}
	return undefined;
}

function fenced(
	command: string | undefined,
	what: string,
	from?: string,
): string {
	const note =
		command && from ? `<!-- from ${from}: check that this is right -->\n` : "";
	return `${note}\`\`\`sh\n${command ?? placeholder(what)}\n\`\`\`\n`;
}

function techBullets(facts: Facts): string {
	const languages = facts.languages?.ok
		? Object.entries(facts.languages.value)
				.filter(([, size]) => size > 0)
				.sort((a, b) => b[1] - a[1])
				.slice(0, languagesShown)
				.map(([name]) => name)
		: [];
	const packages = facts.files?.ok
		? declaredPackages(facts.files.value).slice(0, packagesShown)
		: [];
	const bullets = [
		...languages.map((name) => `- ${name}`),
		...(packages.length > 0 ? [`- Packages: ${packages.join(", ")}`] : []),
	];
	return bullets.length > 0
		? bullets.join("\n")
		: `- ${placeholder("the languages and packages the project is made with")}`;
}

function sectionText(section: Section, facts: Facts): string {
	const name = facts.repo?.ok ? facts.repo.value.name : "your project";
	const commands = commandsOf(facts.files?.ok ? facts.files.value : undefined);
	switch (section) {
		case "intro":
			return `# ${name}\n\n${placeholder(`One or two sentences: what ${name} is and what it is for`)}\n`;
		case "picture":
			return `![Screenshot of ${name}](${placeholder("the path or link of a picture of the project")})\n`;
		case "demo": {
			const link = facts.submission.playableUrl.trim();
			return `Try it: ${link === "" ? placeholder("the link where someone can try it") : link}\n`;
		}
		case "tech":
			return `## Built with\n\n${techBullets(facts)}\n`;
		case "bom":
			return `## Bill of materials

| Part | Quantity | Price | Link |
| --- | --- | --- | --- |
| ${placeholder("the exact part: brand and model")} | ${placeholder("how many")} | ${placeholder("the price of one")} | ${placeholder("where to buy it")} |
`;
		case "setup":
			return `## Setup\n\n${fenced(commands?.setup, "the command that installs what the project needs", commands?.from)}`;
		case "run":
			return `## Run\n\n${fenced(commands?.run, "the command that starts the project", commands?.from)}`;
	}
}

/** The README text for the `sections` asked for, in the order given, with what is known of the project filled in. */
export function writeSkeleton(
	sections: readonly Section[],
	facts: Facts,
): string {
	const lead =
		"<!-- A starting point from shipshape: replace each [bracketed part] with your own words, check the commands, then delete this comment. -->\n";
	return `${lead}\n${sections.map((section) => sectionText(section, facts)).join("\n")}`;
}
