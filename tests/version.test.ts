import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { RELEASE } from '../src/version';

it('the release number on the front page matches the log', () => {
  const s = readFileSync('docs/board/index.html', 'utf8'), log = s.slice(s.indexOf('const REL'), s.indexOf('const TODO')); expect(log.match(/^\["\d{4}-\d\d-\d\dT/gm)).toHaveLength(RELEASE);
});
