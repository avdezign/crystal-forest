import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'dist', 'web');
const OUT_HTML = path.join(OUT_DIR, 'index.html');

// Topological order of ES6 modules
const MODULE_ORDER = [
  'constants.js',
  'storage.js',
  'audio.js',
  'input.js',
  'particles.js',
  'levels.js',
  'physics.js',
  'renderer.js',
  'game.js',
  'main.js',
];

function stripModuleSyntax(code, filename) {
  // Remove local import statements (single-line and multi-line)
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Replace `export const/let/var/function/class` with bare declarations
  out = out.replace(/^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
  // Remove any bare `export { ... };`
  out = out.replace(/^\s*export\s*\{[\s\S]*?\};?\s*$/gm, '');
  return `// --- ${filename} ---\n${out.trim()}\n`;
}

function build() {
  const htmlTemplate = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8');

  const bundledParts = MODULE_ORDER.map((file) => {
    const fullPath = path.join(SRC, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    return stripModuleSyntax(raw, file);
  });

  const bundledJs = `(() => {\n'use strict';\n\n${bundledParts.join('\n')}\n})();\n`;

  // Syntax check bundled JS via node --check on a temp file in /tmp
  const tmpCheck = path.join('/tmp', 'crystal-forest-bundle-check.js');
  fs.writeFileSync(tmpCheck, bundledJs, 'utf8');
  try {
    execFileSync(process.execPath, ['--check', tmpCheck], { stdio: 'pipe' });
  } finally {
    fs.rmSync(tmpCheck, { force: true });
  }

  // Inline CSS and JS into HTML template
  let finalHtml = htmlTemplate
    .replace(
      /<link\s+rel=["']stylesheet["']\s+href=["']\.\/styles\.css["']\s*\/?>/,
      `<style>\n${css}\n</style>`
    )
    .replace(
      /<script\s+type=["']module["']\s+src=["']\.\/main\.js["']><\/script>/,
      () => `<script>\n${bundledJs}\n</script>`
    );

  // Verify no external network URLs exist in output
  const externalUrls = finalHtml.match(/https?:\/\/[^\s"'<>]+/g) || [];
  if (externalUrls.length > 0) {
    throw new Error(`External URLs found in standalone build: ${externalUrls.join(', ')}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_HTML, finalHtml, 'utf8');

  const sizeKb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1);
  console.log(`Built standalone web build: ${path.relative(ROOT, OUT_HTML)} (${sizeKb} KB, 0 external URLs)`);
}

build();
