// Быстрая карточка клиента поверх любого экрана: элемент с data-peek="<id клиента>".
// Этап, «здоровье», следующий шаг, звонок и сообщение — без перехода в полную карточку.
import { icon } from './icons.js';
import { esc } from './ui.js';
import { byId, STAGES } from './data.js';
import { faceSvg } from './avatar.js';
import { clientState, linksForClient } from './client-links.js';

const digits = (p) => String(p || '').replace(/\D/g, '');

export function openClientPeek(id) {
  const c = byId(id);
  if (!c) return false;
  const s = clientState(c);
  const objects = linksForClient(id).length;
  document.querySelector('dialog.peek')?.remove();
  const dlg = document.createElement('dialog');
  dlg.className = 'ts peek';
  dlg.setAttribute('aria-labelledby', 'peek-name');
  dlg.innerHTML = `<div class="peek-in">
  <div class="row-between"><span class="avatar face" style="width:56px;height:56px">${faceSvg(c.name)}</span><button type="button" class="ts-x" data-x aria-label="Закрыть">×</button></div>
  <div><b id="peek-name" class="h2">${esc(c.name)}</b><div class="label">${STAGES[c.stage]} · ${esc(c.budget || 'бюджет не указан')} · ${esc(c.loc || '')}</div></div>
  <div class="peek-health"><span class="dot" style="background:${s.health.color}"></span><b>${s.health.label}</b>${s.health.why.length ? `<span class="label">${esc(s.health.why.join(' · '))}</span>` : ''}</div>
  <div class="peek-next"><span class="label">Следующий шаг</span>${s.next ? `<span>${esc(s.next.title)}</span><span class="label">${new Date(s.next.date + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}${s.next.time ? ', ' + esc(s.next.time) : ''}</span>` : `<span style="color:var(--y)">Не запланирован</span>`}</div>
  ${objects ? `<span class="label">Объектов в подборке: ${objects}</span>` : ''}
  <div class="peek-act">
    <a class="btn" href="tel:+${digits(c.phone)}">${icon('phone', 18)} Позвонить</a>
    <a class="btn" href="https://wa.me/${digits(c.phone)}" target="_blank" rel="noopener">${icon('send', 18)} Написать</a>
    <button class="btn" data-new-task="${esc(c.id)}" data-x>${icon('checklist', 18)} Задача</button>
    <a class="btn primary" href="#/client?id=${encodeURIComponent(c.id)}" data-x>Открыть карточку</a>
  </div>
</div>`;
  document.body.appendChild(dlg);
  const close = () => { dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); }, 200); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) close(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('in'));
  return true;
}
