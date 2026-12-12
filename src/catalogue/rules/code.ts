import type { RuleMeta } from "../../model/rule.ts";
import { allExcept } from "../applies.ts";
import { cite } from "../sources.ts";

export const codeRules: readonly RuleMeta[] = [
	{
		id: "CODE-URL-VALID",
		title: "The Code URL is a well-formed link to a repository",
		area: "code",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "Code URL, intro")],
		fix: "Use the plain repository link, like https://github.com/owner/repo. A profile page, a gist, a github.io site, a ZIP file or a link to a raw file is not the repository itself.",
	},
	{
		id: "CODE-HOST",
		title: "The code is in a repository on a known code host",
		area: "code",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: [],
		sources: [cite("F", "Code URL, intro")],
		fix: "Put your code in a repository on GitHub (the easiest choice) or another code host such as GitLab or Codeberg. A cloud-storage folder or a ZIP file is not a repository.",
	},
	{
		id: "CODE-PUBLIC",
		title: "The repository is public",
		area: "code",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: ["repo"],
		sources: [cite("F", "Code URL, item 1"), cite("C", "criterion 11")],
		fix: "Make the repository public (Settings, then Danger Zone at the bottom, then Change visibility) and check the link for typos. GitHub shows a private repository as 'not found' to everyone else.",
	},
	{
		id: "CODE-NOT-EMPTY",
		title: "The repository holds the project's files",
		area: "code",
		appliesTo: "all",
		level: "required",
		mode: "automated",
		needs: ["repo", "tree"],
		sources: [
			cite("S", "Universal Ship Requirements, bullet 2"),
			cite("F", "Code URL, item 3"),
		],
		fix: "Push your project's files, not only the README or license. Run git status and git push, then refresh the repository page to check that the files appear.",
	},
	{
		id: "CODE-FULL",
		title: "All of the project's code is published",
		area: "code",
		appliesTo: allExcept("contribution"),
		level: "required",
		mode: "assisted",
		needs: ["repo", "tree", "languages", "readme", "submodules"],
		sources: [cite("S", "Universal Ship Requirements, bullet 2")],
		fix: "Publish all of the project's code in this repository. If a part lives somewhere else, move it in, or make that repository (and any submodule) public and link it in the README.",
		question: {
			text: "Is all of the project's code in this repository, with nothing important kept elsewhere or private?",
			evidence: [
				"Source files by language",
				"Submodules and whether each is public",
				"Links to other repositories in the README",
			],
		},
	},
];
