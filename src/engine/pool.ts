/**
 * Run async tasks with at most `limit` in flight, and return their results in the order of the tasks.
 * A task that throws rejects the whole call; the readers it is used with never throw.
 */
export async function runLimited<T>(
	tasks: readonly (() => Promise<T>)[],
	limit: number,
): Promise<T[]> {
	const results: T[] = [];
	let next = 0;
	async function worker(): Promise<void> {
		while (next < tasks.length) {
			const index = next;
			next += 1;
			const task = tasks[index];
			if (task) results[index] = await task();
		}
	}
	const workers = Math.max(1, Math.min(Math.floor(limit), tasks.length));
	await Promise.all(Array.from({ length: workers }, worker));
	return results;
}
