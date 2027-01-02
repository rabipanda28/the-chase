import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, it } from 'vitest';
import { VERSION } from '../src/version';

const { releases } = createRequire(import.meta.url)('../tools/changelog.cjs') as { releases: () => { version: string }[] };

it('the version is the one the log works out to, and the change log and lock file agree', () => {
  expect(VERSION).toMatch(/^\d+\.\d+\.\d+$/); expect(releases().at(-1)!.version).toBe(VERSION);
  expect(readFileSync('CHANGELOG.md', 'utf8')).toMatch(new RegExp(`^# Changelog[^]*?\\n## \\[${VERSION}\\]`)); expect(JSON.parse(readFileSync('package-lock.json', 'utf8')).version).toBe(VERSION);
});
