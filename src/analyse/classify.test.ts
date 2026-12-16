import { describe, expect, it } from "vitest";
import type { UrlIds, UrlKind } from "../model/url.ts";
import { classifyUrl } from "./classify.ts";

type Case = [
	input: string,
	kind: UrlKind,
	service: string | undefined,
	ids: UrlIds,
];

function check(cases: Case[]) {
	it.each(cases)("%s", (input, kind, service, ids) => {
		const found = classifyUrl(input);
		expect({
			kind: found.kind,
			service: found.service,
			ids: found.ids,
		}).toEqual({
			kind,
			service,
			ids,
		});
	});
}

describe("classifyUrl: GitHub", () => {
	check([
		[
			"https://github.com/octocat/Hello-World",
			"repo",
			"github-repo",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/",
			"repo",
			"github-repo",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://www.github.com/octocat/Hello-World.git",
			"repo",
			"github-repo",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/issues/3",
			"repo",
			"github-repo",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/tree/main",
			"repo",
			"github-tree",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/blob/main/README.md",
			"repo",
			"github-blob",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/pull/42",
			"repo",
			"github-pull",
			{ owner: "octocat", repo: "Hello-World", pull: "42" },
		],
		[
			"https://github.com/octocat/Hello-World/pull/abc",
			"repo",
			"github-repo",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/releases",
			"release",
			"github-releases",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/releases/",
			"release",
			"github-releases",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/releases/latest",
			"release",
			"github-latest-release",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/releases/tag/v1.0.0",
			"release",
			"github-release-tag",
			{ owner: "octocat", repo: "Hello-World", tag: "v1.0.0" },
		],
		[
			"https://github.com/octocat/Hello-World/releases/tag/feature%2Fx",
			"release",
			"github-release-tag",
			{ owner: "octocat", repo: "Hello-World", tag: "feature/x" },
		],
		[
			"https://github.com/octocat/Hello-World/releases/download/v1.0.0/app-setup.exe",
			"release",
			"github-release-asset",
			{
				owner: "octocat",
				repo: "Hello-World",
				tag: "v1.0.0",
				file: "app-setup.exe",
			},
		],
		[
			"https://github.com/octocat/Hello-World/releases/download/v1.0.0/source.zip",
			"release",
			"github-release-asset",
			{
				owner: "octocat",
				repo: "Hello-World",
				tag: "v1.0.0",
				file: "source.zip",
			},
		],
		[
			"https://github.com/octocat/Hello-World/archive/refs/heads/main.zip",
			"unknown",
			"github-archive",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat/Hello-World/zipball/main",
			"unknown",
			"github-archive",
			{ owner: "octocat", repo: "Hello-World" },
		],
		[
			"https://github.com/octocat",
			"unknown",
			"github-profile",
			{ owner: "octocat" },
		],
		["https://github.com", "unknown", "github", {}],
		["https://github.com/orgs/someteam", "unknown", "github", {}],
		["https://github.com/marketplace/actions/x", "unknown", "github", {}],
		["https://gist.github.com/octocat/abc123", "unknown", "github-gist", {}],
		[
			"https://raw.githubusercontent.com/octocat/Hello-World/main/README.md",
			"unknown",
			"github-raw",
			{},
		],
		[
			"https://codeload.github.com/octocat/Hello-World/zip/main",
			"unknown",
			"github-archive",
			{},
		],
		[
			"https://github.com/octocat/Hello-World/blob/main/demo.mp4",
			"video",
			"video-file",
			{ extension: "mp4" },
		],
		[
			"https://raw.githubusercontent.com/octocat/Hello-World/main/demo.webm",
			"video",
			"video-file",
			{ extension: "webm" },
		],
		[
			"https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc",
			"video",
			"github-attachment",
			{ videoId: "12345678-1234-1234-1234-123456789abc" },
		],
		[
			"https://someone.github.io/thing/",
			"hosted",
			"github-pages",
			{ owner: "someone", repo: "thing" },
		],
		[
			"https://someone.github.io",
			"hosted",
			"github-pages",
			{ owner: "someone" },
		],
		[
			"https://someone.github.io/thing/play.html",
			"hosted",
			"github-pages",
			{ owner: "someone", repo: "thing" },
		],
		[
			"https://github.com/someone/repo/pkgs/container/thing",
			"store",
			"ghcr",
			{ namespace: "someone", repo: "repo", name: "thing" },
		],
		[
			"https://github.com/users/someone/packages/container/package/thing",
			"store",
			"ghcr",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://github.com/orgs/someteam/packages/container/package/thing",
			"store",
			"ghcr",
			{ namespace: "someteam", name: "thing" },
		],
	]);
});

describe("classifyUrl: other code hosts", () => {
	check([
		[
			"https://gitlab.com/group/project",
			"repo",
			"gitlab",
			{ owner: "group", repo: "project" },
		],
		[
			"https://gitlab.com/group/sub/project/-/tree/main",
			"repo",
			"gitlab",
			{ owner: "group/sub", repo: "project" },
		],
		[
			"https://gitlab.com/group/project/-/releases",
			"release",
			"gitlab-releases",
			{ owner: "group", repo: "project" },
		],
		[
			"https://gitlab.com/group/sub/project/-/releases/v1.0",
			"release",
			"gitlab-release-tag",
			{ owner: "group/sub", repo: "project", tag: "v1.0" },
		],
		[
			"https://gitlab.com/group/project/-/releases/permalink/latest",
			"release",
			"gitlab-latest-release",
			{ owner: "group", repo: "project" },
		],
		[
			"https://codeberg.org/someone/thing/releases",
			"release",
			"codeberg-releases",
			{ owner: "someone", repo: "thing" },
		],
		[
			"https://codeberg.org/someone/thing/releases/tag/v1.0",
			"release",
			"codeberg-release-tag",
			{ owner: "someone", repo: "thing", tag: "v1.0" },
		],
		[
			"https://codeberg.org/someone/thing/releases/latest",
			"release",
			"codeberg-latest-release",
			{ owner: "someone", repo: "thing" },
		],
		[
			"https://codeberg.org/someone/thing/releases/download/v1.0/thing.zip",
			"release",
			"codeberg-release-asset",
			{ owner: "someone", repo: "thing", tag: "v1.0", file: "thing.zip" },
		],
		["https://gitlab.com/group", "unknown", "repository-host", {}],
		[
			"https://bitbucket.org/team/repo",
			"repo",
			"bitbucket",
			{ owner: "team", repo: "repo" },
		],
		[
			"https://codeberg.org/someone/thing",
			"repo",
			"codeberg",
			{ owner: "someone", repo: "thing" },
		],
		[
			"https://git.sr.ht/~someone/thing",
			"repo",
			"sourcehut",
			{ owner: "~someone", repo: "thing" },
		],
		[
			"https://gitea.com/someone/thing",
			"repo",
			"other",
			{ owner: "someone", repo: "thing" },
		],
	]);
});

describe("classifyUrl: hosted sites", () => {
	check([
		["https://example.com", "hosted", undefined, {}],
		["https://example.com/some/page?x=1#y", "hosted", undefined, {}],
		["https://my-app.vercel.app/", "hosted", undefined, {}],
		["https://my-app.onrender.com", "hosted", undefined, {}],
		["https://my-app.streamlit.app", "hosted", undefined, {}],
		["https://someone.hackclub.app", "hosted", undefined, {}],
		["https://sprig.hackclub.com/editor?id=1", "hosted", undefined, {}],
		["http://localhost:3000", "hosted", undefined, {}],
		["http://192.168.1.10:8080/app", "hosted", undefined, {}],
		[
			"https://someone.itch.io/thing",
			"hosted",
			"itch",
			{ creator: "someone", game: "thing" },
		],
		["https://someone.itch.io", "hosted", "itch", { creator: "someone" }],
		[
			"https://www.figma.com/proto/AbCdEf/Some-App",
			"hosted",
			"figma-prototype",
			{ slug: "AbCdEf" },
		],
		[
			"https://www.figma.com/board/AbCdEf/Some-Board",
			"hosted",
			"figma-prototype",
			{ slug: "AbCdEf" },
		],
		["https://www.npmjs.com/~someone", "hosted", undefined, {}],
		["https://docs.rs/serde", "hosted", undefined, {}],
	]);
});

describe("classifyUrl: notebooks", () => {
	check([
		[
			"https://colab.research.google.com/drive/abc",
			"notebook",
			"google-colab",
			{},
		],
		["https://colab.google/", "notebook", "google-colab", {}],
		["https://mybinder.org/v2/gh/a/b/HEAD", "notebook", "binder", {}],
		["https://gesis.mybinder.org/binder/x", "notebook", "binder", {}],
		["https://try.jupyter.org/", "notebook", "jupyter", {}],
		["https://jupyter.org/try", "notebook", "jupyter", {}],
		["https://jupyter.org/", "hosted", undefined, {}],
		[
			"https://nbviewer.org/github/a/b/blob/main/x.ipynb",
			"notebook",
			"nbviewer",
			{},
		],
		[
			"https://www.kaggle.com/code/someone/nb",
			"notebook",
			"kaggle-notebook",
			{},
		],
		["https://www.kaggle.com/datasets/someone/data", "hosted", undefined, {}],
		["https://deepnote.com/@someone/nb", "notebook", "deepnote", {}],
		["https://datalore.jetbrains.com/notebook/abc", "notebook", "datalore", {}],
		["https://observablehq.com/@someone/nb", "notebook", "observable", {}],
	]);
});

describe("classifyUrl: file shares and attachments", () => {
	check([
		["https://drive.google.com/file/d/abc/view", "unknown", "google-drive", {}],
		[
			"https://drive.google.com/drive/folders/abc",
			"unknown",
			"google-drive",
			{},
		],
		["https://docs.google.com/document/d/abc", "unknown", "google-docs", {}],
		["https://www.dropbox.com/s/abc/file", "unknown", "dropbox", {}],
		["https://onedrive.live.com/?id=1", "unknown", "onedrive", {}],
		["https://1drv.ms/u/s!abc", "unknown", "onedrive", {}],
		["https://someone-my.sharepoint.com/:v:/g/abc", "unknown", "onedrive", {}],
		["https://www.notion.so/Page-abc", "unknown", "notion", {}],
		["https://my.notion.site/Page-abc", "unknown", "notion", {}],
		["https://mega.nz/file/abc", "unknown", "mega", {}],
		["https://app.box.com/s/abc", "unknown", "box", {}],
		[
			"https://cdn.discordapp.com/attachments/1/2/file.txt",
			"unknown",
			"discord-file",
			{},
		],
		[
			"https://files.slack.com/files-pri/T1-F1/file.txt",
			"unknown",
			"slack-file",
			{},
		],
	]);
});

describe("classifyUrl: video", () => {
	check([
		[
			"https://www.youtube.com/watch?v=dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://m.youtube.com/watch?v=dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://www.youtube.com/shorts/abcdefghijk",
			"video",
			"youtube",
			{ videoId: "abcdefghijk" },
		],
		[
			"https://www.youtube.com/embed/dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://www.youtube.com/live/dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://youtu.be/dQw4w9WgXcQ",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		[
			"https://youtu.be/dQw4w9WgXcQ?t=5",
			"video",
			"youtube",
			{ videoId: "dQw4w9WgXcQ" },
		],
		["https://www.youtube.com/@someone", "unknown", "youtube", {}],
		["https://www.youtube.com/watch", "unknown", "youtube", {}],
		["https://www.youtube.com/playlist?list=PL123", "unknown", "youtube", {}],
		["https://vimeo.com/76979871", "video", "vimeo", { videoId: "76979871" }],
		[
			"https://vimeo.com/76979871/abcdef1234",
			"video",
			"vimeo",
			{ videoId: "76979871" },
		],
		[
			"https://vimeo.com/channels/staffpicks/76979871",
			"video",
			"vimeo",
			{ videoId: "76979871" },
		],
		[
			"https://player.vimeo.com/video/76979871",
			"video",
			"vimeo",
			{ videoId: "76979871" },
		],
		["https://vimeo.com/someone", "unknown", "vimeo", {}],
		[
			"https://www.loom.com/share/0123456789abcdef0123456789abcdef",
			"video",
			"loom",
			{ videoId: "0123456789abcdef0123456789abcdef" },
		],
		[
			"https://www.loom.com/embed/0123456789abcdef",
			"video",
			"loom",
			{ videoId: "0123456789abcdef" },
		],
		["https://www.loom.com/looms/videos", "unknown", "loom", {}],
		[
			"https://streamable.com/abc123",
			"video",
			"streamable",
			{ videoId: "abc123" },
		],
		[
			"https://streamable.com/e/abc123",
			"video",
			"streamable",
			{ videoId: "abc123" },
		],
		[
			"https://example.com/demo.mp4",
			"video",
			"video-file",
			{ extension: "mp4" },
		],
		[
			"https://example.com/demo.MP4?x=1",
			"video",
			"video-file",
			{ extension: "mp4" },
		],
		[
			"https://example.com/demo.webm",
			"video",
			"video-file",
			{ extension: "webm" },
		],
		[
			"https://example.com/demo.mov",
			"video",
			"video-file",
			{ extension: "mov" },
		],
		[
			"https://example.com/demo.m4v",
			"video",
			"video-file",
			{ extension: "m4v" },
		],
		[
			"https://example.com/demo.avi",
			"video",
			"video-file",
			{ extension: "avi" },
		],
		[
			"https://example.com/demo.wmv",
			"video",
			"video-file",
			{ extension: "wmv" },
		],
		[
			"https://example.com/demo.mkv",
			"video",
			"video-file",
			{ extension: "mkv" },
		],
		[
			"https://example.com/demo.flv",
			"video",
			"video-file",
			{ extension: "flv" },
		],
		[
			"https://example.com/demo.mpg",
			"video",
			"video-file",
			{ extension: "mpg" },
		],
		[
			"https://example.com/demo.3gp",
			"video",
			"video-file",
			{ extension: "3gp" },
		],
		[
			"https://cdn.hackclub-assets.com/files/abc/demo.mp4",
			"video",
			"video-file",
			{ extension: "mp4" },
		],
		[
			"https://cdn.discordapp.com/attachments/1/2/demo.mp4",
			"video",
			"video-file",
			{ extension: "mp4" },
		],
		[
			"https://www.dropbox.com/s/abc/demo.mov?dl=0",
			"video",
			"video-file",
			{ extension: "mov" },
		],
		["https://example.com/demo.mp4.html", "hosted", undefined, {}],
		["https://example.com/game.zip", "hosted", undefined, {}],
	]);
});

describe("classifyUrl: packages", () => {
	check([
		[
			"https://www.npmjs.com/package/left-pad",
			"package",
			"npm",
			{ name: "left-pad" },
		],
		[
			"https://npmjs.com/package/left-pad/v/1.0.0",
			"package",
			"npm",
			{ name: "left-pad" },
		],
		[
			"https://www.npmjs.com/package/@scope/pkg",
			"package",
			"npm",
			{ name: "@scope/pkg" },
		],
		[
			"https://www.npmjs.com/package/@scope/pkg/v/1.2.3",
			"package",
			"npm",
			{ name: "@scope/pkg" },
		],
		[
			"https://www.npmjs.com/package/@scope%2Fpkg",
			"package",
			"npm",
			{ name: "@scope/pkg" },
		],
		[
			"https://pypi.org/project/requests/",
			"package",
			"pypi",
			{ name: "requests" },
		],
		[
			"https://pypi.org/project/requests/2.0.0/",
			"package",
			"pypi",
			{ name: "requests" },
		],
		[
			"https://pypi.python.org/pypi/requests",
			"package",
			"pypi",
			{ name: "requests" },
		],
		["https://crates.io/crates/serde", "package", "crates", { name: "serde" }],
		[
			"https://crates.io/crates/serde/1.0.0",
			"package",
			"crates",
			{ name: "serde" },
		],
		[
			"https://rubygems.org/gems/rails",
			"package",
			"rubygems",
			{ name: "rails" },
		],
		[
			"https://www.nuget.org/packages/Newtonsoft.Json",
			"package",
			"nuget",
			{ name: "Newtonsoft.Json" },
		],
		[
			"https://pkg.go.dev/github.com/spf13/cobra",
			"package",
			"go",
			{ name: "github.com/spf13/cobra" },
		],
		[
			"https://pkg.go.dev/github.com/spf13/cobra@v1.8.0",
			"package",
			"go",
			{ name: "github.com/spf13/cobra" },
		],
		[
			"https://central.sonatype.com/artifact/org.apache.commons/commons-lang3",
			"package",
			"maven",
			{ namespace: "org.apache.commons", name: "commons-lang3" },
		],
		[
			"https://search.maven.org/artifact/com.google.guava/guava",
			"package",
			"maven",
			{ namespace: "com.google.guava", name: "guava" },
		],
		[
			"https://mvnrepository.com/artifact/com.google.guava/guava",
			"package",
			"maven",
			{ namespace: "com.google.guava", name: "guava" },
		],
		[
			"https://formulae.brew.sh/formula/wget",
			"package",
			"homebrew",
			{ name: "wget" },
		],
		[
			"https://aur.archlinux.org/packages/yay",
			"package",
			"aur",
			{ name: "yay" },
		],
		["https://pub.dev/packages/http", "package", "pub", { name: "http" }],
		[
			"https://packagist.org/packages/laravel/framework",
			"package",
			"packagist",
			{ namespace: "laravel", name: "framework" },
		],
		["https://hex.pm/packages/phoenix", "package", "hex", { name: "phoenix" }],
		["https://jsr.io/@std/path", "package", "jsr", { name: "@std/path" }],
		[
			"https://hackage.haskell.org/package/aeson-2.2.0.0",
			"package",
			"hackage",
			{ name: "aeson-2.2.0.0" },
		],
		["https://clojars.org/ring", "package", "clojars", { name: "ring" }],
		[
			"https://clojars.org/org.clojure/core.async",
			"package",
			"clojars",
			{ namespace: "org.clojure", name: "core.async" },
		],
		[
			"https://juliahub.com/ui/Packages/General/Plots",
			"package",
			"juliahub",
			{ name: "Plots" },
		],
		[
			"https://cran.r-project.org/web/packages/ggplot2/index.html",
			"package",
			"cran",
			{ name: "ggplot2" },
		],
		[
			"https://cran.r-project.org/package=ggplot2",
			"package",
			"cran",
			{ name: "ggplot2" },
		],
		[
			"https://metacpan.org/pod/Mojolicious",
			"package",
			"metacpan",
			{ name: "Mojolicious" },
		],
		[
			"https://luarocks.org/modules/luarocks/busted",
			"package",
			"luarocks",
			{ namespace: "luarocks", name: "busted" },
		],
		["https://ocaml.org/p/lwt/latest", "package", "ocaml", { name: "lwt" }],
		[
			"https://swiftpackageindex.com/vapor/vapor",
			"package",
			"swift-package-index",
			{ namespace: "vapor", name: "vapor" },
		],
		[
			"https://cocoapods.org/pods/Alamofire",
			"package",
			"cocoapods",
			{ name: "Alamofire" },
		],
		[
			"https://package.elm-lang.org/packages/elm/core/latest/",
			"package",
			"elm",
			{ namespace: "elm", name: "core" },
		],
		[
			"https://nimble.directory/pkg/jester",
			"package",
			"nimble",
			{ name: "jester" },
		],
		[
			"https://anaconda.org/conda-forge/numpy",
			"package",
			"conda",
			{ namespace: "conda-forge", name: "numpy" },
		],
		[
			"https://docs.arduino.cc/libraries/arduinojson/",
			"package",
			"arduino-libraries",
			{ name: "arduinojson" },
		],
		[
			"https://www.arduino.cc/reference/en/libraries/arduinojson/",
			"package",
			"arduino-libraries",
			{ name: "arduinojson" },
		],
		[
			"https://registry.platformio.org/libraries/bblanchon/ArduinoJson",
			"package",
			"platformio",
			{ namespace: "bblanchon", name: "ArduinoJson" },
		],
	]);

	it.each([
		"https://clojars.org/",
		"https://clojars.org/search?q=ring",
		"https://clojars.org/login",
		"https://swiftpackageindex.com/",
		"https://swiftpackageindex.com/search?query=vapor",
		"https://swiftpackageindex.com/docs/faq",
		"https://hackage.haskell.org/",
		"https://hackage.haskell.org/packages/",
		"https://cran.r-project.org/",
		"https://metacpan.org/",
		"https://juliahub.com/",
		"https://docs.arduino.cc/libraries/",
		"https://docs.arduino.cc/hardware/uno-rev3/",
		"https://www.arduino.cc/reference/en/language/functions/",
		"https://registry.platformio.org/search?q=json",
		"https://registry.platformio.org/platforms/platformio/espressif32",
	])("%s is not the page of a package", (url) => {
		expect(classifyUrl(url).kind).not.toBe("package");
	});
});

describe("classifyUrl: extension stores", () => {
	check([
		[
			"https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh",
			"store",
			"chrome-web-store",
			{
				slug: "ublock-origin-lite",
				extensionId: "ddkjiahejlhfcafbddmgiahcphecmpfh",
			},
		],
		[
			"https://chromewebstore.google.com/detail/ddkjiahejlhfcafbddmgiahcphecmpfh",
			"store",
			"chrome-web-store",
			{ extensionId: "ddkjiahejlhfcafbddmgiahcphecmpfh" },
		],
		[
			"https://chromewebstore.google.com/detail/foo/ddkjiahejlhfcafbddmgiahcphecmpfh/reviews",
			"store",
			"chrome-web-store",
			{ slug: "foo", extensionId: "ddkjiahejlhfcafbddmgiahcphecmpfh" },
		],
		[
			"https://chromewebstore.google.com/detail/foo/not-an-id",
			"store",
			"chrome-web-store",
			{ slug: "foo", extensionId: "not-an-id" },
		],
		[
			"https://chrome.google.com/webstore/detail/google-translate/aapbdbdomjkkjkaonfhkkikfgjllcleb",
			"store",
			"chrome-web-store",
			{
				slug: "google-translate",
				extensionId: "aapbdbdomjkkjkaonfhkkikfgjllcleb",
			},
		],
		[
			"https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/",
			"store",
			"firefox-addons",
			{ slug: "ublock-origin" },
		],
		[
			"https://addons.mozilla.org/firefox/addon/ublock-origin",
			"store",
			"firefox-addons",
			{ slug: "ublock-origin" },
		],
		[
			"https://addons.mozilla.org/de/firefox/addon/ublock-origin/reviews/",
			"store",
			"firefox-addons",
			{ slug: "ublock-origin" },
		],
		[
			"https://addons.mozilla.org/en-US/android/addon/ublock-origin/",
			"store",
			"firefox-addons",
			{ slug: "ublock-origin" },
		],
		["https://addons.mozilla.org/en-US/firefox/", "hosted", undefined, {}],
		[
			"https://microsoftedge.microsoft.com/addons/detail/ublock-origin/odfafepnkmbhccpbejgmiehpchacaeak",
			"store",
			"edge-addons",
			{
				slug: "ublock-origin",
				extensionId: "odfafepnkmbhccpbejgmiehpchacaeak",
			},
		],
	]);
});

describe("classifyUrl: app stores and test releases", () => {
	check([
		[
			"https://play.google.com/store/apps/details?id=com.example.app",
			"store",
			"play-store",
			{ packageId: "com.example.app" },
		],
		[
			"https://play.google.com/store/apps/details?id=com.example.app&hl=en",
			"store",
			"play-store",
			{ packageId: "com.example.app" },
		],
		["https://play.google.com/store/apps/details", "hosted", undefined, {}],
		["https://play.google.com/store/apps/dev?id=123", "hosted", undefined, {}],
		[
			"https://play.google.com/apps/testing/com.example.app",
			"test-release",
			"play-testing",
			{ packageId: "com.example.app" },
		],
		[
			"https://apps.apple.com/us/app/some-app/id1234567890",
			"store",
			"app-store",
			{ appId: "1234567890" },
		],
		[
			"https://apps.apple.com/app/id1234567890",
			"store",
			"app-store",
			{ appId: "1234567890" },
		],
		[
			"https://apps.apple.com/us/app/idiot-game/id1234567890?mt=8",
			"store",
			"app-store",
			{ appId: "1234567890" },
		],
		[
			"https://itunes.apple.com/us/app/some-app/id1234567890",
			"store",
			"app-store",
			{ appId: "1234567890" },
		],
		["https://apps.apple.com/us/app/some-app", "hosted", undefined, {}],
		[
			"https://testflight.apple.com/join/AbCd1234",
			"test-release",
			"testflight",
			{ code: "AbCd1234" },
		],
		[
			"https://apps.microsoft.com/detail/9nblggh4nns1",
			"store",
			"microsoft-store",
			{ appId: "9nblggh4nns1" },
		],
		[
			"https://apps.microsoft.com/store/detail/some-app/9NBLGGH4NNS1",
			"store",
			"microsoft-store",
			{ appId: "9NBLGGH4NNS1" },
		],
		[
			"https://www.microsoft.com/store/apps/9NBLGGH4NNS1",
			"store",
			"microsoft-store",
			{ appId: "9NBLGGH4NNS1" },
		],
		[
			"https://www.microsoft.com/en-us/p/some-app/9nblggh4nns1",
			"store",
			"microsoft-store",
			{ appId: "9nblggh4nns1" },
		],
		[
			"https://flathub.org/apps/org.gimp.GIMP",
			"store",
			"flathub",
			{ appId: "org.gimp.GIMP" },
		],
		[
			"https://flathub.org/en/apps/org.gimp.GIMP",
			"store",
			"flathub",
			{ appId: "org.gimp.GIMP" },
		],
		["https://snapcraft.io/spotify", "store", "snap", { name: "spotify" }],
		["https://snapcraft.io/store", "hosted", undefined, {}],
		[
			"https://packages.debian.org/bookworm/curl",
			"store",
			"apt",
			{ name: "curl" },
		],
		[
			"https://packages.ubuntu.com/jammy/curl",
			"store",
			"apt",
			{ name: "curl" },
		],
		[
			"https://formulae.brew.sh/cask/firefox",
			"store",
			"homebrew-cask",
			{ name: "firefox" },
		],
		[
			"https://www.roblox.com/games/1818/Classic-Crossroads",
			"store",
			"roblox",
			{ placeId: "1818" },
		],
		[
			"https://www.roblox.com/en/games/1818",
			"store",
			"roblox",
			{ placeId: "1818" },
		],
		["https://www.roblox.com/users/1/profile", "hosted", undefined, {}],
	]);
});

describe("classifyUrl: container images", () => {
	check([
		[
			"https://hub.docker.com/r/someone/thing",
			"store",
			"docker-hub",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://hub.docker.com/r/someone/thing/tags",
			"store",
			"docker-hub",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://hub.docker.com/_/nginx",
			"store",
			"docker-hub",
			{ namespace: "library", name: "nginx" },
		],
		[
			"https://hub.docker.com/repository/docker/someone/thing/general",
			"store",
			"docker-hub",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://ghcr.io/someone/thing",
			"store",
			"ghcr",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://ghcr.io/someone/thing:latest",
			"store",
			"ghcr",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://quay.io/repository/someone/thing",
			"store",
			"quay",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://quay.io/someone/thing",
			"store",
			"quay",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://gcr.io/someproject/thing",
			"store",
			"gcr",
			{ namespace: "someproject", name: "thing" },
		],
		[
			"https://eu.gcr.io/someproject/thing",
			"store",
			"gcr",
			{ namespace: "someproject", name: "thing" },
		],
		[
			"https://public.ecr.aws/someone/thing",
			"store",
			"ecr-public",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://gallery.ecr.aws/someone/thing",
			"store",
			"ecr-public",
			{ namespace: "someone", name: "thing" },
		],
		["https://hub.docker.com/", "hosted", undefined, {}],
	]);
});

describe("classifyUrl: mod and plugin hosts", () => {
	check([
		[
			"https://modrinth.com/mod/sodium",
			"store",
			"modrinth",
			{ projectType: "mod", slug: "sodium" },
		],
		[
			"https://modrinth.com/plugin/luckperms",
			"store",
			"modrinth",
			{ projectType: "plugin", slug: "luckperms" },
		],
		[
			"https://modrinth.com/datapack/terralith",
			"store",
			"modrinth",
			{ projectType: "datapack", slug: "terralith" },
		],
		[
			"https://modrinth.com/shader/complementary",
			"store",
			"modrinth",
			{ projectType: "shader", slug: "complementary" },
		],
		[
			"https://modrinth.com/resourcepack/faithful",
			"store",
			"modrinth",
			{ projectType: "resourcepack", slug: "faithful" },
		],
		[
			"https://modrinth.com/modpack/fabulously-optimized",
			"store",
			"modrinth",
			{ projectType: "modpack", slug: "fabulously-optimized" },
		],
		[
			"https://modrinth.com/project/AANobbMI",
			"store",
			"modrinth",
			{ projectType: "project", slug: "AANobbMI" },
		],
		["https://modrinth.com/user/someone", "hosted", undefined, {}],
		[
			"https://www.curseforge.com/minecraft/mc-mods/jei",
			"store",
			"curseforge",
			{ game: "minecraft", category: "mc-mods", slug: "jei" },
		],
		[
			"https://legacy.curseforge.com/minecraft/modpacks/rlcraft",
			"store",
			"curseforge",
			{ game: "minecraft", category: "modpacks", slug: "rlcraft" },
		],
		[
			"https://www.curseforge.com/projects/238222",
			"store",
			"curseforge",
			{ slug: "238222" },
		],
		[
			"https://www.curseforge.com/members/someone/projects",
			"hosted",
			undefined,
			{},
		],
		[
			"https://steamcommunity.com/sharedfiles/filedetails/?id=123456789",
			"store",
			"steam-workshop",
			{ workshopId: "123456789" },
		],
		[
			"https://steamcommunity.com/workshop/filedetails/?id=123456789",
			"store",
			"steam-workshop",
			{ workshopId: "123456789" },
		],
		[
			"https://steamcommunity.com/sharedfiles/filedetails/",
			"hosted",
			undefined,
			{},
		],
		[
			"https://marketplace.visualstudio.com/items?itemName=ms-python.python",
			"store",
			"vscode-marketplace",
			{ item: "ms-python.python" },
		],
		["https://marketplace.visualstudio.com/items", "hosted", undefined, {}],
		[
			"https://open-vsx.org/extension/redhat/java",
			"store",
			"open-vsx",
			{ namespace: "redhat", name: "java" },
		],
		[
			"https://hangar.papermc.io/someone/thing",
			"store",
			"hangar",
			{ namespace: "someone", name: "thing" },
		],
		[
			"https://thunderstore.io/c/valheim/p/someone/thing/",
			"store",
			"thunderstore",
			{ game: "valheim", namespace: "someone", name: "thing" },
		],
		[
			"https://www.spigotmc.org/resources/essentialsx.9089/",
			"store",
			"spigot",
			{ slug: "essentialsx.9089" },
		],
		[
			"https://dev.bukkit.org/projects/worldedit",
			"store",
			"bukkit",
			{ slug: "worldedit" },
		],
		[
			"https://www.nexusmods.com/skyrimspecialedition/mods/266",
			"store",
			"nexusmods",
			{ game: "skyrimspecialedition", slug: "266" },
		],
		[
			"https://plugins.jetbrains.com/plugin/6610-php",
			"store",
			"jetbrains-marketplace",
			{ slug: "6610-php" },
		],
	]);
});

describe("classifyUrl: bots and invites", () => {
	check([
		[
			"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot%20applications.commands&permissions=8",
			"invite",
			"discord-install",
			{
				clientId: "123456789012345678",
				scope: "bot applications.commands",
				permissions: "8",
			},
		],
		[
			"https://discord.com/oauth2/authorize?client_id=123456789012345678&scope=bot+applications.commands",
			"invite",
			"discord-install",
			{ clientId: "123456789012345678", scope: "bot applications.commands" },
		],
		[
			"https://discord.com/api/oauth2/authorize?client_id=123456789012345678&scope=bot",
			"invite",
			"discord-install",
			{ clientId: "123456789012345678", scope: "bot" },
		],
		[
			"https://discord.com/api/v10/oauth2/authorize?client_id=123456789012345678",
			"invite",
			"discord-install",
			{ clientId: "123456789012345678" },
		],
		[
			"https://discordapp.com/oauth2/authorize?client_id=123456789012345678",
			"invite",
			"discord-install",
			{ clientId: "123456789012345678" },
		],
		[
			"https://discord.com/oauth2/authorize?client_id=notanumber&scope=bot",
			"invite",
			"discord-install",
			{ clientId: "notanumber", scope: "bot" },
		],
		[
			"https://discord.com/oauth2/authorize?scope=bot",
			"invite",
			"discord-install",
			{ scope: "bot" },
		],
		["https://discord.com/oauth2/authorize", "invite", "discord-install", {}],
		[
			"https://discord.gg/AbCdEf",
			"invite",
			"discord-server-invite",
			{ inviteCode: "AbCdEf" },
		],
		[
			"https://discord.com/invite/AbCdEf",
			"invite",
			"discord-server-invite",
			{ inviteCode: "AbCdEf" },
		],
		[
			"https://discord.com/application-directory/123456789012345678",
			"store",
			"discord-app-directory",
			{ appId: "123456789012345678" },
		],
		["https://discord.com/channels/1/2", "hosted", undefined, {}],
		[
			"https://slack.com/oauth/v2/authorize?client_id=123.456&scope=chat:write,commands",
			"invite",
			"slack-install",
			{ clientId: "123.456", scope: "chat:write,commands" },
		],
		[
			"https://slack.com/oauth/v2/authorize?client_id=123.456&user_scope=identity.basic",
			"invite",
			"slack-install",
			{ clientId: "123.456", userScope: "identity.basic" },
		],
		[
			"https://slack.com/oauth/authorize?client_id=123.456&scope=bot",
			"invite",
			"slack-install",
			{ clientId: "123.456", scope: "bot" },
		],
		[
			"https://join.slack.com/t/someteam/shared_invite/zt-abc-def",
			"invite",
			"slack-join",
			{ name: "someteam", inviteCode: "zt-abc-def" },
		],
		[
			"https://someteam.slack.com/archives/C0123456789",
			"invite",
			"slack-channel",
			{ name: "someteam", code: "C0123456789" },
		],
		[
			"https://someteam.enterprise.slack.com/archives/C0123456789",
			"invite",
			"slack-channel",
			{ name: "someteam.enterprise", code: "C0123456789" },
		],
		[
			"https://app.slack.com/client/T0123456789/C0123456789",
			"invite",
			"slack-channel",
			{ name: "T0123456789", code: "C0123456789" },
		],
		["https://app.slack.com/client/T0123456789", "hosted", undefined, {}],
		["https://app.slack.com/", "hosted", undefined, {}],
		[
			"https://slack.com/apps/A0F7XDUAZ-giphy",
			"store",
			"slack-app-directory",
			{ appId: "A0F7XDUAZ" },
		],
		["https://slack.com/", "hosted", undefined, {}],
	]);
});

describe("classifyUrl: text that is not a web link", () => {
	it.each([
		"",
		"   ",
		"not a url",
		"javascript:alert(1)",
		"mailto:a@example.com",
		"file:///etc/hosts",
		"github.com/octocat/Hello-World",
		"ftp://example.com/demo.mp4",
	])("%j is unknown with no host", (input) => {
		expect(classifyUrl(input)).toEqual({ kind: "unknown", host: "", ids: {} });
	});
});

describe("classifyUrl: host", () => {
	it("is lower case, without www and without the port", () => {
		expect(classifyUrl("https://WWW.Example.COM:8443/x").host).toBe(
			"example.com",
		);
		expect(classifyUrl("https://www.npmjs.com/package/x").host).toBe(
			"npmjs.com",
		);
	});
});
