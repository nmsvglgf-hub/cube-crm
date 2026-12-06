// Условия застройщиков. shortcut: пока только список новостей из демо-данных; фильтры и подписки — следующий шаг.
import { icon } from '../../core/icons.js';
import { esc, backLink } from '../../core/ui.js';
import { news, offers } from '../../core/data.js';

export default {
  id: 'offers', title: 'Условия застройщиков', tab: 'profile', layout: 'mobile',
  render() {
    return `<div class="screen web">
<div class="row-between">${backLink('#/profile', 'Кабинет')}</div><div class="h1">Условия застройщиков</div>
<div class="cols">${offers.map((o) => `<div class="card"><div style="display:flex;gap:10px"><span style="color:var(--link)">${icon('tag', 20)}</span><div style="display:flex;flex-direction:column;gap:3px"><b style="font-weight:500">${esc(o.title)}</b><span class="label">${esc(o.meta)}</span><span style="font-size:12px">Подходит: ${esc(o.clients)}</span></div></div></div>`).join('')}</div>
<div class="label" style="margin-top:8px">Новости и изменения</div>
<div class="cols">${news.map((n) => `<div class="card" style="gap:4px"><div style="display:flex;gap:8px;font-size:var(--fs-xs)"><span style="padding:2px 8px;border-radius:var(--radius);box-shadow:inset 0 0 0 1px var(--l2)">${n.tag}</span><span class="label">${n.date}</span></div><b style="font-weight:500">${esc(n.title)}</b>${n.match ? `<span style="font-size:12px;color:var(--link)">${esc(n.match)}</span>` : ''}</div>`).join('')}</div>
</div>`;
  }
};
