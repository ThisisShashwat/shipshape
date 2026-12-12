/** `1 commit`, `3 commits`: a count with its noun, the noun made plural by an `s`. */
export function counted(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** A share from 0 to 1 as a whole percent: `0.704` is `70%`. */
export const percent = (share: number) => `${Math.round(share * 100)}%`;
