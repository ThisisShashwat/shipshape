import { CheckPage } from "./pages/check.tsx";
import type { CheckStore } from "./store.ts";

export function App({ store }: { store: CheckStore }) {
	return (
		<main>
			<h1>shipshape</h1>
			<p class="intro">
				Is your project ready to ship? shipshape checks it against Hack Club's
				You Ship, We Ship requirements the way a reviewer does, and says what to
				fix.
			</p>
			<CheckPage store={store} />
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
