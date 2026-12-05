// Собирает файлы логотипа из core/ui.js: node tools/logo.mjs → app/assets/{logo,icon,loader,login-intro}.svg
import { writeFileSync } from 'node:fs';
import { logoSvg, cubeMark } from '../app/core/ui.js';

const out = (name, svg) => writeFileSync(new URL(`../app/assets/${name}`, import.meta.url), svg + '\n');
const ns = (svg, title = 'cube CRM') => svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/(<svg[^>]*>)/, `$1<title>${title}</title>`);
const style = (css) => `<style>${css}</style>`;

out('logo.svg', ns(logoSvg()));
// Иконка приложения и вкладки — голубая плитка с белым знаком (видна и на тёмной, и на светлой панели браузера)
out('icon.svg', ns(`<svg viewBox="0 0 96 96" role="img" aria-label="cube CRM"><rect width="96" height="96" rx="22" fill="#1A73D4"/><g color="#FFFFFF" transform="translate(14.4 14.4) scale(.7)">${cubeMark()}</g></svg>`));
out('loader.svg', ns(`<svg viewBox="0 0 96 96" aria-hidden="true">${style('.cube-loop{transform-box:fill-box;transform-origin:50% 50%;animation:l 1.2s cubic-bezier(.22,1,.36,1) infinite;animation-delay:calc(var(--i)*160ms)}@keyframes l{0%,100%{scale:1}40%{scale:.82;opacity:.25}}@media (prefers-reduced-motion:reduce){.cube-loop{animation:none}}')}${cubeMark('cube-loop')}</svg>`));
out('login-intro.svg', ns(`<svg viewBox="0 0 640 360" role="img" aria-label="cube CRM">${style('.cube-face{transform-box:fill-box;transform-origin:50% 50%;animation:f .7s cubic-bezier(.34,1.36,.64,1) both;animation-delay:calc(.2s + var(--i)*.14s)}@keyframes f{from{opacity:0;scale:.4;translate:0 18px}}.cube-word{animation:w .6s cubic-bezier(.22,1,.36,1) .82s both}@keyframes w{from{opacity:0;translate:-16px 0}}@media (prefers-reduced-motion:reduce){.cube-face,.cube-word{animation:none}}')}<g transform="translate(152 132)">${logoSvg().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`));
console.log('assets: logo.svg, icon.svg, loader.svg, login-intro.svg');
