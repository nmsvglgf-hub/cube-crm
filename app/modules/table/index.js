// Таблица клиентов (веб): закреплённая первая колонка, свои поля (в демо до 3, в продукте до 10).
import { esc } from '../../core/ui.js';
import { clients, STAGES } from '../../core/data.js';
import { outcomeLabel } from '../../core/funnel-logic.js';
import { clientState } from '../../core/client-links.js';

const BASE = [['name', 'Клиент'], ['stage', 'Этап'], ['budget', 'Бюджет'], ['fee', 'Взнос'], ['loc', 'Локация'], ['next', 'Следующая задача']];
const EXTRA = [['source', 'Источник'], ['approved', 'Ипотека одобрена'], ['kids', 'Дети']];
const MAX_EXTRA = 3;

export default {
  id: 'table', title: 'Клиенты — таблица', layout: 'web',

  render() {
    return `<div class="screen web">
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px">
  <span class="h1" style="font-size:24px">Клиенты</span><span class="label">${clients.length}</span>
  <span style="flex:1"></span>
  <a class="btn ghost" href="#/kanban" style="display:flex;align-items:center">Канбан</a>
  <button class="btn ghost" data-add>+ Колонка</button>
  <button class="btn ghost" disabled title="Импорт пока не подключён">Импорт · скоро</button>
</div>
<span class="err" data-err></span>
<div class="scroll-x" style="box-shadow:inset 0 0 0 1px var(--ln);border-radius:var(--radius-lg)"><table data-t style="border-collapse:collapse;width:100%;min-width:980px;font-size:14px"></table></div>
</div>
<style>[data-t] th{text-align:left;font-weight:500;color:var(--mu);font-size:13px;padding:14px 16px;border-bottom:1.5px solid var(--l1);white-space:nowrap;background:var(--s1)}
[data-t] td{padding:14px 16px;border-bottom:1px solid var(--ln);white-space:nowrap;background:var(--s1);cursor:text}
[data-t] th:first-child,[data-t] td:first-child{position:sticky;left:0;font-weight:500}
[data-t] tr:hover td{background:var(--hover)}
[data-t] td.sel{box-shadow:inset 0 0 0 1.5px var(--l2)}</style>`;
  },

  mount(root) {
    let extra = 0;
    const t = root.querySelector('[data-t]');
    const cell = (c, k) => {
      // Точка — «здоровье» клиента (задачи, касания, реакции), подпись — этап или исход
      if (k === 'stage') return `<span class="dot" style="width:7px;height:7px;margin-right:8px;background:${clientState(c).health.color}"></span>${esc(c.outcome ? outcomeLabel(c.outcome) : STAGES[c.stage])}`;
      const v = c[k] ?? '';
      if (k === 'fee' && !v) return '<span style="color:var(--y)">уточнить</span>';
      if (k === 'name') return `<button class="peek-name" data-peek="${esc(c.id)}">${esc(v)}</button>`;
      if (k === 'next') { const st = clientState(c); return st.next ? `<span style="color:${st.health.color}">${esc(st.next.title)}</span>` : '<span style="color:var(--y)">нет шага</span>'; }
      return esc(v || '—');
    };
    const draw = () => {
      const cols = BASE.concat(EXTRA.slice(0, extra));
      t.innerHTML = `<thead><tr>${cols.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead>
        <tbody>${clients.map((c) => `<tr>${cols.map(([k]) => `<td>${cell(c, k)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    };
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-add]')) {
        const err = root.querySelector('[data-err]');
        if (extra >= MAX_EXTRA) { err.textContent = `Лимит своих полей в демо — ${MAX_EXTRA}. В продукте — до 10.`; return; }
        err.textContent = ''; extra++; draw(); return;
      }
      const td = e.target.closest('td');
      if (td) { t.querySelectorAll('td.sel').forEach((x) => x.classList.remove('sel')); td.classList.add('sel'); }
    });
    draw();
  }
};
