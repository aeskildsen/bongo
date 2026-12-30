import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { BuildInfo } from '../src/lib/build-info.ts';

const root = path.resolve(import.meta.dirname, '..');

/** The version and the commit of this build. The page uses them for the link to its source. */
export function readBuildInfo(): BuildInfo {
	const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
	return { version, commit: process.env.GITHUB_SHA ?? localCommit() };
}

function localCommit(): string | null {
	try {
		const git = (...args: string[]) =>
			execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
		// A commit does not describe a folder with changes.
		return git('status', '--porcelain', '--untracked-files=no') ? null : git('rev-parse', 'HEAD');
	} catch {
		return null;
	}
}
