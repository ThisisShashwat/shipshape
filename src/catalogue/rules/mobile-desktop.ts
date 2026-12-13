import type { RuleMeta } from "../../model/rule.ts";
import { cite } from "../sources.ts";

export const mobileAndDesktopRules: readonly RuleMeta[] = [
	{
		id: "MOB-DEMO-FORM",
		judgesLink: true,
		title: "A mobile app has a demo in an accepted form",
		area: "mobile-and-desktop",
		appliesTo: ["mobile-app"],
		level: "required",
		mode: "assisted",
		needs: ["releases", "playable", "standing"],
		sources: [cite("S", "Software, Mobile Apps, item 1 (a to d)")],
		fix: "Best first: a live store listing, a TestFlight or Play test link, a signed APK or IPA release with install steps, and only then a demo video. Pick the highest one you can do and link it.",
		question: {
			text: "Is the store listing or test release live and open to the public?",
			evidence: [
				"The tier",
				"The URL shape",
				"The HTTP status (CLI)",
				"What the service said",
			],
		},
	},
	{
		id: "MOB-SIDELOAD-STEPS",
		title: "An APK or IPA comes with sideloading instructions",
		area: "mobile-and-desktop",
		appliesTo: ["mobile-app"],
		level: "required",
		mode: "automated",
		needs: ["readme", "releases"],
		sources: [cite("S", "Software, Mobile Apps, item 1 (c)")],
		fix: "Add the install steps to the README: on Android, allow installs from unknown sources and open the APK (or use adb install); on iOS, say how to sideload the app, with AltStore or Xcode for example.",
	},
	{
		id: "MOB-VIDEO-LAST-RESORT",
		title: "A demo video is used only when no other form is possible",
		area: "mobile-and-desktop",
		appliesTo: ["mobile-app"],
		level: "required",
		mode: "assisted",
		needs: [],
		sources: [cite("S", "Software, Mobile Apps, item 1 (d)")],
		fix: "Use a video only if a store listing, a test release and an APK or IPA are all impossible. Show every feature in it, and host it on YouTube, Vimeo or as an .mp4 on GitHub.",
		question: {
			text: "Were the store, test and APK or IPA forms impossible, and does the video show every feature?",
			evidence: ["The host check", "The video link"],
		},
	},
	{
		id: "DESK-BUILD",
		judgesLink: true,
		title: "A desktop app has a build for Windows, macOS or Linux",
		area: "mobile-and-desktop",
		appliesTo: ["desktop-app"],
		level: "required",
		mode: "automated",
		needs: ["releases", "playable"],
		sources: [cite("S", "Software, Desktop Apps, item 1 (a and b)")],
		fix: "Upload a built installer or executable to a GitHub release: .exe or .msi for Windows, .dmg for macOS, or .AppImage or .deb for Linux. One platform is enough.",
	},
];
