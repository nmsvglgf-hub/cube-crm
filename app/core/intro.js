// Заставка входа и загрузчик по брендбуку cube CRM.
import { logoSvg, cubeMark } from './ui.js';

const SEEN = 'cube-intro-seen';

// Заставка ~2,4 с: грани куба встают по очереди с пружиной, затем выезжает надпись. Один раз за сессию, не блокирует интерфейс,
// пропускается нажатием; при «уменьшении движения» не показывается.
export function playIntro() {
  let seen = false;
  try { seen = sessionStorage.getItem(SEEN) === '1'; sessionStorage.setItem(SEEN, '1'); } catch {}
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('div');
  el.className = 'intro';
  el.setAttribute('role', 'presentation');
  el.innerHTML = `${logoSvg('intro-logo')}<span class="intro-skip">Нажмите, чтобы пропустить</span>`;
  document.body.appendChild(el);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), 120);
  };
  el.addEventListener('click', close);
  setTimeout(close, 2400);
}

// Загрузчик: грани по очереди «дышат», цикл 1,2 с. Скрывать сразу по готовности данных.
export const loader = (text = 'Загрузка…') =>
  `<div class="loader" role="status" aria-live="polite"><svg viewBox="0 0 96 96" aria-hidden="true">${cubeMark('cube-loop')}</svg><span>${text}</span></div>`;
