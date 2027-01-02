// node tools/changelog.cjs : writes CHANGELOG.md and the version in package.json and package-lock.json from the log on the board (docs/board/index.html).
// A release with something new raises the middle number, one with only fixes the last. When the game leaves beta, this is where 1.0.0 begins.
const fs = require('node:fs'), path = require('node:path'), at = (f) => path.join(__dirname, '..', f);
function releases() {
  const s = fs.readFileSync(at('docs/board/index.html'), 'utf8'), log = s.slice(s.indexOf('const REL'), s.indexOf('const TODO')); let minor = 0, patch = 0;
  return [...log.matchAll(/^(\["\d{4}-.*\]),?$/gm)].map((m, i) => { const [when, title, items] = JSON.parse(m[1]); if (items.some((x) => x[0] === 'F')) { minor++; patch = 0; } else patch++; return { version: `0.${minor}.${patch}`, old: i < 49 ? i + 1 : 0, date: when.slice(0, 10), title: title.replace(/^(Update|Release) \d+: /, '').replace(/^./, (c) => c.toUpperCase()), items }; });
}
module.exports = { releases };
if (require.main === module) {
  const all = releases(), line = ([, t, d]) => `- ${t}${d ? `. ${d}` : ''}`, part = (r, name, kinds) => { const l = r.items.filter((x) => kinds.includes(x[0])).map(line); return l.length ? `\n### ${name}\n\n${l.join('\n')}\n` : ''; };
  fs.writeFileSync(at('CHANGELOG.md'), `# Changelog\n\nIn the form of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with [Semantic Versioning](https://semver.org/). Versions below 1.0.0 are the beta. Made by \`tools/changelog.cjs\`: do not edit it by hand.\n${[...all].reverse().map((r) => `\n## [${r.version}] - ${r.date}\n\n${r.title}${r.old ? ` (was Update ${r.old})` : ''}\n${part(r, 'Added', 'F')}${part(r, 'Fixed', 'XR')}`).join('')}`);
  const v = all.at(-1).version; for (const f of ['package.json', 'package-lock.json']) { const j = JSON.parse(fs.readFileSync(at(f), 'utf8')); j.version = v; if (j.packages) j.packages[''].version = v; fs.writeFileSync(at(f), JSON.stringify(j, null, 2) + '\n'); } console.log(v);
}
