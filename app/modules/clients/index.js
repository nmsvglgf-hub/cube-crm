// Список клиентов (мобильный). Таблица и канбан — в веб-модулях table и kanban.
import { icon } from '../../core/icons.js';
import { esc } from '../../core/ui.js';
import { clients, STAGES, initials, statusColor } from '../../core/data.js';

export default {
  id: 'clients', title: 'Клиенты', tab: 'clients', layout: 'mobile',

  render() {
    return `<div class="screen">
<div class="row-between"><div class="h1">Клиенты</div><a class="btn primary" href="#/client?new=1" style="display:flex;align-items:center;gap:6px">${icon('userPlus', 18)}Новый</a></div>
<label class="input" style="display:flex;align-items:center;gap:8px;color:var(--mu)">${icon('search', 18)}<input data-q placeholder="Имя, телефон или район" aria-label="Поиск клиента" style="flex:1;border:none;background:transparent;outline:none"></label>
<div data-list class="cols" style="gap:8px"></div>
<div style="display:flex;gap:8px"><a class="btn ghost" href="#/kanban" style="display:flex;align-items:center">Канбан</a><a class="btn ghost" href="#/table" style="display:flex;align-items:center">Таблица</a></div>
</div>`;
  },

  mount(root) {
    const list = root.querySelector('[data-list]');
    const draw = (q = '') => {
      const s = q.trim().toLowerCase();
      const rows = clients.filter((c) => !s || [c.name, c.phone, c.loc].join(' ').toLowerCase().includes(s));
      list.innerHTML = rows.length ? rows.map((c) => `
<a class="card tap" href="#/client?id=${c.id}" style="flex-direction:row;align-items:center;gap:12px;padding:12px 14px">
  <span class="avatar" style="width:44px;height:44px;font-size:13px;position:relative">${initials(c.name)}<span class="dot" style="position:absolute;right:-2px;bottom:-2px;width:12px;height:12px;border:2px solid var(--s1);background:${statusColor(c.status)}"></span></span>
  <span style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-weight:500">${esc(c.name)}</b><span class="label">${STAGES[c.stage]} · ${esc(c.budget)} · ${esc(c.loc)}</span></span>
  <span style="color:var(--mu)">${icon('next', 18)}</span>
</a>`).join('') : '<div class="label" style="text-align:center;padding:24px">Никого не нашли. Проверьте написание или добавьте клиента.</div>';
    };
    draw();
    root.querySelector('[data-q]').addEventListener('input', (e) => draw(e.target.value));
  }
};
