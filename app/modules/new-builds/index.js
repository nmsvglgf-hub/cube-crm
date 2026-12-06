// Новостройки: объекты первички из своей базы + условия застройщиков.
// shortcut: внешнего каталога новостроек нет; когда подключим поставщика — добавить сюда поиск по ЖК.
import { backLink, esc } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { listObjects, rub } from '../../core/objects.js';
import { summary } from '../../core/object-rules.js';
import { offers } from '../../core/data.js';

export default {
  id: 'new-builds', title: 'Новостройки', tab: 'tools',
  render() {
    const seen = new Set();
    const mine = listObjects().filter((o) => o.data.market === 'new' && o.status !== 'archived' && !seen.has(o.id) && seen.add(o.id));
    return `<div class="screen tool-detail"><div>${backLink('#/tools')}<h1 class="h1">Новостройки</h1></div>
      <section class="card"><div class="row-between"><h2 class="h2">В вашей базе</h2><a class="link" href="#/object-new">Добавить ›</a></div>
        ${mine.length ? mine.map((o) => `<a class="tool-detail-line row-between nb-row" href="#/object?id=${encodeURIComponent(o.id)}">
          <span><b>${esc(o.data.complex || summary(o.data))}</b><span class="label">${esc([summary(o.data), o.data.city, o.data.deadline && `сдача ${o.data.deadline}`].filter(Boolean).join(' · '))}</span></span>
          <strong>${o.data.price ? rub(o.data.price) : '—'}</strong></a>`).join('') : '<p class="label">Объектов в новостройках пока нет.</p>'}
      </section>
      <section class="card"><div class="row-between"><h2 class="h2">Условия застройщиков</h2><a class="link" href="#/offers">Все условия ›</a></div>
        ${offers.map((o) => `<div class="tool-detail-line nb-offer"><span style="color:var(--link)">${icon('tag', 20)}</span><span><b>${esc(o.title)}</b><span class="label">${esc(o.meta)}</span><span class="label">Подходит: ${esc(o.clients)}</span></span></div>`).join('')}
      </section>
      <p class="label">Рассчитать рассрочку против ипотеки для клиента — <a class="link" href="#/calc">в калькуляторе ›</a></p>
    </div>`;
  }
};
