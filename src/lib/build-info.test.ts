import { expect, test } from 'vitest';
import { sourceURL } from './build-info.ts';

test('the source link names the exact commit', () => {
	expect(sourceURL({ version: '1.0.0', commit: 'abc123' })).toMatch(/\/tree\/abc123$/);
});

test('without a commit, the source link goes to the repository', () => {
	expect(sourceURL({ version: '1.0.0', commit: null })).toMatch(/\/bongo$/);
});
