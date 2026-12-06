// Карточка объекта: статус на каждой площадке, статистика, характеристики, история цены, управление.
import { icon } from '../../core/icons.js';
import { backLink, esc } from '../../core/ui.js';
import { getObject, listObjects, isDemoObject, totals, archiveObject, STATUS, rub } from '../../core/objects.js';
import { vsMarket } from '../../core/market.js';
import { PLATFORMS, STEPS, visibleFields, label, summary, firstInvalidStep } from '../../core/object-rules.js';
import { isConnected } from '../../core/integrations.js';
import { clients, byId } from '../../core/data.js';
import { faceSvg } from '../../core/avatar.js';
import { matchClients, REACTIONS } from '../../core/client-logic.js';
import { linksForObject, setLink, removeLink, addEvent } from '../../core/client-links.js';

// Покупатели и продавец объекта: связанные карточки клиентов + кто подходит по запросу
function people(o) {
  const links = linksForObject(o.id);
  const seller = links.find((l) => l.role === 'seller');
  const buyers = links.filter((l) => l.role === 'buyer');
  const have = new Set(buyers.map((l) => l.clientId));
  const fit = matchClients(o, clients).filter((m) => !have.has(m.client.id)).slice(0, 4);
  const who = (c, extra) => `<div class="ob-person"><span class="avatar face" style="width:36px;height:36px" data-peek="${esc(c.id)}">${faceSvg(c.name)}</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><button class="peek-name" data-peek="${esc(c.id)}" style="align-self:flex-start">${esc(c.name)}</button>${extra}</span>`;
  const status = (k) => (REACTIONS.find(([x]) => x === k) || [, k])[1];
  return `<section class="card ob-people">
    <div class="row-between"><span class="h2">Покупатели</span><span class="label">${buyers.length} в работе</span></div>
    ${buyers.map((l) => { const c = byId(l.clientId); return c ? `${who(c, `<span class="label">${esc(status(l.status))}</span>`)}<button class="ts-x" data-unbuyer="${esc(c.id)}" aria-label="Убрать ${esc(c.name)} из покупателей">×</button></div>` : ''; }).join('') || '<span class="label">Никто из клиентов ещё не смотрит этот объект</span>'}
    ${fit.length ? `<span class="label" style="margin-top:8px">Подходит клиентам</span>${fit.map((m) => `${who(m.client, `<span class="label">${esc(m.why.join(' · '))}</span>`)}<button class="btn" data-offer="${esc(m.client.id)}">Предложить</button></div>`).join('')}` : ''}
    <span class="h2" style="margin-top:8px">Продавец</span>
    ${seller && byId(seller.clientId) ? `${who(byId(seller.clientId), '<span class="label">собственник</span>')}<button class="ts-x" data-unseller="${esc(seller.clientId)}" aria-label="Убрать продавца">×</button></div>` : `<form class="ob-seller" data-seller><select class="input" name="client" aria-label="Клиент-продавец"><option value="">Выберите клиента</option>${clients.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select><button class="btn">Указать</button></form>`}
  </section>`;
}

const day = (i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }); };

function chart(t) {
  const max = Math.max(1, ...t.byDay);
  return `<div class="ob-chart" role="img" aria-label="Просмотры за 14 дней, всего ${t.views}">${t.byDay.map((v, i) => `<span title="${day(i)}: ${v}"><i class="grow-y" style="--i:${i};height:${Math.round(v / max * 100)}%"></i></span>`).join('')}</div>
  <div class="row-between label"><span>${day(0)}</span><span>сегодня</span></div>`;
}

const value = (f, v) => f.type === 'toggle' ? (v ? 'Да' : 'Нет') : f.options ? label(f.k, v) : f.type === 'number' && f.k === 'price' ? rub(v) : f.type === 'photos' ? `${v.length} шт.` : esc(v);

export default {
  id: 'object', title: 'Объект', tab: 'objects', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render({ id }) {
    const o = getObject(id);
    if (!o) return `<div class="screen">${backLink('#/objects')}<div class="card label">Объект не найден</div></div>`;
    const d = o.data, t = totals(o);
    const ready = firstInvalidStep(d) === STEPS.length - 1;
    const rows = STEPS.flatMap((s) => visibleFields(s, d).filter((f) => f.k !== 'description' && f.k !== 'photos' && d[f.k] !== undefined && d[f.k] !== '').map((f) => `<div class="ob-row"><span class="label">${f.label}</span><span>${value(f, d[f.k])}</span></div>`)).join('');
    return `<div class="screen web ob">
<div class="row-between">${backLink('#/objects')}<span class="label">Создан ${esc(o.createdAt)}</span></div>
<header class="ob-head">
  <div class="ob-photo">${d.photos?.[0] ? `<img src="${d.photos[0]}" alt="Фото объекта">` : icon('building', 36)}</div>
  <div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 260px">
    <span class="h1">${d.price ? rub(d.price) : 'Цена не указана'}</span>
    <span style="font-size:15px">${esc(summary(d))}</span>
    <span class="label" style="font-size:13px">${esc([d.complex, d.building, d.city, d.address].filter(Boolean).join(' · '))}</span>
    ${(() => { // Объект против рынка: медиана цены за м² похожих объектов своей базы (демо — только для демо)
      const m = d.deal === 'sale' && vsMarket(o, listObjects().filter((x) => isDemoObject(o.id) || !isDemoObject(x.id)));
      return m ? `<span class="ob-market ${m.diff > 5 ? 'up' : m.diff < -5 ? 'down' : ''}">${m.diff === 0 ? 'По рынку' : `${m.diff > 0 ? 'Дороже' : 'Дешевле'} рынка на ${Math.abs(m.diff)}%`} · медиана ${rub(m.median)} / м² по ${m.count} ${m.scope === 'rooms' ? 'похожим' : 'объектам города'} <a class="link" href="#/market">Аналитика ›</a></span>` : '';
    })()}
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">
      <a class="btn primary" href="#/object-new?id=${o.id}">${icon('edit', 18)} ${ready ? 'Редактировать' : 'Дозаполнить'}</a>
      <a class="btn ghost" href="#/promo?object=${encodeURIComponent(o.id)}">Объявление</a>
      ${o.status === 'active' ? '<button class="btn ghost" data-archive>Снять с публикации</button>' : ''}
    </div>
  </div>
</header>

<div class="ob-grid">
  ${people(o)}
  <section class="card">
    <div class="row-between"><span class="h2">Площадки</span><span class="label">статус выгрузки</span></div>
    ${PLATFORMS.map(([p, n]) => {
      const s = o.pubs?.[p];
      const [l, c] = s ? STATUS[s.status] : [isConnected(p) ? 'Не выгружен' : 'Не подключена', 'var(--mu)'];
      const v = s && isConnected(p) ? s.views.reduce((a, b) => a + b, 0) : 0;
      return `<div class="ob-pub"><span class="ob-mark">${n[0]}</span><div style="flex:1;min-width:0"><b style="font-weight:500">${n}</b><div style="font-size:12px;color:${c}">${l}${s?.reason ? ' · ' + esc(s.reason) : ''}</div></div>${s && isConnected(p) ? `<div class="ob-nums"><span><b>${v}</b>просм.</span><span><b>${s.contacts}</b>конт.</span><span><b>${s.favorites}</b>избр.</span><span><b>${s.calls}</b>звонки</span></div>` : (isConnected(p) ? '' : `<a href="#/integrations" class="label" style="color:var(--link)">Подключить ›</a>`)}</div>`;
    }).join('')}
  </section>

  <section class="card">
    <div class="row-between"><span class="h2">Статистика</span><span class="label">14 дней · подключённые площадки · пример</span></div>
    <div class="ob-kpi">
      <div><b>${t.views}</b><span>просмотров</span></div><div><b>${t.contacts}</b><span>контактов</span></div>
      <div><b>${t.favorites}</b><span>в избранном</span></div><div><b>${t.calls}</b><span>звонков</span></div>
    </div>
    ${chart(t)}
    <span class="label">Конверсия просмотр → контакт: <b style="color:var(--tx)">${t.conv}%</b></span>
  </section>

  <section class="card">
    <span class="h2">Характеристики</span>
    ${rows || '<span class="label">Не заполнено</span>'}
  </section>

  <section class="card">
    <span class="h2">Описание</span>
    <p style="margin:0;white-space:pre-line">${d.description ? esc(d.description) : '<span class="label">Описания нет — без него площадки не примут объявление</span>'}</p>
    ${o.priceHistory?.length ? `<span class="h2" style="margin-top:8px">История цены</span>${o.priceHistory.map(([dt, p]) => `<div class="ob-row"><span class="label">${esc(dt)}</span><span>${rub(p)}</span></div>`).join('')}` : ''}
  </section>
</div>
</div>`;
  },

  mount(root, { id }) {
    const o = getObject(id);
    const redraw = () => dispatchEvent(new Event('cube:refresh'));
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-seller]')) return;
      e.preventDefault();
      const cid = e.target.elements.client.value;
      if (!cid) return;
      setLink(cid, id, { role: 'seller', status: 'shown' });
      addEvent(cid, 'object', `Продаёт: ${summary(o.data)}`, id);
      redraw();
    });
    root.addEventListener('click', (e) => {
      const offer = e.target.closest('[data-offer]');
      if (offer) { setLink(offer.dataset.offer, id, { role: 'buyer', status: 'match' }); addEvent(offer.dataset.offer, 'object', `В подборку: ${summary(o.data)}`, id); redraw(); return; }
      const ub = e.target.closest('[data-unbuyer]');
      if (ub) { removeLink(ub.dataset.unbuyer, id, 'buyer'); redraw(); return; }
      const us = e.target.closest('[data-unseller]');
      if (us) { removeLink(us.dataset.unseller, id, 'seller'); redraw(); return; }
      if (!e.target.closest('[data-archive]')) return;
      if (!confirm('Снять объект с публикации на всех площадках? Его можно будет опубликовать снова.')) return;
      archiveObject(id);
      dispatchEvent(new Event('cube:refresh'));
    });
  }
};
