/** Runs an async task once a slot is free, and gives back the task's result. */
export type Limiter = <T>(task: () => Promise<T>) => Promise<T>;

/**
 * A limiter that lets at most `limit` tasks run at once, shared by everything that is given it. A
 * freed slot goes straight to the next waiting task, so the limit holds even when many tasks queue.
 * A task that throws still frees its slot; the readers it is used with never throw.
 */
export function limiter(limit: number): Limiter {
	const slots = Math.max(1, Math.floor(limit));
	const waiting: (() => void)[] = [];
	let running = 0;
	return async (task) => {
		if (running < slots) running += 1;
		else await new Promise<void>((resolve) => waiting.push(resolve));
		try {
			return await task();
		} finally {
			const next = waiting.shift();
			if (next) next();
			else running -= 1;
		}
	};
}
