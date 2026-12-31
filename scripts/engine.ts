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
	// Bongo does not load these: the SynthDefs for tests, and a second copy of one sample.
	const unused = ['synthdefs', 'samples/bd_haus.aiff'].map((name) =>
		path.join(engine, 'dist', name)
	);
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

/** The place of the class library, from the folder of sclang. */
function classLibrary(): string {
	if (process.platform === 'darwin') return '../Resources/SCClassLibrary';
	if (process.platform === 'win32') return 'SCClassLibrary';
	return '../share/SuperCollider/SCClassLibrary';
}

/** The first sclang on the PATH. */
function findSclang(): string {
	const find = process.platform === 'win32' ? 'where' : 'which';
	const found = execFileSync(find, ['sclang'], { encoding: 'utf8' });
	return realpathSync(found.split(/\r?\n/)[0]);
}

/** sclang reads only its own class library and the classes of the engine package. */
function sclangConfig(sclang: string): string {
	const library = path.resolve(path.dirname(sclang), classLibrary());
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
	const sclang = findSclang();
	// On Linux sclang needs this to run without a display.
	const headless = process.platform === 'linux' ? { QT_QPA_PLATFORM: 'offscreen' } : {};
	// After an error sclang waits for more input, so it needs a time limit.
	execFileSync(sclang, ['-l', sclangConfig(sclang), source], {
		stdio: ['ignore', 'inherit', 'inherit'],
		timeout: 90_000,
		env: { ...headless, ...process.env }
	});
	if (readdirSync(compiled).length === 0) throw new Error('sclang made no SynthDefs');
}

copyEngine();
if (process.argv.includes('--force') || !isCurrent()) compile();
