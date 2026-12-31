/// <reference types="vite/client" />
declare global {
	/** The version and the commit, from scripts/build-info.ts. */
	const __BONGO_BUILD__: import('./lib/build-info.ts').BuildInfo;
	namespace App {
		interface PageState {
			/** A recipe is open. The back button closes it. */
			recipe?: boolean;
		}
	}
}

export {};
