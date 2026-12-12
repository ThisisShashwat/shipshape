import { describe, expect, it } from "vitest";
import { findRunCommands } from "./readme-commands.ts";

function shell(text: string, lang?: string) {
	return [{ text, ...(lang === undefined ? {} : { lang }) }];
}

describe("findRunCommands", () => {
	it.each([
		"npm start",
		"npm run dev",
		"yarn dev",
		"pnpm start",
		"npx serve .",
		"node server.js",
		"python app.py",
		"python3 -m http.server 8000",
		"py main.py",
		"uv run main.py",
		"flask run",
		"streamlit run app.py",
		"uvicorn main:app --reload",
		"cargo run --release",
		"go run .",
		"dotnet run",
		"java -jar build/app.jar",
		"make run",
		"./play.sh",
		".\\play.bat",
		"docker run -p 8080:80 me/app",
		"docker compose up",
		"docker-compose up -d",
		"ng serve",
		"expo start",
		"flutter run",
		"bundle exec rails s",
		"php artisan serve",
		"mytool --help",
		"FLASK_APP=app.py flask run",
		"$ npm start",
		"> python game.py",
		"PS C:\\game> .\\game.exe",
	])("%j starts the project", (command) => {
		expect(findRunCommands(shell(command))).toHaveLength(1);
	});

	it.each([
		"npm install",
		"npm ci",
		"npm run build",
		"npm test",
		"yarn add react",
		"pip install -r requirements.txt",
		"python -m venv .venv",
		"uv sync",
		"git clone https://github.com/a/b.git",
		"cd project",
		"cp .env.example .env",
		"mkdir -p build",
		"chmod +x play.sh",
		"export FLASK_APP=app.py",
		"sudo apt install -y python3",
		"cargo build --release",
		"npx create-react-app my-app",
		"ls -la",
		"# npm start",
		"",
	])("%j does not", (command) => {
		expect(findRunCommands(shell(command))).toEqual([]);
	});

	it("finds the command in a line that installs and runs", () => {
		expect(
			findRunCommands(shell("cd app && npm install && npm start")),
		).toEqual(["cd app && npm install && npm start"]);
		expect(findRunCommands(shell("npm install; npm start"))).toHaveLength(1);
	});

	it("reads every line of a block and skips comments and blank lines", () => {
		const block = shell(
			"# install\nnpm install\n\n# run it\nnpm start\npython app.py\n",
			"bash",
		);
		expect(findRunCommands(block)).toEqual(["npm start", "python app.py"]);
	});

	it("reads shell and unlabelled blocks only", () => {
		const blocks = [
			{ lang: "python", text: "python app.py" },
			{ lang: "json", text: "node server.js" },
			{ lang: "sh", text: "node server.js" },
			{ text: "node other.js" },
		];
		expect(findRunCommands(blocks)).toEqual([
			"node server.js",
			"node other.js",
		]);
	});

	it("has no repeats and returns at most ten", () => {
		expect(findRunCommands(shell("npm start\nnpm start"))).toEqual([
			"npm start",
		]);
		const many = Array.from({ length: 15 }, (_, i) => `python app${i}.py`);
		expect(findRunCommands(shell(many.join("\n")))).toHaveLength(10);
	});

	it("handles Windows line endings", () => {
		expect(findRunCommands(shell("npm install\r\nnpm start\r\n"))).toEqual([
			"npm start",
		]);
	});
});
