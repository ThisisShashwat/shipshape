/**
 * Command lines that install a self-hosted project in one step, with nothing to clone or build
 * first (docs/ship-requirements.md, SELF-INSTALL-OR-DEMO). Each is tried on a line of a README code
 * block, after a leading `$ ` and `sudo` are dropped.
 */
export const oneCommandInstalls: readonly RegExp[] = [
	/^docker\s+run\b/,
	/^docker[- ]compose\s+up\b/,
	/^docker\s+compose\s+up\b/,
	/^(?:curl|wget)\b.*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b/,
	// The same in two steps on one line: `curl ... -o install.sh && sudo bash install.sh`.
	/^(?:curl|wget)\b.*&&\s*(?:sudo\s+)?(?:ba|z)?sh\b/,
	/^helm\s+(?:install|upgrade)\b/,
	// A named package: not `pip install -r requirements.txt`, not `pip install .`.
	/^(?:pip3?|pipx|uv\s+tool)\s+install\s+(?![-./])\S+/,
	/^(?:npm|pnpm|yarn)\s+(?:i|install|add)\s+(?:-g|--global)\b/,
	/^(?:npm|pnpm|yarn)\s+global\s+add\b/,
	/^(?:npx|bunx|pnpx)\s+\S+/,
	/^brew\s+install\s+\S+/,
	/^(?:apt|apt-get)\s+install\s+\S+/,
];

/** Lines that fetch the code first: the README asks the person to clone and build. */
export const cloneFirst = /^git\s+clone\b/;

/** `docker run` and `docker compose up` are one command only when the same block does not clone the code first. */
export const needsNoClone: readonly RegExp[] = [
	/^docker\s+run\b/,
	/^docker[- ]compose\s+up\b/,
	/^docker\s+compose\s+up\b/,
];
