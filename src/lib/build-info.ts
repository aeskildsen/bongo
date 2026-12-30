export interface BuildInfo {
	version: string;
	/** The full commit, or null when the build has changes that are not in a commit. */
	commit: string | null;
}

const REPOSITORY = 'https://github.com/aeskildsen/bongo';

/** The source of this exact build. The AGPL gives each user of the site a right to it. */
export function sourceURL({ commit }: BuildInfo): string {
	return commit ? `${REPOSITORY}/tree/${commit}` : REPOSITORY;
}
