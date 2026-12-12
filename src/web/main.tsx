import { render } from "preact";
import { browserTransport } from "../fetch/browser.ts";
import { App } from "./app.tsx";
import { createCheckStore } from "./store.ts";
import "./style.css";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no #app element");
render(<App store={createCheckStore(browserTransport())} />, root);
