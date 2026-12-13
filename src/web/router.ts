import { useEffect, useState } from "preact/hooks";

/** The pages that exist. The navigation lists these and nothing else. */
export const pages = [
	{ id: "check", title: "Check" },
	{ id: "queue", title: "Queue" },
	{ id: "rules", title: "Rules" },
	{ id: "packs", title: "Packs" },
	{ id: "settings", title: "Settings" },
] as const;

export type PageId = (typeof pages)[number]["id"];

/** The page a hash names (`#/settings`); an empty hash or one nobody knows is the Check page. */
export function pageOf(hash: string): PageId {
	const name = hash.replace(/^#\/?/, "").split(/[/?]/)[0];
	return pages.find((page) => page.id === name)?.id ?? "check";
}

/** The link to a page. GitHub Pages has no server-side fallback, so pages are told apart by the hash. */
export const hrefOf = (id: PageId) => `#/${id}`;

/** Go to a page, as a click on its link does. */
export function navigate(id: PageId): void {
	location.hash = hrefOf(id);
}

export const titleOf = (id: PageId) =>
	pages.find((page) => page.id === id)?.title ?? "Check";

/** The page on view: it follows the hash, so links, the back button and a typed address all work. */
export function usePage(): PageId {
	const [page, setPage] = useState(() => pageOf(location.hash));
	useEffect(() => {
		const follow = () => setPage(pageOf(location.hash));
		window.addEventListener("hashchange", follow);
		return () => window.removeEventListener("hashchange", follow);
	}, []);
	return page;
}
