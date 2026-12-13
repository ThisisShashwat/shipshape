import { render } from "preact";
import { browserTransport } from "../fetch/browser.ts";
import { App } from "./app.tsx";
import { createApp } from "./app-state.ts";
import { loadEngine } from "./engine.ts";
import { loadPrograms } from "./programs.ts";
import { browserStorage } from "./storage.ts";
import "./style.css";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no #app element");
const app = createApp({
	storage: browserStorage(),
	transport: (token) => browserTransport({ token }),
});
render(<App app={app} />, root);
// The form works now. The checks are most of the code, so they come in a second file, fetched while
// the person types. If that fails (offline), the first check says so and asks again.
setTimeout(() => void loadEngine().catch(() => {}), 0);
// The programs' rules are a small file of their own: the choice of a program needs their names.
setTimeout(() => void loadPrograms().catch(() => {}), 0);
// Packs the person made on an earlier visit are in the program choice from the start; with none kept,
// nothing about packs is fetched until the Packs page is opened.
if (app.hasSavedPacks)
	setTimeout(() => void app.packs.load().catch(() => {}), 0);
