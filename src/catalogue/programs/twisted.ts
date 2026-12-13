import type { ProgramPack } from "../../model/program.ts";

export const twisted: ProgramPack = {
	id: "twisted",
	name: "Twisted",
	page: "https://docs.twisted.hackclub.com/Software/shipping/",
	readOn: "2026-12-12",
	status: "ongoing",
	statusObserved: "2026-12-13",
	rules: [
		{
			id: "PROG-TWISTED-1",
			title: "The site is not on Render, Railway or Streamlit",
			level: "required",
			appliesTo: ["web-app"],
			predicate: {
				kind: "hostNotIn",
				hosts: [
					"onrender.com",
					"*.onrender.com",
					"render.com",
					"railway.app",
					"*.railway.app",
					"streamlit.app",
					"*.streamlit.app",
					"share.streamlit.io",
				],
			},
			fix: "This program does not accept sites on Render, Railway or Streamlit. Host the site on GitHub Pages, Hack Club Nest, Vercel or Netlify instead, and use that address as the Playable URL.",
			says: "Don't use Render, Railway, Streamlit or anything that is a free trial or has loading time.",
		},
	],
};
