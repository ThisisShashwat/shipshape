/** `1 commit`, `3 commits`: a count with its noun, the noun made plural by an `s`. */
export function counted(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
