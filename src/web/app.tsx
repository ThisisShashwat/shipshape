import { useEffect, useRef } from "preact/hooks";
import type { AppState } from "./app-state.ts";
import { CheckPage } from "./pages/check.tsx";
import { QueuePage } from "./pages/queue.tsx";
import { RulesPage } from "./pages/rules.tsx";
import { SettingsPage } from "./pages/settings.tsx";
import { hrefOf, pages, titleOf, usePage } from "./router.ts";
import { applyTheme } from "./settings.ts";
import { versionLine } from "./version.ts";

export function App({ app }: { app: AppState }) {
	const page = usePage();
	const theme = app.settings.theme.value;
	const first = useRef(true);

	useEffect(() => applyTheme(theme, document.documentElement), [theme]);

	// A page change is announced by the title and by moving focus to the new page's heading.
	useEffect(() => {
		document.title =
			page === "check" ? "shipshape" : `${titleOf(page)} · shipshape`;
		if (first.current) first.current = false;
		else document.getElementById("page-title")?.focus();
	}, [page]);

	return (
		<main>
			<h1>shipshape</h1>
			<p class="intro">
				Is your project ready to ship? shipshape checks it against Hack Club's
				You Ship, We Ship requirements the way a reviewer does, and says what to
				fix.
			</p>
			<nav aria-label="Pages">
				<ul>
					{pages.map((link) => (
						<li key={link.id}>
							<a
								href={hrefOf(link.id)}
								aria-current={page === link.id ? "page" : undefined}
							>
								{link.title}
							</a>
						</li>
					))}
				</ul>
			</nav>
			{page === "settings" ? (
				<SettingsPage app={app} />
			) : page === "queue" ? (
				<QueuePage queue={app.queue} settings={app.settings} />
			) : page === "rules" ? (
				<RulesPage />
			) : (
				<CheckPage store={app.check} settings={app.settings} />
			)}
			<footer>
				<p>
					shipshape is an independent tool, not an official Hack Club product.
					It has no server: your browser asks GitHub, GitLab or Codeberg, the
					links you give and, for a package or an add-on, its registry, and
					nothing is sent anywhere else.
				</p>
				<p class="small">{versionLine()}</p>
			</footer>
		</main>
	);
}
