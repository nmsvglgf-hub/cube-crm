// Сборка app/ в один HTML-файл, который открывается двойным кликом в любом браузере (Safari, Chrome, Telegram).
// Запуск: node tools/build-single.mjs → dist/cube-crm.html и dist/cube-map.html (карта экранов)
// ES-модули превращаются в функции внутри одного обычного <script>: без import map и без сервера.
// shortcut: понимает только формы import/export, которые есть в проекте (import {…} from, import x from,
// export const/function/async function/default) — на другой форме сборка остановится с ошибкой.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'app');
const read = (p) => readFileSync(join(app, p), 'utf8');
const dataUrl = (type, text) => `data:${type};base64,${Buffer.from(text).toString('base64')}`;

const walk = (d) => readdirSync(join(app, d)).flatMap((f) => {
  const p = posix.join(d, f);
  return statSync(join(app, p)).isDirectory() ? walk(p) : [p];
});
const jsFiles = [...walk('core'), ...walk('modules')].filter((p) => p.endsWith('.js') && !p.endsWith('.test.js'));

// SVG из assets/ в CSS — как data:-адреса
const inlineAssets = (css, from) => css.replace(/url\("([^"]+\.(svg|woff2))"\)/g, (_, u, ext) => {
  const p = posix.join(posix.dirname(from), u);
  // Шрифты — двоичные: читаем без кодировки
  return `url("${ext === 'svg' ? dataUrl('image/svg+xml', read(p)) : dataUrl('font/woff2', readFileSync(join(app, p)))}")`;
});

function toFactory(p) {
  const exported = [];
  const resolve = (spec) => JSON.stringify(posix.join(posix.dirname(p), spec));
  let src = read(p)
    .replace(/new URL\('(\.\/[^']+\.css)', import\.meta\.url\)\.href/g, (_, spec) => {
      const cssPath = posix.join(posix.dirname(p), spec);
      return JSON.stringify(dataUrl('text/css', inlineAssets(read(cssPath), cssPath)));
    })
    .replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?/gm, (_, names, spec) =>
      `const {${names.replace(/\s+as\s+/g, ': ')}} = __r(${resolve(spec)});`)
    .replace(/^import\s*'([^']+)';?/gm, (_, spec) => `__r(${resolve(spec)});`)
    .replace(/^import\s+(\w+)\s+from\s*'([^']+)';?/gm, (_, name, spec) => `const ${name} = __r(${resolve(spec)}).default;`)
    .replace(/^export default /m, '__e.default = ')
    .replace(/^export (const|function|async function) (\w+)/gm, (_, kw, name) => { exported.push(name); return `${kw} ${name}`; });
  if (/^\s*(import|export)\b|import\.meta/m.test(src)) throw new Error(`Не удалось переписать модуль ${p}`);
  return `${JSON.stringify(p)}: function (__e, __r) {\n${src}\n${exported.map((n) => `__e.${n} = ${n};`).join(' ')}\n}`;
}

const bundle = `(function () {
'use strict';
const factories = {
${jsFiles.map(toFactory).join(',\n')}
};
const cache = {};
function __r(p) {
  if (cache[p]) return cache[p];
  if (!factories[p]) throw new Error('Нет модуля ' + p);
  const e = (cache[p] = {});
  factories[p](e, __r);
  return e;
}
__r('core/main.js');
})();`.replace(/<\/script/gi, '<\\/script');

const styles = ['core/tokens.css', 'core/base.css'].map((p) => inlineAssets(read(p), p)).join('\n');
const icon = `<link rel="icon" href="${dataUrl('image/svg+xml', read('assets/icon.svg'))}" type="image/svg+xml">`;
const html = read('index.html')
  .replace(/<link rel="icon"[^>]*>/, () => icon)
  .replace(/<link rel="stylesheet" href="core\/tokens\.css">\s*<link rel="stylesheet" href="core\/base\.css">/, () => `<style>\n${styles}\n</style>`)
  .replace('<script type="module" src="core/main.js"></script>', () => `<script>\n${bundle}\n</script>`);
if (/href="core\/|src="core\//.test(html)) throw new Error('index.html изменился — обнови сборщик');

mkdirSync(join(root, 'dist'), { recursive: true });
const out = join(root, 'dist', 'cube-crm.html');
writeFileSync(out, html);
console.log(`${relative(root, out)} — ${(html.length / 1024).toFixed(0)} КБ, модулей: ${jsFiles.length}`);

// Карта экранов: та же страница карты, что app/map.html, рядом со сборкой
const map = read('map.html').replace(/<link rel="icon"[^>]*>/, () => icon).replace(/href="index\.html/g, 'href="cube-crm.html');
writeFileSync(join(root, 'dist', 'cube-map.html'), map.replace(/(src|data-app)="index\.html/g, '$1="cube-crm.html'));
console.log('dist/cube-map.html — карта экранов');
