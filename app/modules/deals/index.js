// Сделки: все клиенты воронки на последнем этапе «Закрепление» (бронь или аванс).
// shortcut: берёт демо-данные из core/data.js, как воронка и таблица; перейти на /api/funnel вместе с ними.
import { icon } from '../../core/icons.js';
import { esc } from '../../core/ui.js';
import { clients, STAGES } from '../../core/data.js';
import { faceSvg } from '../../core/avatar.js';
import { untilInfo } from '../../core/funnel-logic.js';
import { depositStage } from '../../core/funnel.js';
import { openContracts } from '../../core/contract-dialog.js';
import { openRoute, routeLine } from '../../core/deal-route-dialog.js';

const FILTERS = [['all', 'Все'], ['Бронь', 'Бронь'], ['Аванс', 'Аванс']];

// Срок брони или аванса: до 3 дней — оранжевый, иначе обычный текст
const term = (d) => `<span style="color:${d.daysLeft <= 3 ? 'var(--r)' : 'var(--tx)'}">${esc(d.until)}${d.daysLeft <= 3 ? ` · ${d.daysLeft} дн.` : ''}</span>`;

const card = (c) => {
  // Срок из формы воронки (untilDate) пересчитывается каждый день
  const d = { ...(c.deal || {}), ...(untilInfo(c.deal?.untilDate) || {}) };
  return `<article class="card deal-card">
  <div class="row-between" style="align-items:flex-start">
    <a href="#/client?id=${c.id}" style="display:flex;align-items:center;gap:12px;min-width:0">
      <span class="avatar face" style="width:40px;height:40px" data-peek="${c.id}" role="button" aria-label="Быстрая карточка: ${esc(c.name)}">${faceSvg(c.name)}</span>
      <span style="display:flex;flex-direction:column;min-width:0"><b style="font-weight:600">${esc(c.name)}</b><span class="label deal-ellipsis">${esc(d.object || c.type + ', ' + c.loc)}</span></span>
    </a>
    <span class="deal-kind">${esc(d.kind || 'Бронь')}</span>
  </div>
  <dl class="deal-kpi">
    <div><dt>Цена</dt><dd>${esc(d.price || c.budget)}</dd></div>
    <div><dt>${d.kind === 'Аванс' ? 'Аванс' : 'Бронь'}</dt><dd>${esc(d.sum || '—')}</dd></div>
    <div><dt>Действует до</dt><dd>${d.until ? term(d) : '—'}</dd></div>
  </dl>
  ${(() => { const r = routeLine(c); return `<button class="deal-route${r.late ? ' late' : ''}" type="button" data-route="${c.id}" aria-label="Маршрут сделки: ${esc(r.text)}">
    <span class="deal-route-bar"><i style="width:${r.pct}%"></i></span><span class="deal-route-t">${esc(r.text)}</span><span class="label">Маршрут ›</span></button>`; })()}
  <div class="deal-actions">
    <a class="btn ghost" href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}">${icon('phone', 18)} Позвонить</a>
    <button class="btn ghost" data-new-task="${c.id}">${icon('checklist', 18)} Задача</button>
    <button class="btn ghost" type="button" data-contracts="${c.id}">${icon('file', 18)} Договоры</button>
  </div>
</article>`;
};

export default {
  id: 'deals', title: 'Сделки', tab: 'profile', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render(params) {
    const f = params.f || 'all';
    // В «Сделках» — клиенты в работе с этапа аванса или брони и дальше
    const all = clients.filter((c) => c.stage >= depositStage() && !c.outcome).map((c) => ({ ...c, deal: { ...(c.deal || {}), ...(untilInfo(c.deal?.untilDate) || {}) } }));
    const list = f === 'all' ? all : all.filter((c) => (c.deal?.kind || 'Бронь') === f);
    const soon = all.filter((c) => c.deal?.daysLeft <= 3).length;
    return `<div class="screen web">
<div class="row-between" style="flex-wrap:wrap;gap:12px">
  <div><div class="h1">Сделки</div><span class="label" style="font-size:var(--fs-sm)">${all.length} в работе с этапа «${STAGES[depositStage()]}»${soon ? ` · <span style="color:var(--r)">${soon} со сроком до 3 дней</span>` : ''}</span></div>
  <a class="btn ghost" href="#/kanban">${icon('kanban', 18)} Воронка</a>
</div>
<div class="ts-chips chip-row" role="tablist">${FILTERS.map(([id, n]) => `<a class="ts-chip-btn${id === f ? ' on' : ''}" role="tab" aria-selected="${id === f}" href="#/deals?f=${encodeURIComponent(id)}">${n} · ${id === 'all' ? all.length : all.filter((c) => (c.deal?.kind || 'Бронь') === id).length}</a>`).join('')}</div>
${list.length ? `<div class="cols">${list.map(card).join('')}</div>`
    : `<div class="card" style="align-items:center;text-align:center;padding:32px 16px"><span class="h2">Пока нет клиентов с авансом или бронью</span><span class="label" style="font-size:var(--fs-sm)">Переведите клиента на этап «${STAGES[depositStage()]}» в воронке — он появится здесь.</span><a class="btn primary" href="#/kanban">Открыть воронку</a></div>`}
</div>`;
  },

  // Окно «Договоры» сделки: договоры клиента и новый из шаблона с данными сделки
  mount(root) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-contracts]');
      if (b) openContracts({ clientId: b.dataset.contracts });
      const r = e.target.closest('[data-route]');
      if (r) openRoute({ clientId: r.dataset.route, onChange: () => window.dispatchEvent(new Event('cube:refresh')) });
    });
  }
};
