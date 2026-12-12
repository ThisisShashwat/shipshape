import { render } from "preact";
import { browserTransport } from "../fetch/browser.ts";
import { App } from "./app.tsx";
import { createApp } from "./app-state.ts";
import { loadEngine } from "./engine.ts";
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
