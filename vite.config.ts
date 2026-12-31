import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** The three files the people are built from, packed as a script. Only fetched if the files themselves do not load. */
const people = (): Plugin => ({
  name: 'people',
  resolveId: (id) => (id === 'virtual:people' ? 'people-files' : undefined),
  load: (id) => (id === 'people-files' ? `export default ${JSON.stringify(Object.fromEntries(['characters.glb', 'characters.json', 'clips.bin'].map((f) => [f, readFileSync(new URL(`./public/assets/${f}`, import.meta.url)).toString('base64')])))}` : undefined),
});

export default defineConfig({
  base: './',
  plugins: [people()],
  build: { target: 'es2022', chunkSizeWarningLimit: 5000 },
  server: { host: true },
});
