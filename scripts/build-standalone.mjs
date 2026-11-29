import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(projectDir, 'dist');
const publicAssetsDir = path.join(projectDir, 'public', 'assets');
const sourceDir = path.join(projectDir, 'src');
const htmlPath = path.join(distDir, 'index.html');

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? collectSourceFiles(entryPath) : entry.name.endsWith('.js') ? [entryPath] : [];
  }));
  return nested.flat();
}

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
const sourceFiles = await collectSourceFiles(sourceDir);
const sourceText = (await Promise.all(sourceFiles.map((sourceFile) => readFile(sourceFile, 'utf8')))).join('\n');
const assetPaths = [...new Set([...sourceText.matchAll(/assetUrl\(\s*['"]([^'"]+\.(?:png|webp))['"]\s*\)/g)]
  .map((match) => match[1]))];

if (assetPaths.length === 0) {
  throw new Error('No game assets were found in the built JavaScript.');
}

for (const relativePath of assetPaths) {
  const assetPath = path.join(publicAssetsDir, relativePath);
  const asset = await readFile(assetPath);
  const extension = path.extname(assetPath).toLowerCase();
  const mimeType = extension === '.webp' ? 'image/webp' : 'image/png';
  const dataUrl = `data:${mimeType};base64,${asset.toString('base64')}`;
  const escapedPath = relativePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const assetCall = new RegExp(`[\\w$]+\\((?:\\x60|'|")${escapedPath}(?:\\x60|'|")\\)`, 'g');
  script = script.replace(assetCall, JSON.stringify(dataUrl));
}

html = html
  .replace(scriptMatch[0], `<script type="module">${script}</script>`)
  .replace(styleMatch[0], `<style>${style}</style>`);

await writeFile(htmlPath, html, 'utf8');
console.log(`Standalone game written to ${htmlPath} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(1)} MB)`);
