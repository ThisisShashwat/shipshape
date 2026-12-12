import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import { runCheck } from "./playable-facts.ts";
import { failed, readmeOf } from "./test-facts.ts";
import { videoHostChecks } from "./video-hosts.ts";

// Every README here is made up (synthetic): each holds the links a rule looks at.
const youtube = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

function run(
	id: string,
	readme: string,
	more: {
		playable?: string;
		description?: string;
		facts?: Partial<Facts>;
	} = {},
) {
	const submission = {
		codeUrl: "https://github.com/o/r",
		playableUrl: more.playable ?? "https://o.github.io/r/",
		description: more.description ?? "A small tool that does one thing.",
	};
	return runCheck(videoHostChecks, id, submission.playableUrl, ["web-app"], {
		submission,
		readme: readmeOf(readme),
		...more.facts,
	});
}

const disallowed = (readme: string, more = {}) =>
	run("HOST-VIDEO-DISALLOWED", readme, more);
const preferred = (readme: string, more = {}) =>
	run("HOST-VIDEO-PREFERRED", readme, more);

describe.each(["HOST-VIDEO-DISALLOWED", "HOST-VIDEO-PREFERRED"])("%s", (id) => {
	it("is not applicable when no demo video is linked anywhere", () => {
		expect(
			run(id, "# x\n\nSee [the docs](https://example.com/docs)."),
		).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("No demo video link was found"),
		});
	});

	it("a README that could not be read is unavailable when nothing was found elsewhere", () => {
		expect(
			run(id, "", { facts: { readme: failed({ reason: "timeout" }) } }),
		).toMatchObject({ kind: "unavailable", why: { reason: "timeout" } });
	});

	it("a repository with no README is judged on the Playable URL and the description alone", () => {
		expect(
			run(id, "", {
				facts: { readme: failed({ reason: "not-found" }) },
				description: `Demo: ${youtube}`,
			}).kind,
		).toBe("met");
	});

	it("a video found in the Playable URL is judged even when the README could not be read", () => {
		const result = run(id, "", {
			playable: youtube,
			facts: { readme: failed({ reason: "timeout" }) },
		});
		expect(result.kind).toBe("met");
	});
});

describe("HOST-VIDEO-DISALLOWED", () => {
	it("a YouTube link and an mp4 in the repository are met, and each is listed", () => {
		const result = disallowed(
			`[Demo](${youtube})\n\n[Clip](https://github.com/o/r/blob/main/demo.mp4)`,
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "2 demo video links on an allowed host, in an allowed format.",
		});
		expect(result.kind === "met" && result.evidence).toHaveLength(2);
	});

	it("a Google Drive link that says demo fails, and the evidence says where it is", () => {
		const result = disallowed(
			"[Demo video](https://drive.google.com/file/d/abc/view)",
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Google Drive link in the README"),
		});
		expect(JSON.stringify(result)).toContain("Video link in the README");
	});

	it("a Drive link as the Playable URL fails", () => {
		expect(
			disallowed("# x", {
				playable: "https://drive.google.com/file/d/abc/view",
			}).kind,
		).toBe("notMet");
	});

	it("a Drive link in the description that says video fails", () => {
		expect(
			disallowed("# x", {
				description:
					"Watch the video at https://drive.google.com/file/d/abc/view",
			}).kind,
		).toBe("notMet");
	});

	it("a Drive link that does not say it is a video is only a warning: it may be a document", () => {
		expect(
			disallowed("[The report](https://drive.google.com/file/d/abc/view)"),
		).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("may be a video"),
		});
	});

	it.each(["avi", "wmv", "mkv", "flv", "mpg", "3gp"])(
		"a .%s file fails: some devices cannot play it",
		(extension) => {
			expect(
				disallowed(`[Demo](https://example.com/demo.${extension})`),
			).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`.${extension} file`),
			});
		},
	);

	it.each(["mov", "m4v"])("a .%s file is a warning", (extension) => {
		expect(
			disallowed(`[Demo](https://example.com/demo.${extension})`).kind,
		).toBe("borderline");
	});

	it.each(["mp4", "webm"])("a .%s file is fine", (extension) => {
		expect(
			disallowed(`[Demo](https://example.com/demo.${extension})`).kind,
		).toBe("met");
	});

	it("one failing link fails the rule, and the others are counted", () => {
		const result = disallowed(
			"[a](https://example.com/a.avi) [b](https://example.com/b.mkv) [c](https://example.com/c.mp4)",
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("1 more link have the same trouble"),
		});
		expect(result.kind === "notMet" && result.evidence).toHaveLength(3);
	});

	it("a failure outweighs a warning", () => {
		expect(
			disallowed(
				"[a](https://example.com/a.mov) [b](https://example.com/b.avi)",
			).kind,
		).toBe("notMet");
	});

	it("Discord files named like a video are not a failure of this rule: the preferred rule warns", () => {
		expect(
			disallowed("[Demo](https://cdn.discordapp.com/attachments/1/2/demo.mp4)")
				.kind,
		).toBe("met");
	});
});

describe("HOST-VIDEO-PREFERRED", () => {
	it.each([
		youtube,
		"https://youtu.be/abc123",
		"https://vimeo.com/76979871",
		"https://github.com/o/r/blob/main/demo.mp4",
		"https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc",
		"https://raw.githubusercontent.com/o/r/main/demo.mp4",
	])("%s is on a named host", (video) => {
		expect(preferred(`[Demo](${video})`)).toMatchObject({
			kind: "met",
			summary: "1 demo video link on a host the guidelines name.",
		});
	});

	it.each([
		["https://www.loom.com/share/0123456789abcdef0123456789abcdef", "Loom"],
		["https://streamable.com/abc123", "Streamable"],
		["https://example.com/demo.mp4", "example.com"],
	])(
		"%s is a host that works but is not named: a warning level result",
		(video, host) => {
			expect(preferred(`[Demo](${video})`)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`${host} (it works`),
			});
		},
	);

	it("a Discord or Slack file gets the stronger note: it expires", () => {
		for (const video of [
			"https://cdn.discordapp.com/attachments/1/2/demo.mp4",
			"https://files.slack.com/files-pri/T1-F2/demo.mp4",
		]) {
			expect(preferred(`[Demo](${video})`)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("expire or need a sign-in"),
			});
		}
	});

	it("a Drive link that is the demo is not a named host", () => {
		expect(
			preferred("[Demo video](https://drive.google.com/file/d/abc/view)"),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Google Drive"),
		});
	});

	it("a Drive link that is only a file is not a video, so there is nothing to say", () => {
		expect(
			preferred("[Report](https://drive.google.com/file/d/abc/view)").kind,
		).toBe("notApplicable");
	});

	it("one good link and one not named: the rule is not met, and counts the rest", () => {
		const result = preferred(`[a](${youtube}) [b](https://streamable.com/x1)`);
		expect(result.kind).toBe("notMet");
		expect(result.kind === "notMet" && result.evidence).toHaveLength(2);
	});
});

describe("a demo embedded in the README as a video tag", () => {
	const drive = "https://drive.google.com/file/d/abc/view";
	const attachment =
		"https://github.com/user-attachments/assets/12345678-1234-1234-1234-123456789abc";

	it.each([
		["a video tag", `<video src="${drive}" controls></video>`],
		[
			"a source inside a video tag",
			`<video controls><source src="${drive}" type="video/mp4"></video>`,
		],
		[
			"a video tag in a table",
			`| Demo | Notes |\n|---|---|\n| <video src="${drive}"></video> | a table |`,
		],
		["a video tag in a list", `- the demo <video src="${drive}"></video>`],
	])("a Drive file in %s fails, as a link to it would", (_name, readme) => {
		expect(disallowed(readme)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Google Drive link in the README"),
		});
	});

	it("a video GitHub hosts is found, allowed and a named host", () => {
		const readme = `<video src="${attachment}" controls></video>`;
		expect(disallowed(readme)).toMatchObject({ kind: "met" });
		expect(preferred(readme)).toMatchObject({ kind: "met" });
	});

	it("sound in the README is not a demo video: an audio block, or a sound file by its name", () => {
		const block = `<audio controls>\n  <source src="${drive}">\n</audio>`;
		expect(disallowed(block).kind).toBe("notApplicable");
		const oneLine =
			'<audio controls><source src="https://example.com/song.mp3"></audio>';
		expect(disallowed(oneLine).kind).toBe("notApplicable");
	});
});
