import { describe, expect, it } from "vitest";
import { readmeThresholds } from "../catalogue/thresholds.ts";
import { summariseReadme } from "./readme.ts";
import { guessLanguage } from "./readme-language.ts";

// Every text here is hand-made (synthetic): short READMEs written for the test in each language.
const english =
	"This is a small tool that lets you keep a list of the books you have read. You can add a book, mark it as finished and see which ones are left. The data is stored in your browser and it is never sent to a server.";

const chinese =
	"这是一个帮助你管理读书清单的小工具。你可以添加一本书，把它标记为已读，并查看还有哪些没有读。所有数据都保存在你的浏览器里，不会发送到任何服务器。安装之后运行即可使用。";

const portuguese =
	"Esta é uma pequena ferramenta que permite guardar uma lista dos livros que você já leu. Você pode adicionar um livro, marcá-lo como terminado e ver quais ainda faltam. Os dados ficam guardados no navegador e nunca são enviados para um servidor.";

const russian =
	"Это небольшой инструмент для ведения списка прочитанных книг. Вы можете добавить книгу, отметить её как прочитанную и посмотреть, какие ещё остались. Все данные хранятся в вашем браузере и никогда не отправляются на сервер.";

const german =
	"Dies ist ein kleines Werkzeug, mit dem man eine Liste der gelesenen Bücher führen kann. Man kann ein Buch hinzufügen, es als gelesen markieren und sehen, welche noch fehlen. Die Daten bleiben im Browser und werden nie an einen Server geschickt.";

const spanish =
	"Esta es una pequeña herramienta para llevar una lista de los libros que has leído. Puedes añadir un libro, marcarlo como terminado y ver cuáles faltan. Los datos se guardan en tu navegador y nunca se envían a un servidor.";

/** A README is longer than one paragraph: three of them are enough words for a guess from Latin letters. */
const longer = (text: string): string => `${text}\n\n${text}\n\n${text}`;

describe("guessLanguage", () => {
	it("takes English prose as English", () => {
		expect(guessLanguage(english)).toMatchObject({ english: true });
		expect(guessLanguage(english).englishShare).toBeGreaterThan(0.1);
	});

	it.each([
		["Chinese", chinese],
		["Portuguese", longer(portuguese)],
		["Russian", russian],
		["German", longer(german)],
		["Spanish", longer(spanish)],
	])("says %s is not English", (_, text) => {
		const guess = guessLanguage(text);
		expect(guess.english).toBe(false);
		expect(guess.englishShare).toBeLessThan(0.03);
	});

	it("names the script when most of the letters are not Latin", () => {
		expect(guessLanguage(chinese).script).toBe("Chinese");
		expect(guessLanguage(russian).script).toBe(
			"Cyrillic (Russian, Bulgarian, Ukrainian and others)",
		);
	});

	it("names no script for a language written in Latin letters", () => {
		expect(guessLanguage(portuguese).script).toBeUndefined();
		expect(guessLanguage(german).script).toBeUndefined();
	});

	it("needs more words in Latin letters than in another script: a terse English README is not another language", () => {
		// 70 words of tools and routes with no little words at all, as a feature-list README has.
		const terse = Array.from(
			{ length: 14 },
			(_, i) => `Route${i} (Easy, Hard, Streak, Hint)`,
		).join(" ");
		expect(guessLanguage(terse).words).toBeGreaterThan(
			readmeThresholds.languageMinWords,
		);
		expect(guessLanguage(terse).words).toBeLessThan(
			readmeThresholds.languageMinLatinWords,
		);
		expect(guessLanguage(terse).english).toBe(true);
		// The same number of words in Portuguese is too few to tell too, but 35 Chinese characters are not.
		expect(guessLanguage(portuguese).english).toBe(true);
		expect(guessLanguage(chinese.slice(0, 40)).english).toBe(false);
	});

	it("takes prose that is too short to tell as English, whatever it is", () => {
		const short = "Uma ferramenta pequena para guardar livros lidos.";
		expect(guessLanguage(short).words).toBeLessThan(
			readmeThresholds.languageMinWords,
		);
		expect(guessLanguage(short).english).toBe(true);
		expect(guessLanguage("").english).toBe(true);
	});

	it("takes a README written in two languages as English when there is enough English", () => {
		expect(guessLanguage(`${english}\n\n${portuguese}`).english).toBe(true);
		expect(guessLanguage(`${english}\n\n${chinese}`).english).toBe(true);
	});

	it("takes a README that is mostly another language with one English line as not English", () => {
		const mostly = `${chinese}${chinese}${chinese}\n\nA small book list.`;
		expect(guessLanguage(mostly).english).toBe(false);
	});

	it("does not count a web address as words", () => {
		const addresses = Array.from(
			{ length: 40 },
			(_, i) => `https://example.org/the/and/of/with/this/${i}`,
		).join(" ");
		expect(guessLanguage(addresses).words).toBe(0);
	});

	it("counts each Chinese character as a word", () => {
		expect(guessLanguage("你好世界").words).toBe(4);
	});
});

describe("summariseReadme: the language", () => {
	it("reads the running text, not the headings or the code", () => {
		const readme = `# Bücherliste\n\n## Installation\n\n\`\`\`bash\nnpm install the and of with this that you your are\n\`\`\`\n\n${longer(portuguese)}\n`;
		expect(summariseReadme(readme).language.english).toBe(false);
	});

	it("leaves a table out: a parts list says nothing of the language", () => {
		const parts = Array.from(
			{ length: 30 },
			(_, i) => `| Part ${i} | ESP${i} | ${i} |`,
		).join("\n");
		const readme = `# Gadget\n\n| Name | Type | Pieces |\n| --- | --- | --- |\n${parts}\n\n${english}\n`;
		expect(summariseReadme(readme).language.english).toBe(true);
	});

	it("leaves link text out: a list of names and links is English when its few sentences are", () => {
		// The shape of `slotThe/advent`: a few English bullets, then 300 lines of `Day N` and language names as links.
		const days = Array.from(
			{ length: 150 },
			(_, i) =>
				`- Day ${i}: [haskell](https://example.org/${i}.hs), [python](https://example.org/${i}.py)`,
		).join("\n");
		const readme = `# Advent of Code\n\n- Languages for a given day appear in the order they were solved, and later solutions might not be prettier than the first ones.\n\n- I do not go back to improve old solutions, though I might play with new libraries.\n\n${days}\n`;
		expect(summariseReadme(readme).language.english).toBe(true);
	});

	it("still says a README in another language is not English when its sentences hold links", () => {
		const linked = Array.from(
			{ length: 10 },
			(_, i) =>
				`Esta é uma pequena [ferramenta](https://example.org/${i}) que permite guardar uma lista dos [livros](https://example.org/l${i}) que você já leu.`,
		).join("\n\n");
		const language = summariseReadme(`# Livros\n\n${linked}\n`).language;
		expect(language.english).toBe(false);
		expect(language.words).toBeGreaterThan(
			readmeThresholds.languageMinLatinWords,
		);
	});

	it("takes a README with no prose as English: there is nothing to read", () => {
		const language = summariseReadme("# T\n\n![logo](logo.png)\n").language;
		expect(language).toMatchObject({ english: true, words: 0 });
	});
});
