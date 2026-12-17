import { useEffect, useMemo, useRef } from "preact/hooks";
import type { AppState } from "./app-state.ts";
import { WhenLoaded } from "./components/when-loaded.tsx";
import { OwnPacksContext } from "./own-packs.ts";
import {
	packsPage,
	queuePage,
	rulesPage,
	settingsPage,
} from "./page-modules.ts";
import { CheckPage } from "./pages/check.tsx";
import { hrefOf, pages, titleOf, usePage } from "./router.ts";
import { applyTheme } from "./settings.ts";
import { versionLine } from "./version.ts";

export function App({ app }: { app: AppState }) {
	const page = usePage();
	const theme = app.settings.theme.value;
	const first = useRef(true);
	const own = useMemo(
		() => ({
			packs: app.customPacks,
			loading: () => app.hasSavedPacks && app.packs.loaded() === undefined,
		}),
		[app],
	);

	useEffect(() => applyTheme(theme, document.documentElement), [theme]);

	// A page change is announced by the title and by moving focus to the new page's heading.
	useEffect(() => {
		document.title =
			page === "check" ? "shipshape" : `${titleOf(page)} · shipshape`;
		if (first.current) first.current = false;
		else document.getElementById("page-title")?.focus();
	}, [page]);

	return (
		<OwnPacksContext.Provider value={own}>
			<main>
				<h1>shipshape</h1>
				<p class="intro">
					Is your project ready to ship? shipshape checks it against Hack Club's
					You Ship, We Ship requirements the way a reviewer does, and says what
					to fix.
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
				{/* A key for each: the three sit in one place, and a page must not inherit the module the last one fetched. */}
				{page === "settings" ? (
					<WhenLoaded key="settings" title="Settings" needs={[settingsPage]}>
						{([{ SettingsPage }]) => <SettingsPage app={app} />}
					</WhenLoaded>
				) : page === "queue" ? (
					<WhenLoaded key="queue" title="Queue" needs={[queuePage, app.queue]}>
						{([{ QueuePage }, queue]) => (
							<QueuePage queue={queue} settings={app.settings} now={app.now} />
						)}
					</WhenLoaded>
				) : page === "packs" ? (
					<WhenLoaded key="packs" title="Packs" needs={[packsPage, app.packs]}>
						{([{ PacksPage }, packs]) => <PacksPage store={packs} />}
					</WhenLoaded>
				) : page === "rules" ? (
					<WhenLoaded key="rules" title="Rules" needs={[rulesPage]}>
						{([{ RulesPage }]) => <RulesPage />}
					</WhenLoaded>
				) : (
					<CheckPage store={app.check} settings={app.settings} now={app.now} />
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
		</OwnPacksContext.Provider>
	);
}
