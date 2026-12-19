import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(projectDir, 'dist');
const publicAssetsDir = path.join(projectDir, 'public', 'assets');
const htmlPath = path.join(distDir, 'index.html');

let html = await readFile(htmlPath, 'utf8');
const scriptMatch = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
const styleMatch = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);

if (!scriptMatch || !styleMatch) {
  throw new Error('Could not locate the built JavaScript and CSS in dist/index.html.');
}

const scriptPath = path.join(distDir, scriptMatch[1].replace(/^\//, ''));
const stylePath = path.join(distDir, styleMatch[1].replace(/^\//, ''));
let script = await readFile(scriptPath, 'utf8');
const style = await readFile(stylePath, 'utf8');
// Include paths constructed at runtime as well as literal calls to assetUrl.
const resources = {};
const mime = { '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
for (const file of await readdir(publicAssetsDir, { recursive: true })) {
  const type = mime[path.extname(file).toLowerCase()];
  if (!type) continue;
  const bytes = await readFile(path.join(publicAssetsDir, file));
  resources[file.split(path.sep).join('/')] = `data:${type};base64,${bytes.toString('base64')}`;
}
const embedded = JSON.stringify(resources).replaceAll('<', '\\u003c');
html = html
  .replace(scriptMatch[0], () => `<script>globalThis.__KOURINDOU_ASSETS__=${embedded}</script><script type="module">${script}</script>`)
  .replace(styleMatch[0], () => `<style>${style}</style>`);

await writeFile(htmlPath, html, 'utf8');
console.log(`Standalone game written to ${htmlPath} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB)`);
