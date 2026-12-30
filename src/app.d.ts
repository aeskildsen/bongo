/// <reference types="vite/client" />
declare global {
	/** The version and the commit, from scripts/build-info.ts. */
	const __BONGO_BUILD__: import('./lib/build-info.ts').BuildInfo;
}

export {};
