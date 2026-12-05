import { backLink, esc } from '../../core/ui.js';
import { listObjects, rub } from '../../core/objects.js';

export default {
  id: 'market', title: 'Аналитика рынка', tab: 'tools',
  render() {
    const unique = new Map();
    for (const object of listObjects()) if (!unique.has(object.id)) unique.set(object.id, object);
    const groups = new Map();
    for (const { status, data } of unique.values()) {
      if (status !== 'active' || data.deal !== 'sale' || !(data.area > 0) || !(data.price > 0)) continue;
      const city = data.city || 'Город не указан';
      const prices = groups.get(city) || [];
      prices.push(data.price / data.area);
      groups.set(city, prices);
    }
    return `<div class="screen tool-detail"><div>${backLink('#/tools')}<h1 class="h1">Аналитика рынка</h1></div>
      <section class="card"><h2 class="h2">Средняя цена за м²</h2>
        <p class="label">По активным объектам на продажу в вашей базе. Демоданные входят в выборку.</p>
        ${[...groups].map(([city, prices]) => `<div class="tool-detail-line row-between"><span><b>${esc(city)}</b><br><span class="label">Объектов: ${prices.length}</span></span><strong>${rub(Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length))} / м²</strong></div>`).join('') || '<p class="label">Добавьте объекты на продажу с ценой и площадью.</p>'}
      </section>
    </div>`;
  }
};
