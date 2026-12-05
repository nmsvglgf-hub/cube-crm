// Объекты агента: все выгрузки на площадки и их статистика за 14 дней.
import { icon } from '../../core/icons.js';
import { esc } from '../../core/ui.js';
import { listObjects, totals, STATUS, rub } from '../../core/objects.js';
import { summary, PLATFORMS } from '../../core/object-rules.js';

const FILTERS = [['all', 'Все'], ['active', 'В работе'], ['draft', 'Черновики'], ['archived', 'Архив']];

const card = (o) => {
  const t = totals(o);
  const d = o.data;
  return `<a class="card tap obj-card" href="#/object?id=${o.id}">
  <div class="obj-photo">${d.photos?.[0] ? `<img src="${d.photos[0]}" alt="">` : icon('building', 28)}${o.status === 'draft' ? '<span class="obj-flag">Черновик</span>' : o.status === 'archived' ? '<span class="obj-flag">Архив</span>' : ''}</div>
  <div style="display:flex;flex-direction:column;gap:2px;min-width:0">
    <b style="font-size:17px;font-weight:600">${d.price ? rub(d.price) : 'Цена не указана'}</b>
    <span>${esc(summary(d))}</span>
    <span class="label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc([d.complex, d.city, d.address].filter(Boolean).join(' · '))}</span>
  </div>
  <div class="obj-pubs">${PLATFORMS.map(([p, n]) => { const s = o.pubs?.[p]; const [l, c] = s ? STATUS[s.status] : ['Не выгружен', 'var(--ln)']; return `<span title="${n}: ${l}"><i style="background:${c}"></i>${n}</span>`; }).join('')}</div>
  ${o.status === 'draft' ? '<span class="label">Заполните обязательные поля, чтобы опубликовать</span>' : `<div class="obj-kpi"><div><b>${t.views}</b><span>просмотров</span></div><div><b>${t.contacts}</b><span>контактов</span></div><div><b>${t.conv}%</b><span>конверсия</span></div></div>`}
</a>`;
};

export default {
  id: 'objects', title: 'Объекты', tab: 'profile', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render(params) {
    const f = params.f || 'all';
    const all = listObjects();
    const list = f === 'all' ? all : all.filter((o) => o.status === f);
    const active = all.filter((o) => o.status === 'active');
    const sum = active.reduce((a, o) => { const t = totals(o); a.v += t.views; a.c += t.contacts; return a; }, { v: 0, c: 0 });
    return `<div class="screen web">
<div class="row-between" style="flex-wrap:wrap;gap:12px">
  <div><div class="h1">Объекты</div><span class="label" style="font-size:13px">${active.length} в работе${sum.v ? ` · ${sum.v} просмотров и ${sum.c} контактов за 14 дней · пример` : ' · статистика придёт с подключённых площадок'}</span></div>
  <a class="btn primary" href="#/object-new" style="display:inline-flex;align-items:center;gap:8px">${icon('building', 18)} Новый объект</a>
</div>
<div class="ts-chips" role="tablist">${FILTERS.map(([id, n]) => `<a class="ts-chip-btn${id === f ? ' on' : ''}" role="tab" aria-selected="${id === f}" href="#/objects?f=${id}">${n} · ${id === 'all' ? all.length : all.filter((o) => o.status === id).length}</a>`).join('')}</div>
${list.length ? `<div class="cols">${list.map(card).join('')}</div>` : '<div class="card label" style="text-align:center">Здесь пока пусто</div>'}
</div>`;
  }
};
