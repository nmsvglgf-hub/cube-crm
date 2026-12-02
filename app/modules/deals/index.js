// Сделки: все клиенты воронки на последнем этапе «Закрепление» (бронь или аванс).
// shortcut: берёт демо-данные из core/data.js, как воронка и таблица; перейти на /api/funnel вместе с ними.
import { icon } from '../../core/icons.js';
import { esc } from '../../core/ui.js';
import { clients, STAGES, DEAL_STEPS, initials } from '../../core/data.js';

const LAST = STAGES.length - 1;
const FILTERS = [['all', 'Все'], ['Бронь', 'Бронь'], ['Аванс', 'Аванс']];

// Срок брони или аванса: до 3 дней — оранжевый, иначе обычный текст
const term = (d) => `<span style="color:${d.daysLeft <= 3 ? 'var(--r)' : 'var(--tx)'}">${esc(d.until)}${d.daysLeft <= 3 ? ` · ${d.daysLeft} дн.` : ''}</span>`;

const card = (c) => {
  const d = c.deal || {};
  return `<article class="card deal-card">
  <div class="row-between" style="align-items:flex-start">
    <a href="#/client?id=${c.id}" style="display:flex;align-items:center;gap:12px;min-width:0">
      <span class="avatar" style="width:40px;height:40px">${esc(initials(c.name))}</span>
      <span style="display:flex;flex-direction:column;min-width:0"><b style="font-weight:600">${esc(c.name)}</b><span class="label deal-ellipsis">${esc(d.object || c.type + ', ' + c.loc)}</span></span>
    </a>
    <span class="deal-kind">${esc(d.kind || 'Бронь')}</span>
  </div>
  <dl class="deal-kpi">
    <div><dt>Цена</dt><dd>${esc(d.price || c.budget)}</dd></div>
    <div><dt>${d.kind === 'Аванс' ? 'Аванс' : 'Бронь'}</dt><dd>${esc(d.sum || '—')}</dd></div>
    <div><dt>Действует до</dt><dd>${d.until ? term(d) : '—'}</dd></div>
  </dl>
  <ol class="deal-steps" aria-label="Ход сделки">${DEAL_STEPS.map((s, i) => `<li class="${i < (d.step ?? 1) ? 'done' : ''}${i === (d.step ?? 1) ? ' now' : ''}"${i === (d.step ?? 1) ? ' aria-current="step"' : ''}><i></i><span>${s}</span></li>`).join('')}</ol>
  <div class="deal-actions">
    <a class="btn ghost" href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}">${icon('phone', 18)} Позвонить</a>
    <button class="btn ghost" data-new-task="${c.id}">${icon('checklist', 18)} Задача</button>
  </div>
</article>`;
};

export default {
  id: 'deals', title: 'Сделки', tab: 'profile', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render(params) {
    const f = params.f || 'all';
    const all = clients.filter((c) => c.stage === LAST);
    const list = f === 'all' ? all : all.filter((c) => (c.deal?.kind || 'Бронь') === f);
    const soon = all.filter((c) => c.deal?.daysLeft <= 3).length;
    return `<div class="screen web">
<div class="row-between" style="flex-wrap:wrap;gap:12px">
  <div><div class="h1">Сделки</div><span class="label" style="font-size:var(--fs-sm)">${all.length} на этапе «${STAGES[LAST]}»${soon ? ` · <span style="color:var(--r)">${soon} со сроком до 3 дней</span>` : ''}</span></div>
  <a class="btn ghost" href="#/kanban" style="display:inline-flex;align-items:center;gap:8px">${icon('kanban', 18)} Воронка</a>
</div>
<div class="ts-chips" role="tablist">${FILTERS.map(([id, n]) => `<a class="ts-chip-btn${id === f ? ' on' : ''}" role="tab" aria-selected="${id === f}" href="#/deals?f=${encodeURIComponent(id)}">${n} · ${id === 'all' ? all.length : all.filter((c) => (c.deal?.kind || 'Бронь') === id).length}</a>`).join('')}</div>
${list.length ? `<div class="cols">${list.map(card).join('')}</div>`
    : `<div class="card" style="align-items:center;text-align:center;padding:32px 16px"><span class="h2">Закреплённых клиентов нет</span><span class="label" style="font-size:var(--fs-sm)">Переведите клиента на этап «${STAGES[LAST]}» в воронке — он появится здесь.</span><a class="btn primary" href="#/kanban" style="display:inline-flex;align-items:center">Открыть воронку</a></div>`}
</div>`;
  }
};
