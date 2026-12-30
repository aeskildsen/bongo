/**
 * Prepares the sound engine for the site:
 *
 * - copies the engine from the flux-engine package into static/flux-engine/,
 *   with its licence files;
 * - compiles synthdefs/bongo.scd into static/synthdefs/ when it changed.
 *
 * The compile needs sclang on the PATH. "--force" always compiles.
 */
import { execFileSync } from 'node:child_process';
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const engine = path.join(root, 'node_modules', 'flux-engine');
const source = path.join(root, 'synthdefs', 'bongo.scd');
const compiled = path.join(root, 'static', 'synthdefs');

function copyEngine() {
	const target = path.join(root, 'static', 'flux-engine');
	// Bongo does not load the sample pack and the test SynthDefs. They are most of the size.
	const unused = ['samples', 'synthdefs'].map((folder) => path.join(engine, 'dist', folder));
	rmSync(target, { recursive: true, force: true });
	cpSync(path.join(engine, 'dist'), path.join(target, 'dist'), {
		recursive: true,
		filter: (file) => !unused.includes(file)
	});
	for (const file of ['BUILDINFO', 'LICENSE', 'NOTICE.md']) {
		cpSync(path.join(engine, file), path.join(target, file));
	}
}

function isCurrent(): boolean {
	if (!existsSync(compiled)) return false;
	const files = readdirSync(compiled).map((file) => statSync(path.join(compiled, file)).mtimeMs);
	return files.length > 0 && Math.min(...files) > statSync(source).mtimeMs;
}

/** sclang reads only its own class library and the classes of the engine package. */
function sclangConfig(): string {
	const sclang = realpathSync(execFileSync('which', ['sclang'], { encoding: 'utf8' }).trim());
	const library = path.resolve(sclang, '../../share/SuperCollider/SCClassLibrary');
	if (!existsSync(library)) throw new Error(`No SuperCollider class library at ${library}`);
	const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'bongo-')), 'sclang_conf.yaml');
	const include = [library, path.join(engine, 'classes')].map((p) => `    - ${JSON.stringify(p)}`);
	writeFileSync(
		file,
		['includePaths:', ...include, 'excludePaths: []', 'excludeDefaultPaths: true', ''].join('\n')
	);
	return file;
}

function compile() {
	rmSync(compiled, { recursive: true, force: true });
	mkdirSync(compiled, { recursive: true });
	// After an error sclang waits for more input, so it needs a time limit.
	execFileSync('sclang', ['-l', sclangConfig(), source], {
		stdio: ['ignore', 'inherit', 'inherit'],
		timeout: 90_000,
		env: { QT_QPA_PLATFORM: 'offscreen', ...process.env }
	});
	if (readdirSync(compiled).length === 0) throw new Error('sclang made no SynthDefs');
}

copyEngine();
if (process.argv.includes('--force') || !isCurrent()) compile();
