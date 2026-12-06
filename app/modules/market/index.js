import { backLink, esc } from '../../core/ui.js';
import { listObjects, isDemoObject, rub } from '../../core/objects.js';
import { label } from '../../core/object-rules.js';
import { groupStats, sample } from '../../core/market.js';

const DEMO_KEY = 'cube-market-demo';
const roomsOf = (d) => (d.kind === 'flat' ? (d.rooms === '0' ? 'Студии' : `${d.rooms === '4' ? '4+' : d.rooms}-комнатные`) : String(label('kind', d.kind) || 'Другое'));
// Свой объект перекрывает демо с тем же id (правка демо-объекта)
const unique = () => [...new Map(listObjects().reverse().map((o) => [o.id, o])).values()];

const table = (rows) => rows.map((r) => `<div class="tool-detail-line market-row">
  <span><b>${esc(r.key)}</b><span class="label">Объектов: ${r.count}</span></span>
  <span class="market-nums"><strong>${rub(r.median)} / м²</strong><span class="label">${r.count > 1 ? `от ${rub(r.min)} до ${rub(r.max)}` : 'один объект'}</span></span>
</div>`).join('');

export default {
  id: 'market', title: 'Аналитика рынка', tab: 'tools',
  render() {
    const withDemo = localStorage.getItem(DEMO_KEY) === '1';
    const objects = unique().filter((o) => withDemo || !isDemoObject(o.id));
    const n = sample(objects).length;
    return `<div class="screen tool-detail market"><div>${backLink('#/tools')}<h1 class="h1">Аналитика рынка</h1></div>
      <section class="card"><div class="row-between market-head"><div><h2 class="h2">Цена за м² по вашей базе</h2>
        <p class="label">Медиана — середина ряда: один дорогой объект её не сдвигает. Активных объектов на продажу: ${n}.</p></div>
        <label class="contracts-check"><input type="checkbox" data-demo${withDemo ? ' checked' : ''}> Учитывать демо-объекты</label></div>
        ${n ? '' : '<p class="label">Нет активных объектов на продажу с ценой и площадью. <a class="link" href="#/object-new">Добавить объект ›</a></p>'}
      </section>
      ${n ? `<section class="card"><h2 class="h2">По городам</h2>${table(groupStats(objects, (d) => d.city || 'Город не указан'))}</section>
      <section class="card"><h2 class="h2">По комнатности</h2>${table(groupStats(objects, roomsOf))}</section>
      <p class="label">Сравнение конкретного объекта с рынком — в его карточке. Для точной картины нужно от 2–3 объектов в группе.</p>` : ''}
    </div>`;
  },
  mount(outlet) {
    outlet.querySelector('[data-demo]').addEventListener('change', (e) => {
      try { localStorage.setItem(DEMO_KEY, e.target.checked ? '1' : '0'); } catch { /* без хранилища — до перезагрузки */ }
      dispatchEvent(new Event('cube:refresh'));
    });
  }
};
