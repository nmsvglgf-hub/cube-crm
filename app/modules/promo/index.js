import { backLink, esc } from '../../core/ui.js';
import { listObjects, getObject, rub } from '../../core/objects.js';
import { label, summary } from '../../core/object-rules.js';
import { clients, byId } from '../../core/data.js';
import { copyText, shareTelegram } from '../../core/telegram.js';
import { fill, gaps } from '../../core/template-fill.js';
import { cloudSave } from '../../core/cloud.js';

const KEY = 'cube-promo-templates-v1';
const DEFAULTS = [
  { id: 'ad', title: 'Объявление', text: 'Продаётся [тип объекта] в районе [район]. Площадь — [площадь] м², этаж — [этаж]. Цена — [цена]. Напишите, чтобы получить планировку и договориться о просмотре.' },
  { id: 'post', title: 'Пост для соцсетей', text: 'Новый объект в подборке: [тип объекта] в районе [район]. Что выделяет объект: [два преимущества]. Цена — [цена]. Напишите мне за деталями.' },
  { id: 'msg', title: 'Сообщение клиенту', text: 'Здравствуйте, [имя]! Нашёл объект под ваш запрос: [краткое описание]. Цена — [цена]. Если подходит, пришлю планировку и предложу время просмотра.' }
];
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) && v.length ? v : DEFAULTS; } catch { return DEFAULTS; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); cloudSave(KEY); } catch { /* без хранилища — до перезагрузки */ } };

// Значения для [скобок] из объекта и клиента
function values(o, c) {
  const d = o?.data || {};
  const type = !o ? '' : d.kind === 'flat' ? (d.rooms === '0' ? 'студия' : `${d.rooms === '4' ? '4+' : d.rooms}-комнатная квартира`) : String(label('kind', d.kind) || '').toLowerCase();
  const repair = d.repair ? String(label('repair', d.repair)).toLowerCase() : '';
  const pluses = [repair && (/отдел|ремонт/.test(repair) ? repair : `${repair} отделка`), d.mortgage && 'подходит под ипотеку', d.bargain && 'возможен торг', d.kitchen && `кухня ${d.kitchen} м²`].filter(Boolean);
  return {
    'тип объекта': type,
    'район': d.address || d.city || '', // в адресе район уже есть; город — если адреса нет
    'площадь': d.area || '',
    'этаж': d.floor ? `${d.floor} из ${d.floors}` : '',
    'цена': d.price ? rub(d.price) : '',
    'два преимущества': pluses.length >= 2 ? pluses.slice(0, 2).join(' и ') : '',
    'краткое описание': o ? [summary(d), d.complex, d.city].filter(Boolean).join(', ') : '',
    'имя': c?.name?.split(' ')[0] || ''
  };
}

export default {
  id: 'promo', title: 'Промо-материалы', tab: 'tools',
  render(params = {}) {
    const objects = listObjects().filter((o) => o.status !== 'archived');
    const oid = params.object || objects[0]?.id || '', cid = params.client || '';
    return `<div class="screen tool-detail promo"><div>${backLink('#/tools')}<h1 class="h1">Промо-материалы</h1></div>
      <section class="card"><h2 class="h2">Для кого и о чём</h2><div class="tool-detail-grid">
        <label>Объект<select class="input" data-pick="object"><option value="">Без объекта</option>${objects.map((o) => `<option value="${esc(o.id)}"${o.id === oid ? ' selected' : ''}>${esc([summary(o.data), o.data.city].filter(Boolean).join(' · '))}</option>`).join('')}</select></label>
        <label>Клиент<select class="input" data-pick="client"><option value="">Без клиента</option>${clients.map((c) => `<option value="${esc(c.id)}"${c.id === cid ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      </div><p class="label">Данные подставятся в [скобки]. Шаблон можно править — изменения сохраняются.</p></section>
      <div data-templates></div>
      <div class="promo-foot"><button class="btn ghost" type="button" data-add>＋ Свой шаблон</button><button class="btn ghost" type="button" data-reset>Вернуть стандартные</button></div>
    </div>`;
  },
  mount(outlet) {
    const root = outlet.querySelector('.promo');
    const box = root.querySelector('[data-templates]');
    const pick = (k) => root.querySelector(`[data-pick="${k}"]`).value;
    let list = read();
    const vals = () => values(getObject(pick('object')), byId(pick('client')));
    const out = (t) => fill(t.text, vals());
    function draw() {
      box.innerHTML = list.map((t) => `<section class="card promo-item" data-id="${esc(t.id)}">
        <input class="input promo-title" data-edit="title" value="${esc(t.title)}" aria-label="Название шаблона" maxlength="60">
        <label><span class="label">Шаблон</span><textarea class="input" rows="3" data-edit="text">${esc(t.text)}</textarea></label>
        <div class="promo-out" data-out></div><span class="label promo-gaps" data-gaps></span>
        <div class="promo-actions"><button class="btn primary" type="button" data-copy>Копировать</button><button class="btn ghost" type="button" data-tg>Отправить в Telegram</button>${DEFAULTS.some((d) => d.id === t.id) ? '' : '<button class="btn ghost" type="button" data-del>Удалить</button>'}<span class="label" role="status" data-status></span></div>
      </section>`).join('');
      preview();
    }
    function preview() {
      for (const card of box.querySelectorAll('.promo-item')) {
        const text = out(list.find((t) => t.id === card.dataset.id));
        card.querySelector('[data-out]').textContent = text;
        const left = gaps(text);
        card.querySelector('[data-gaps]').textContent = left.length ? `Допишите: ${left.join(', ')}` : '';
      }
    }
    root.addEventListener('change', (e) => { if (e.target.dataset.pick) preview(); });
    box.addEventListener('input', (e) => {
      const key = e.target.dataset.edit, id = e.target.closest('.promo-item')?.dataset.id;
      if (!key || !id) return;
      list = list.map((t) => (t.id === id ? { ...t, [key]: e.target.value } : t));
      write(list);
      preview();
    });
    box.addEventListener('click', async (e) => {
      const card = e.target.closest('.promo-item');
      if (!card) return;
      const t = list.find((x) => x.id === card.dataset.id);
      if (e.target.closest('[data-copy]')) card.querySelector('[data-status]').textContent = await copyText(out(t)) ? 'Скопировано' : 'Не удалось скопировать';
      if (e.target.closest('[data-tg]')) shareTelegram(out(t));
      if (e.target.closest('[data-del]') && confirm(`Удалить шаблон «${t.title}»?`)) { list = list.filter((x) => x !== t); write(list); draw(); }
    });
    root.querySelector('[data-add]').addEventListener('click', () => {
      list = [...list, { id: 'u' + Date.now(), title: 'Мой шаблон', text: 'Здравствуйте, [имя]! [краткое описание], цена — [цена].' }];
      write(list); draw();
      box.lastElementChild.querySelector('[data-edit="title"]').focus();
    });
    root.querySelector('[data-reset]').addEventListener('click', () => {
      if (!confirm('Вернуть стандартные шаблоны? Свои шаблоны и правки удалятся.')) return;
      list = DEFAULTS; write(list); draw();
    });
    draw();
  }
};
