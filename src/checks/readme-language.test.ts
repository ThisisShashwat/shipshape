import { describe, expect, it } from "vitest";
import { whyText } from "../catalogue/why-text.ts";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { languageQuestion } from "./readme-language.ts";
import { contextOf, read, readmeOf, repoFacts, treeOf } from "./test-facts.ts";

// Every README here is hand-made (synthetic), written for the test in each language.
const typed = (...chosen: ProjectType[]): Facts["types"] => ({
	detected: chosen,
	chosen,
	overridden: true,
	signals: [],
	confidence: "high",
});

function run(id: string, markdown: string, types: ProjectType[] = ["cli"]) {
	const check = readmeHowtoChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "main.py")),
			readme: readmeOf(markdown),
			languages: read({ Python: 900 }),
			files: read({}),
			types: typed(...types),
		}),
	);
}

const portuguese = `# Lista de livros

Esta é uma pequena ferramenta que permite guardar uma lista dos livros que você já leu. Você pode adicionar um livro, marcá-lo como terminado e ver quais ainda faltam. Os dados ficam guardados no navegador e nunca são enviados para um servidor.

## Instalação

Basta baixar o arquivo e abrir a pasta no seu computador. Depois disso, é só seguir as instruções que aparecem na tela do programa.

## Como usar

Abra o programa e escolha uma opção no menu principal para adicionar ou remover livros da lista.

## Sobre

Fiz este programa para as minhas aulas, porque queria um lugar simples onde guardar os livros que já li durante o ano. Qualquer pessoa pode copiar e alterar o código como quiser, e os comentários dos colegas são sempre bem-vindos.
`;

const chinese = `# 读书清单

这是一个帮助你管理读书清单的小工具。你可以添加一本书，把它标记为已读，并查看还有哪些没有读。所有数据都保存在你的浏览器里，不会发送到任何服务器。

## 安装

下载文件之后打开所在的文件夹，然后按照屏幕上出现的说明一步一步操作即可。

## 使用方法

打开程序，在主菜单里选择一个选项，就可以添加或者删除清单里的书。
`;

const russian = `# Список книг

Это небольшой инструмент для ведения списка прочитанных книг. Вы можете добавить книгу, отметить её как прочитанную и посмотреть, какие ещё остались. Все данные хранятся в вашем браузере и никогда не отправляются на сервер.

## Установка

Скачайте файл и откройте папку на своём компьютере. После этого просто следуйте инструкциям на экране программы.

## Использование

Откройте программу и выберите пункт в главном меню, чтобы добавить или удалить книги из списка.
`;

const english = `# Book list

This is a small tool that lets you keep a list of the books you have read. You can add a book, mark it as finished and see which ones are left. The data is stored in your browser and it is never sent to a server.

## Notes

Download the file and open the folder on your computer. After that, just follow the instructions that appear on the screen of the program.
`;

describe.each([
	["README-SETUP", "a set-up section"],
	["README-RUN", "a usage section"],
	["README-TECH", "a 'Built with' section"],
])("%s on a README that is not in English", (id, looked) => {
	it.each([
		["Portuguese", portuguese],
		["Chinese", chinese],
		["Russian", russian],
	])("%s: asks a person to read it, and fails nothing", (_, markdown) => {
		// Headings in the README's own language are not the English words the rule looks for.
		const result = run(
			id,
			markdown
				.replace(/^## .*$/gm, "## Notas")
				.replace(/\n```[\s\S]*?```\n/g, ""),
		);
		expect(result.kind).toBe("unavailable");
	});

	it("names the language guess, what it looked for, and asks for a read", () => {
		const result = run(id, portuguese.replace(/^## .*$/gm, "## Notas"));
		if (result.kind !== "unavailable") throw new Error(result.kind);
		expect(result.summary).toContain("does not look like it is in English");
		expect(result.summary).toContain(looked);
		expect(result.summary).toContain("Please read the README and decide.");
		const labels = result.evidence.map((item) => item.label);
		expect(labels).toContain("Language of the README");
		expect(labels).toContain("The rule looked for");
		expect(whyText(result.why)).toContain("its words are not in English");
	});

	it("says the script when it is not Latin", () => {
		const result = run(id, chinese.replace(/^## .*$/gm, "## 说明"));
		if (result.kind !== "unavailable") throw new Error(result.kind);
		expect(result.summary).toContain("most of its letters are Chinese");
	});

	it("never asks about an English README: it is judged as before", () => {
		const result = run(id, english.replace(/^## .*$/gm, "## Notes"));
		expect(result.kind).not.toBe("unavailable");
	});
});

describe("a README that is not in English still passes on what it shows", () => {
	it("a code block with set-up commands is met, in any language", () => {
		const markdown = portuguese.replace(
			"## Instalação\n",
			"## Instalação\n\n```bash\nnpm install\n```\n",
		);
		expect(run("README-SETUP", markdown).kind).toBe("met");
	});

	it("a command that starts the project is met, in any language", () => {
		const markdown = `${portuguese}\n\`\`\`bash\npython main.py\n\`\`\`\n`;
		expect(run("README-RUN", markdown).kind).toBe("met");
	});

	it("a heading in English with steps under it is met, whatever the prose", () => {
		const markdown = portuguese.replace(
			"## Instalação\n",
			"## Installation\n\n1. Baixe o arquivo.\n2. Abra a pasta.\n",
		);
		expect(run("README-SETUP", markdown).kind).toBe("met");
	});

	it("a button that downloads the project's own installer is the set-up of a desktop app in any language, and what the README says about using it is still asked", () => {
		const markdown = portuguese
			.replace(/^## .*$/gm, "## Notas")
			.replace(
				"# Lista de livros\n",
				"# Lista de livros\n\n[Baixar](https://github.com/o/r/releases/latest/download/Lista-Setup.exe)\n",
			);
		expect(run("README-SETUP", markdown, ["desktop-app"]).kind).toBe("met");
		expect(run("README-RUN", markdown, ["desktop-app"]).kind).toBe(
			"unavailable",
		);
	});

	it("two of the project's languages named are met for README-TECH", () => {
		const check = readmeHowtoChecks["README-TECH"];
		if (!check) throw new Error("no check");
		const result = check(
			contextOf({
				repo: read(repoFacts()),
				tree: read(treeOf("README.md", "main.py")),
				readme: readmeOf(
					`${portuguese}\nFeito com Python e Flask, usando SQLite.\n`,
				),
				languages: read({ Python: 900, Flask: 10 }),
				types: typed("cli"),
			}),
		);
		expect(result.kind).toBe("met");
	});
});

describe("a README written in two languages", () => {
	// English first, then a translation: the English words are read as they always were.
	const both = (heading: string) =>
		`${english.replace("## Notes", heading)}\n\n${portuguese}`;

	it("is judged as an English one: its English words are read, and a missing section is still missing", () => {
		expect(run("README-SETUP", both("## Notes")).kind).toBe("notMet");
	});

	it("is met by an English usage section beside the translation", () => {
		expect(run("README-RUN", both("## Usage")).kind).toBe("met");
	});
});

describe("the review outcome", () => {
	it("is a review for a type that needs local setup, where an English README fails", () => {
		const notes = portuguese.replace(/^## .*$/gm, "## Notas");
		const types: ProjectType[] = ["cli", "library", "desktop-app"];
		expect(run("README-SETUP", notes, types).kind).toBe("unavailable");
		expect(run("README-SETUP", english, types).kind).toBe("notMet");
	});

	it("a README with no English heading words and no commands is not a pass", () => {
		const result = run(
			"README-RUN",
			russian.replace(/^## .*$/gm, "## Заметки"),
		);
		expect(result.kind).not.toBe("met");
	});
});

describe("languageQuestion", () => {
	const notes = portuguese.replace(/^## .*$/gm, "## Notas");
	const title = "The README explains how to set the project up";
	const limited = run("README-SETUP", notes, ["cli", "library"]);

	it("turns the outcome of a rule that met a README in another language into a question made from its title", () => {
		const asked = languageQuestion(title, limited);
		expect(asked?.asks).toBe(
			'Reading the README yourself, does the project meet this rule: "The README explains how to set the project up"?',
		);
		expect(asked?.outcome.kind).toBe("needsPerson");
	});

	it("keeps what the rule found and showed, and not the reason it could not judge", () => {
		const asked = languageQuestion(title, limited);
		if (limited.kind !== "unavailable") throw new Error(limited.kind);
		expect(asked?.outcome).toMatchObject({
			summary: limited.summary,
			evidence: limited.evidence,
		});
		expect(asked?.outcome).not.toHaveProperty("why");
	});

	it("is nothing for an outcome the rule's level decides, or one that is unavailable for another reason", () => {
		expect(
			languageQuestion(title, run("README-SETUP", english, ["cli", "library"])),
		).toBeUndefined();
		expect(
			languageQuestion(title, {
				kind: "unavailable",
				why: { reason: "timeout" },
				summary: "The README could not be read.",
				evidence: [],
			}),
		).toBeUndefined();
		expect(
			languageQuestion(title, {
				kind: "needsPerson",
				summary: "Ask.",
				evidence: [],
			}),
		).toBeUndefined();
	});
});
