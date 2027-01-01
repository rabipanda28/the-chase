import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** The three files the people are built from, packed as a script. Only fetched if the files themselves do not load. */
const people = (): Plugin => ({
  name: 'people',
  resolveId: (id) => (id === 'virtual:people' ? 'people-files' : undefined),
  load: (id) => (id === 'people-files' ? `export default ${JSON.stringify(Object.fromEntries(['characters.glb', 'characters.json', 'clips.bin'].map((f) => [f, readFileSync(new URL(`./public/assets/${f}`, import.meta.url)).toString('base64')])))}` : undefined),
});

/** The same for the pictures on people, kits and crowd. */
const pictures = (): Plugin => ({
  name: 'pictures',
  resolveId: (id) => (id === 'virtual:pictures' ? 'picture-files' : undefined),
  load: (id) => { const d = new URL('./public/assets/tex/', import.meta.url); return id === 'picture-files' ? `export default ${JSON.stringify(Object.fromEntries(readdirSync(d).map((f) => [f, readFileSync(new URL(f, d)).toString('base64')])))}` : undefined; },
});

/** The loading page shows the release number in its messages, even if the game's own script never runs. */
const release = (): Plugin => ({ name: 'release', transformIndexHtml: (h) => h.replace('%RELEASE%', /RELEASE = (\d+)/.exec(readFileSync(new URL('./src/version.ts', import.meta.url), 'utf8'))![1]) });

export default defineConfig({
  base: './',
  plugins: [people(), pictures(), release()],
  build: { target: 'es2022', assetsInlineLimit: (f) => (f.endsWith('.woff2') ? true : undefined), // Fonts travel inside the stylesheet, as some in-app browsers refuse them as files.
    chunkSizeWarningLimit: 5000 },
  server: { host: true },
});
