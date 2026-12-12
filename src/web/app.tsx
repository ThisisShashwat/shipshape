import type { AppState } from "./app-state.ts";
import { CheckPage } from "./pages/check.tsx";

export function App({ app }: { app: AppState }) {
	return (
		<main>
			<h1>shipshape</h1>
			<p class="intro">
				Is your project ready to ship? shipshape checks it against Hack Club's
				You Ship, We Ship requirements the way a reviewer does, and says what to
				fix.
			</p>
			<CheckPage store={app.check} />
			<footer>
				<p>
					shipshape is an independent tool, not an official Hack Club product.
					It has no server: your browser asks GitHub, the links you give and,
					for a package or an add-on, its registry, and nothing is sent anywhere
					else.
				</p>
			</footer>
		</main>
	);
}
