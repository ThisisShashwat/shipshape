import { describe, expect, it } from "vitest";
import {
	findDependencyLines,
	findRunCommands,
	findSetupCommands,
	namedCommands,
	shellCommandLines,
	usageExamples,
} from "./readme-commands.ts";

function shell(text: string, lang?: string) {
	return [{ text, ...(lang === undefined ? {} : { lang }) }];
}

describe("findRunCommands", () => {
	it.each([
		"npm start",
		"npm run dev",
		"npm run checkers",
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
		"swift run",
		"dart run bin/main.dart",
		"sbt run",
		"stack run",
		"cabal run",
		"lein run",
		"zig build run",
		".venv\\Scripts\\python -m textbridge",
		".venv/bin/python app.py",
		"./venv/bin/python main.py",
		"C:\\Python312\\python.exe game.py",
		"nim r app.nim",
		"nim c -r app.nim",
		"nim cpp --threads:on -r tests/all.nim",
		"dune exec ./bin/main.exe",
		"dub run",
		"crystal run src/app.cr",
		"shards run",
		"racket main.rkt",
		"clj -M:run",
		"clojure -X:run",
		"odin run .",
		"v run .",
		"elm reactor",
		"just up",
		"just run",
		"task dev",
		"mise run start",
		"mix phx.server",
		"iex -S mix phx.server",
		"elixir script.exs",
		"mytool --help",
		"bin/console hello Alice Bob --loud",
		"bin/rails server",
		"bin/dev",
		"bin\\mytool.cmd run",
		"./gradlew runClient",
		"gradlew.bat :neoforge:runClient",
		".\\gradlew.bat runServer",
		// A build task before a run task still starts it.
		"./gradlew clean runClient",
		"sh ./gradlew runServer",
		"mvnw.cmd spring-boot:run",
		"pm2 start ecosystem.config.js",
		"ddev start",
		"ddev launch",
		"gatsby develop -H 0.0.0.0",
		"remix dev",
		"vitepress dev docs",
		"docusaurus start",
		"quasar dev",
		"vuepress dev",
		"pnpm bot:profile",
		"yarn db:migrate",
		"bun dev:server",
		"corepack pnpm dev",
		"terraform apply",
		"tofu apply -auto-approve",
		"terraform plan -var-file=prod.tfvars",
		"ansible-playbook -i inventory site.yml",
		"ansible-playbook site.yml",
		"aspire run",
		"nix run github:example/tool",
		"lake exe mytool",
		"ros2 launch frog_explorer explorer.launch.py",
		"ros2 run demo_nodes_cpp talker",
		"roslaunch turtlebot3_bringup robot.launch",
		"rosrun turtlesim turtlesim_node",
		"FLASK_APP=app.py flask run",
		"$ npm start",
		"> python game.py",
		"PS C:\\game> .\\game.exe",
		// A Python runner like npx, and a project manager's run.
		"uvx chad-code",
		"uvx chad-code prove",
		"pipx run cws-stats --help",
		"uv tool run ruff check",
		"pdm run app",
		"rye run serve",
		// Compose given options before `up`, and with sudo.
		"docker compose -f docker/dev.yml --profile local up -d --build",
		"docker-compose -f a.yml -f b.yml up",
		"podman compose --env-file .env up",
		"docker compose -p demo --profile on-demand run --rm app",
		"EDITION=paywall docker compose -f docker/docker-compose.yml up -d --build",
		"sudo docker run -p 80:80 me/app",
		"sudo docker compose up -d",
		"sudo -E docker run me/app",
		"sudo python3 app.py",
		// PowerShell's call operator runs a program by its quoted path.
		'& ".\\.venv\\Scripts\\python.exe" -m streamlit run app.py',
		'& ".\\.venv\\Scripts\\python.exe" app.py',
		"& 'venv\\Scripts\\python.exe' main.py",
		"py -3.12 main.py",
		// The project's own program given the word that starts it.
		"xiorbot run",
		"xiorbot run     # or: xiorbot gui",
		"mytool serve --port 8080",
		"spec-ledger start",
		"systemctl start myapp",
		"flatpak run com.example.App",
	])("%j starts the project", (command) => {
		expect(findRunCommands(shell(command))).toHaveLength(1);
	});

	it.each([
		"npm install",
		"npm ci",
		"npm run build",
		"npm test",
		"npm run check",
		"pnpm check",
		"npm run type-check",
		"yarn verify",
		"npm run test:unit",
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
		// Not a program given a flag when sudo runs it, and not a program's `run` when it runs checks, tasks or deployments for any project.
		"sudo tee -a /etc/hosts",
		"sudo usermod -aG docker me",
		"sudo systemctl enable --now myapp",
		"pipx install tool",
		"uv tool install chad-code",
		"docker compose build",
		"docker compose -f a.yml build --pull",
		"pre-commit run --all-files",
		"golangci-lint run ./...",
		"gcloud run deploy service",
		"unzip start.zip",
		"--quiet     run quietly",
		"cargo build --release",
		// The Gradle and Maven wrappers given a build task: how a Fabric mod's README ends, found on a real one that was told it showed how to start the mod.
		"./gradlew build",
		".\\gradlew build",
		"sh ./gradlew build",
		"bash ./gradlew build",
		"gradlew.bat build",
		"gradlew clean build",
		"./gradlew :fabric:build",
		"./gradlew test",
		"./mvnw package",
		"mvnw.cmd install",
		"pnpm test:unit",
		"yarn lint:fix",
		"corepack enable",
		"corepack prepare pnpm@9 --activate",
		"corepack pnpm install --frozen-lockfile",
		"deno add jsr:@std/path",
		"deno add --dev jsr:@std/testing",
		"gleam add qrkit@0",
		"gleam add --dev metamon@0",
		"ninja -C build",
		"ninja",
		"nim c --path:src --out:build/app app.nim",
		"nimble build",
		"dune build",
		"crystal build src/app.cr",
		"elm make src/Main.elm",
		"py -m pip install requests",
		"py -m venv .venv",
		// The Windows launcher takes the version first, and the call operator is only how PowerShell runs a path.
		"py -3 -m pip install -r requirements.txt",
		"py -3.12 -m venv .venv",
		'& ".\\.venv\\Scripts\\python.exe" -m pip install -r requirements.txt',
		// Switching on a virtual environment is part of the set-up, never how the project starts.
		"source venv/bin/activate",
		"source .venv/bin/activate",
		". venv/bin/activate",
		".venv\\Scripts\\activate",
		"venv\\Scripts\\activate.bat",
		".\\.venv\\Scripts\\Activate.ps1",
		"conda activate myenv",
		".venv\\Scripts\\python -m pip install -r requirements.txt",
		".venv/bin/pip install -r requirements.txt",
		"venv/bin/python -m venv other",
		"python.exe -m pip install tool",
		"npx create-react-app my-app",
		"bin/setup",
		"bin/install --all",
		"bin/bootstrap",
		"bin/rails db:migrate",
		"bin/rake db:seed",
		"ls -la",
		"# npm start",
		"",
		// Asking a program its version starts nothing: `love --version` was the way to start a LÖVE game in a report.
		"love --version",
		"defeat --version                   # the installed version",
		"python --version",
		"python3 --version # needs 3.9 or later",
		"node --version",
		// A test is not a start: found on READMEs whose only command was one.
		"python -m unittest discover -s tests -v",
		"python3 -B -m unittest discover -s tests -v",
		"python -m pytest -q",
		".venv/bin/python -m pytest",
		"py -m pytest",
		"pytest -q",
		"coverage run --source=app -m pytest",
		// Utilities, shell built-ins and compilers given flags: checking a download, unpacking, building.
		"sha256sum -c BzetOS-1.0-amd64.iso.sha256",
		"shasum -a 256 file.iso",
		"xattr -cr /Applications/PDFConverter.app",
		"tar -xzf combined.tar.gz",
		"chown -R 1000:1000 db logs",
		"ln -s ~/tool ~/.local/bin/tool",
		"gofmt -s -w .",
		"stylua --check src tests",
		"pkg-config --cflags opusedge",
		'read -r -p "Turn the paper stack and press ENTER to continue..."',
		"printf '%s\\n' hello",
		"cc -Isrc tests/test.c src/file.c -o /tmp/test",
		"gcc -std=c11 -O2 verify.c -o verify",
		"g++ -O2 main.cpp -o main",
		"clang -o app main.c",
		"swiftc -O main.swift -o main",
	])("%j does not", (command) => {
		expect(findRunCommands(shell(command))).toEqual([]);
	});

	it.each([
		"love .",
		"love game/",
		"love --console .",
		"love.exe .",
		"lovec .",
		"love flip30-1.8.0.love",
	])("%j starts a LÖVE game", (command) => {
		expect(findRunCommands(shell(command))).toEqual([command]);
	});

	it("a README of a LÖVE game that checks the version first shows love . as the way to start", () => {
		const blocks = [
			{ text: "love --version\n", lang: "bash" },
			{ text: "love .\n", lang: "bash" },
		];
		expect(findRunCommands(blocks)).toEqual(["love ."]);
	});

	it("a tool whose README reads an answer between its own commands keeps its own commands as the way to start", () => {
		// The shape of a PDF tool's README: a script's `read -r -p` line was the way to start it in a report.
		const text = [
			'read -r -p "Turn the paper stack and press ENTER to continue..."',
			"pdfmt scan adf front.pdf",
			"pdfmt scan adf back.pdf",
			"pdfmt merge all front.pdf back.pdf out.pdf",
		].join("\n");
		expect(findRunCommands(shell(text))).toEqual([
			"pdfmt scan adf front.pdf",
			"pdfmt scan adf back.pdf",
			"pdfmt merge all front.pdf back.pdf out.pdf",
		]);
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

	it.each([
		"bash",
		"sh",
		"zsh",
		"fish",
		"nu",
		"nushell",
		"ksh",
		"console",
		"shell-script",
		"powershell",
		"batchfile",
	])("reads a block labelled %s as commands", (lang) => {
		expect(findRunCommands([{ lang, text: "node app.js" }])).toEqual([
			"node app.js",
		]);
	});

	it("does not read a block labelled with a language of code", () => {
		for (const lang of ["python", "js", "json", "yaml", "toml", "rust"]) {
			expect(findRunCommands([{ lang, text: "node app.js" }])).toEqual([]);
		}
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

	describe("the project's own command, run again and again", () => {
		const tool = [
			'hcai chat "Write a haiku"',
			"hcai models list",
			'hcai image "a robot" --out robot.png',
			"hcai auth status",
		].join("\n");

		it("is taken when no line is a known way to start a project", () => {
			expect(findRunCommands(shell(tool))).toEqual([
				'hcai chat "Write a haiku"',
				"hcai models list",
				'hcai image "a robot" --out robot.png',
				"hcai auth status",
			]);
		});

		it("needs three lines that start with the same program", () => {
			expect(
				findRunCommands(shell('hcai chat "Hi"\nhcai models list')),
			).toEqual([]);
		});

		it("is not used when a known way to start a project is there", () => {
			expect(findRunCommands(shell(`node cli.js\n${tool}`))).toEqual([
				"node cli.js",
			]);
		});

		it("does not count lines that install, copy, fetch or change folder", () => {
			expect(
				findRunCommands(
					shell("npm link\nnpm link\nnpm link\ncd tool\ngit pull\ncp a b"),
				),
			).toEqual([]);
			expect(findRunCommands(shell("make\nmake\nmake"))).toEqual([]);
		});

		it("does not count the tools that test, lint or reach a machine, run again and again", () => {
			for (const program of ["pytest", "ruff", "mypy", "ssh", "kubectl"]) {
				expect(
					findRunCommands(
						shell(`${program} one\n${program} two\n${program} three`),
					),
					program,
				).toEqual([]);
			}
		});

		it("takes the program that comes most often, once each line, at most ten", () => {
			const lines = [
				"alpha one",
				"alpha two",
				"alpha three",
				...Array.from({ length: 12 }, (_, i) => `beta cmd${i}`),
				"beta cmd0",
			];
			const found = findRunCommands(shell(lines.join("\n")));
			expect(found).toHaveLength(10);
			expect(found.every((line) => line.startsWith("beta "))).toBe(true);
		});

		it("skips lines whose first word is a path, a variable or a symbol", () => {
			expect(
				findRunCommands(
					shell(
						"$HOME/x a\n$HOME/x b\n$HOME/x c\n--flag a\n--flag b\n--flag c",
					),
				),
			).toEqual([]);
		});

		it("reads shell blocks only, like the other finders", () => {
			expect(findRunCommands([{ lang: "json", text: tool }])).toEqual([]);
		});
	});
});

describe("findSetupCommands", () => {
	it.each([
		"npm install",
		"npm i",
		"npm ci",
		"pnpm install",
		"yarn",
		"yarn add left-pad",
		"bun install",
		"pip install -r requirements.txt",
		"pip3 install flask",
		"uv sync",
		"poetry install",
		"python -m venv .venv",
		"cargo build --release",
		"go build ./...",
		"bundle install",
		"composer install",
		"dotnet restore",
		"./gradlew build",
		"gradlew.bat build",
		".\\mvnw.cmd install",
		"nix develop",
		"nix-shell",
		"nix build .#tool",
		"terraform init",
		"tofu init -upgrade",
		"ansible-galaxy install -r requirements.yml",
		"ansible-galaxy role install example.role",
		"ansible-galaxy collection install community.general",
		"chezmoi init --apply example",
		"ninja -C build",
		"lake build",
		"claude mcp add --transport http tool http://localhost:8390/mcp",
		"codex mcp add tool --url https://x.example/mcp",
		"claude plugin install tool@marketplace",
		"copilot plugin marketplace add example/tool",
		"gemini extensions install https://github.com/example/tool",
		"helm install orchard oci://ghcr.io/example/charts/orchard",
		"scoop bucket add extras https://github.com/example/scoop-bucket",
		"nix profile add github:example/tool",
		"kubectl apply -f k8s/",
		"kubectl create namespace bot",
		"rye sync",
		"rye add django",
		"mvn package",
		"make",
		"cmake -B build",
		"git clone https://github.com/o/r.git",
		"sudo apt install ffmpeg",
		"brew install ffmpeg",
		"docker build -t app .",
		"docker compose up -d --build",
		"docker compose up",
		"docker-compose build",
		"podman compose up",
		"flutter pub get",
		"$ npm install",
		"git clone x && cd x && npm install",
		"composer require vendor/package",
		"composer global require vendor/package",
		"composer create-project vendor/app my-app",
		"cargo add tokio",
		"go mod download",
		"dotnet add package Newtonsoft.Json",
		"dotnet tool install -g mytool",
		"dart pub get",
		"dart pub global activate tool",
		"flutter pub add http",
		"mix deps.get",
		"stack install",
		"cabal build",
		"opam install dune",
		"luarocks install busted",
		"conda install numpy",
		"mamba env create -f environment.yml",
		"pipenv install",
		"pdm install",
		"uv tool install ruff",
		"deno install -A tool.ts",
		"deno add jsr:@std/path",
		"deno add --dev jsr:@std/testing",
		"corepack enable",
		"corepack prepare pnpm@9 --activate",
		"corepack pnpm install --frozen-lockfile",
		"corepack yarn install",
		"swift build",
		"zig build",
		"zig fetch --save https://example.org/lib/archive/v1.0.0.tar.gz",
		"sbt compile",
		"nimble install",
		"py -m pip install requests",
		"py -m venv .venv",
		"py -3.12 -m venv .venv",
		"py -3 -m pip install -r requirements.txt",
		'& ".\\.venv\\Scripts\\python.exe" -m pip install -r requirements.txt',
		"source venv/bin/activate",
		". .venv/bin/activate",
		".venv\\Scripts\\activate",
		"venv\\Scripts\\activate.bat",
		".\\.venv\\Scripts\\Activate.ps1",
		"conda activate myenv",
		".venv\\Scripts\\python -m venv .venv",
		".venv\\Scripts\\python -m pip install -r requirements.txt",
		".venv/bin/pip install -r requirements.txt",
		"venv/bin/python -m pip install -e .",
		"C:\\Python312\\python.exe -m pip install tool",
		"py setup.py install",
		"nimble build",
		"nimble setup",
		"nim c --path:src --out:build/app app.nim",
		"nim cpp -d:release app.nim",
		"dune build",
		"dune install",
		"dub build",
		"dub fetch vibe-d",
		"shards install",
		"crystal build src/app.cr --release",
		"gleam build",
		"gleam add qrkit@0",
		"gleam add --dev metamon@0",
		"lein uberjar",
		"lein deps",
		"elm make src/Main.elm",
		"raco pkg install",
		"odin build .",
		"julia --project -e 'using Pkg; Pkg.instantiate()'",
		"Rscript -e 'install.packages(\"shiny\")'",
		"cpanm Mojolicious",
		"python setup.py install",
		"bin/setup",
		"just init",
		"task install",
		"mise install",
		"mise run bootstrap",
		"mise run setup",
		"sudo snap install tool",
		"flatpak install flathub org.example.App",
		"sudo pacman -S git",
		"yay -S tool-bin",
		"scoop install tool",
		"sudo dpkg -i tool.deb",
		"docker pull me/app",
		"nix profile install nixpkgs#hello",
		"cargo binstall tool",
		"Install-Package Newtonsoft.Json",
		"install-package Newtonsoft.Json -Version 13.0.1",
		"curl -fsSL https://example.com/install.sh | sh",
		"curl -sSf https://example.com/install | sudo bash",
		"wget -qO- https://example.com/install.sh | bash",
		'bash -c "$(curl -fsSL https://example.com/install.sh)"',
		"bash -o pipefail -c 'curl -fsSL https://example.com/install.sh | bash -s -- --launch'",
		"irm https://example.com/install.ps1 | iex",
		"iwr -useb https://example.com/install.ps1 | iex",
		"iex (irm https://example.com/install.ps1)",
	])("%j sets the project up", (command) => {
		expect(findSetupCommands(shell(command))).toHaveLength(1);
	});

	it.each([
		"composer require vendor/package",
		"cargo add tokio",
		"dotnet add package Newtonsoft.Json",
		"python setup.py install",
		"dart pub get",
		"swift build",
	])("%j is not a way to run the project", (command) => {
		expect(findRunCommands(shell(command))).toEqual([]);
	});

	it.each([
		"npm start",
		"python app.py",
		"cd project",
		"echo hello",
		"# npm install",
		"docker run -p 8080:80 me/app",
		"docker compose down",
		"docker compose logs -f",
		"curl https://api.example.com/items",
		"curl -X POST https://api.example.com/items -d '{}'",
		"curl -s https://api.example.com/items | jq .",
		"wget https://example.com/cat.png",
		"irm https://api.example.com/items",
		'& ".\\.venv\\Scripts\\python.exe" -m streamlit run app.py',
		"activate the venv first",
		"",
	])("%j does not set the project up", (command) => {
		expect(findSetupCommands(shell(command))).toEqual([]);
	});

	it("reads shell blocks and blocks with no language, and skips other languages", () => {
		const blocks = [
			{ lang: "python", text: "pip install flask" },
			{ lang: "bash", text: "npm install" },
			{ text: "yarn" },
		];
		expect(findSetupCommands(blocks)).toEqual(["npm install", "yarn"]);
	});

	it("keeps at most ten lines, without repeats", () => {
		const lines = Array.from({ length: 14 }, (_, i) => `pip install pkg${i}`);
		const found = findSetupCommands(shell([...lines, lines[0]].join("\n")));
		expect(found).toHaveLength(10);
	});
});

describe("findDependencyLines", () => {
	// Every line is hand-made (synthetic), in the shape of how a library says to add it.
	it.each([
		['implementation("org.example:lib-core:$VERSION")', "kotlin"],
		['implementation "org.example:lib-core:$VERSION"', "groovy"],
		["testImplementation 'junit:junit:4.13'", "gradle"],
		["modImplementation 'work.example.mods:lib:1.1.3+1.20.6'", "groovy"],
		['modApi("work.example.mods:lib:1.1.3")', "kotlin"],
		["include 'work.example.mods:lib:1.1.3'", "groovy"],
		['developmentOnly "net.example:lib:2.0"', "groovy"],
		["<dependency>", "xml"],
		['<PackageReference Include="Lib" Version="1.0.0" />', "xml"],
		['libraryDependencies += "org.example" %% "lib" % "1.0.0"', "scala"],
		['addSbtPlugin("org.example" % "sbt-lib" % "1.0")', "scala"],
		["//> using dep org.example::lib:1.0.0", "scala"],
		['ivy"org.example::lib:1.0.0"', "scala"],
		['[org.example/lib "1.0.0"]', "clojure"],
		['org.example/lib {:mvn/version "1.0.0"}', "clojure"],
		['Pkg.add("Lib")', "julia"],
		["pkg> add Lib", "julia"],
		['install.packages("lib")', "r"],
		['remotes::install_github("me/lib")', "r"],
		["build-depends: base, lib", "cabal"],
		['.package(url: "https://github.com/me/lib", from: "1.0.0")', "swift"],
		['{:lib, "~> 1.0"}', "elixir"],
		['gem "lib"', "ruby"],
		['const lib = b.dependency("lib", .{});', "zig"],
		['b.dependency("lib", .{ .target = target })', "zig"],
	])("%j in a %s block adds a dependency", (line, lang) => {
		expect(findDependencyLines([{ lang, text: `  ${line}\n` }])).toEqual([
			line,
		]);
	});

	it("reads a block of any language, and keeps at most ten lines, without repeats", () => {
		const lines = Array.from({ length: 12 }, (_, i) => `gem "lib${i}"`);
		const found = findDependencyLines([
			{ lang: "ruby", text: lines.join("\n") },
			{ text: lines[0] ?? "" },
		]);
		expect(found).toHaveLength(10);
	});

	it.each([
		'implementation("x")',
		'modImplementation("x")',
		"include 'file.txt'",
		"implementation",
		"val implementation = Impl()",
		"<dependencies>",
		'gem install "lib"',
		"const dep = b.dependency(name, .{});",
		'print("Pkg.add")',
		"{:ok, value}",
		'console.log("build-depends: none")',
		"",
	])("%j is ordinary code, not a dependency", (line) => {
		expect(findDependencyLines([{ lang: "kotlin", text: line }])).toEqual([]);
	});
});

describe("a block labelled as something else whose lines have a shell prompt", () => {
	const session = {
		lang: "md",
		text: "# Clone the repository\n$ git clone https://github.com/o/r.git\n$ cd r\n\n# Install dependencies\n$ bun install\n\n# Run the bot\n$ bun run src/index.ts\n",
	};

	it("is read as commands", () => {
		expect(findSetupCommands([session])).toEqual([
			"git clone https://github.com/o/r.git",
			"bun install",
		]);
		expect(findRunCommands([session])).toEqual(["bun run src/index.ts"]);
		expect(shellCommandLines([session])).toEqual([
			"git clone https://github.com/o/r.git",
			"cd r",
			"bun install",
			"bun run src/index.ts",
		]);
	});

	it.each([
		["php", "$x = 1;\n$y = foo($x);\n"],
		["js", "$(document).ready(start);\n"],
		["json", '{ "dollar": "$ 5" }\n'],
		["md", "# Prices\nOne costs $5.\n"],
	])(
		"is not read when it is %s code or text with a dollar sign",
		(lang, text) => {
			expect(shellCommandLines([{ lang, text }])).toEqual([]);
		},
	);
});

describe("shellCommandLines", () => {
	it("lists the command lines of shell blocks and blocks with no language, prompts and comments removed", () => {
		const blocks = [
			{ lang: "bash", text: "# install\n$ npm install\n\nnpm start" },
			{ text: "make" },
		];
		expect(shellCommandLines(blocks)).toEqual([
			"npm install",
			"npm start",
			"make",
		]);
	});

	it("leaves out code in other languages", () => {
		const blocks = [
			{ lang: "tsx", text: "import x from 'y'\nrender(<App />)" },
			{ lang: "json", text: '{ "a": 1 }' },
			{ lang: "bash", text: "npm test" },
		];
		expect(shellCommandLines(blocks)).toEqual(["npm test"]);
	});

	it("keeps every line, repeats included, unlike the finders", () => {
		expect(shellCommandLines(shell("npm start\nnpm start"))).toEqual([
			"npm start",
			"npm start",
		]);
	});
});

describe("namedCommands", () => {
	it("finds the lines that start with a name, flags or not, prompts and paths aside", () => {
		expect(
			namedCommands(
				shell("$ mytool init\n./mytool build --fast\nnpm start\nMyTool serve"),
				["mytool"],
			),
		).toEqual(["mytool init", "./mytool build --fast", "MyTool serve"]);
	});

	it("takes a name whatever its case, dashes, dots and underscores", () => {
		expect(namedCommands(shell("ctf_party x"), ["ctf-party"])).toEqual([
			"ctf_party x",
		]);
		expect(namedCommands(shell("my.tool x"), ["MyTool"])).toEqual([
			"my.tool x",
		]);
	});

	it("skips a comment and the blocks of other languages, and reads past a setting before the program", () => {
		expect(namedCommands(shell("DEBUG=1 mytool run"), ["mytool"])).toEqual([
			"DEBUG=1 mytool run",
		]);
		expect(namedCommands(shell("# mytool run"), ["mytool"])).toEqual([]);
		expect(namedCommands(shell("mytool run", "python"), ["mytool"])).toEqual(
			[],
		);
	});

	it("leaves out a folder named in a drawing of the files", () => {
		expect(
			namedCommands(
				shell("mytool/\n├── src/\n│   └── main.js\n└── index.html"),
				["mytool"],
			),
		).toEqual([]);
		expect(namedCommands(shell("mytool\\\nmytool/src"), ["mytool"])).toEqual(
			[],
		);
	});

	it("needs a name of three letters, and does not match a longer word", () => {
		expect(namedCommands(shell("ab run"), ["ab", ""])).toEqual([]);
		expect(namedCommands(shell("mytools run"), ["mytool"])).toEqual([]);
	});

	it("keeps at most ten lines, without repeats", () => {
		const lines = Array.from({ length: 14 }, (_, i) => `mytool run ${i}`);
		expect(
			namedCommands(shell([...lines, lines[0]].join("\n")), ["mytool"]),
		).toHaveLength(10);
	});
});

describe("usageExamples", () => {
	it("keeps the blocks in a programming language", () => {
		const blocks = [
			{ lang: "ruby", text: "Tool.new" },
			{ lang: "JS", text: "tool()" },
			{ lang: "tsx", text: "<Tool />" },
		];
		expect(usageExamples(blocks)).toEqual(blocks);
	});

	it("leaves out shell commands, data, settings and blocks with no language", () => {
		expect(
			usageExamples([
				{ lang: "bash", text: "npm i" },
				{ lang: "json", text: "{}" },
				{ lang: "yaml", text: "a: 1" },
				{ lang: "Dockerfile", text: "FROM x" },
				{ lang: "diff", text: "-a\n+b" },
				{ text: "Tool.new" },
			]),
		).toEqual([]);
	});
});
