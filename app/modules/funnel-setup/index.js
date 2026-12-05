// Настройка своей воронки: этапы, порядок, вероятность сделки и норма дней на этапе.
// Первый этап — вход новых клиентов, последний — закрепление (клиенты появляются в «Сделках»).
import { backLink, esc } from '../../core/ui.js';
import { haptic } from '../../core/telegram.js';
import { clients } from '../../core/data.js';
import { funnel, saveFunnel, funnelMoves, DEFAULT_FUNNEL } from '../../core/funnel.js';
import { normalizeFunnel, FUNNEL_LIMITS } from '../../core/funnel-logic.js';

// Готовые шаблоны — отправная точка, дальше агент правит под себя
const TEMPLATES = [
  ['Базовая', DEFAULT_FUNNEL],
  ['Вторичка', [['Лид', 10, 3], ['Консультация', 20, 5], ['Показы', 40, 14], ['Торг', 60, 7], ['Задаток', 85, 10], ['Сделка', 95, 14]]],
  ['Аренда', [['Заявка', 15, 2], ['Подбор', 35, 5], ['Показ', 60, 5], ['Договор', 90, 3]]],
  ['Продажа квартиры клиента', [['Собственник', 10, 5], ['Оценка', 25, 7], ['Договор с агентом', 45, 7], ['Реклама и показы', 60, 30], ['Задаток', 90, 10]]]
];
// Шаблон занимает места текущих этапов по порядку, последний — место закрепления:
// клиенты остаются примерно на своей стадии, а не падают все в первый этап.
function fromTemplate(list) {
  const ids = funnel().map((s) => s.id), last = list.length - 1;
  return list.map((s, i) => {
    const [name, p, stuck] = Array.isArray(s) ? s : [s.name, s.p, s.stuck];
    const id = i === last ? ids[ids.length - 1] : i < ids.length - 1 ? ids[i] : `t${Date.now().toString(36)}${i}`;
    return { id, name, p, stuck };
  });
}

export default {
  id: 'funnel-setup', title: 'Своя воронка', tab: 'profile', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen fs">
<div class="row-between">${backLink('#/kanban')}</div>
<div><h1 class="h1">Своя воронка</h1><span class="label">Этапы под ваш способ работы. Вероятность нужна для прогноза комиссии, норма — чтобы видеть застрявших. Этап с «аванс», «бронь» или «задаток» в названии открывает «Сделки». После последнего этапа клиент уходит в «Закрытые», выпавшие — в «Отложено до», «Не выходит на связь» и «Срыв».</span></div>
<span class="label">Начать с шаблона</span>
<div class="fs-tpl" role="group" aria-label="Шаблоны">${TEMPLATES.map(([n], i) => `<button type="button" class="ts-chip-btn" data-tpl="${i}">${n}</button>`).join('')}</div>
<div class="fs-list" data-list></div>
<button type="button" class="btn ghost" data-add>＋ Добавить этап</button>
<span class="err" data-err aria-live="polite"></span>
<div class="fs-save"><button type="button" class="btn ghost" data-reset>Как было</button><button type="button" class="btn primary" data-save>Сохранить воронку</button></div>
<span class="label fs-ok" data-ok role="status"></span>
</div>`;
  },

  mount(root) {
    const $ = (s) => root.querySelector(s);
    const ev = new AbortController();
    let draft = funnel().map((s) => ({ ...s }));

    // Текущие значения полей → в черновик (перед любой перестройкой списка)
    const pull = () => root.querySelectorAll('[data-row]').forEach((r, i) => {
      draft[i].name = r.querySelector('[data-name]').value;
      draft[i].p = r.querySelector('[data-p]').value;
      draft[i].stuck = r.querySelector('[data-stuck]').value;
    });
    const count = (i) => { const id = funnel().findIndex((s) => s.id === draft[i].id); return id < 0 ? 0 : clients.filter((c) => c.stage === id).length; };
    const draw = () => {
      const n = draft.length;
      $('[data-list]').innerHTML = draft.map((s, i) => `<div class="card fs-row" data-row="${i}">
  <div class="fs-top"><span class="fs-num">${i + 1}</span>
    <input class="input" data-name value="${esc(s.name)}" maxlength="${FUNNEL_LIMITS.name}" aria-label="Название этапа ${i + 1}" placeholder="Название этапа">
    <button type="button" class="icon-btn" data-up="${i}" aria-label="Выше"${i ? '' : ' disabled'}>↑</button>
    <button type="button" class="icon-btn" data-down="${i}" aria-label="Ниже"${i < n - 1 ? '' : ' disabled'}>↓</button>
    <button type="button" class="ts-x" data-del="${i}" aria-label="Удалить этап ${esc(s.name)}"${n > FUNNEL_LIMITS.min ? '' : ' disabled'}>×</button></div>
  <div class="fs-nums">
    <label>Вероятность сделки <span><input class="input" data-p type="number" inputmode="numeric" min="0" max="100" value="${esc(s.p)}"> %</span></label>
    <label>Норма на этапе <span><input class="input" data-stuck type="number" inputmode="numeric" min="1" max="365" value="${esc(s.stuck)}"> дн.</span></label>
  </div>
  <span class="label fs-note">${[i === 0 ? 'Сюда попадают новые клиенты' : '', i === n - 1 ? 'Последний этап, дальше — «Закрытые»' : '', count(i) ? `Сейчас клиентов: ${count(i)}` : ''].filter(Boolean).join(' · ')}</span>
</div>`).join('');
      $('[data-add]').disabled = n >= FUNNEL_LIMITS.max;
    };
    const say = (err, ok = '') => { $('[data-err]').textContent = err; $('[data-ok]').textContent = ok; };

    root.addEventListener('click', (e) => {
      const t = e.target;
      const tpl = t.closest('[data-tpl]');
      if (tpl) { draft = fromTemplate(TEMPLATES[+tpl.dataset.tpl][1]); say('', 'Шаблон подставлен — поправьте и сохраните'); draw(); return; }
      const up = t.closest('[data-up]'), down = t.closest('[data-down]'), del = t.closest('[data-del]');
      if (up || down || del) {
        pull();
        const i = +(up || down || del).dataset[up ? 'up' : down ? 'down' : 'del'];
        if (del) draft.splice(i, 1);
        else { const j = up ? i - 1 : i + 1; [draft[i], draft[j]] = [draft[j], draft[i]]; }
        say(''); draw();
        return;
      }
      if (t.closest('[data-add]')) {
        pull();
        // Новый этап — перед закреплением, с вероятностью между соседями
        const at = draft.length - 1, p = Math.round(((+draft[at - 1]?.p || 0) + (+draft[at].p || 0)) / 2);
        draft.splice(at, 0, { id: 's' + Date.now().toString(36), name: '', p, stuck: 7 });
        draw();
        root.querySelectorAll('[data-name]')[at].focus();
        return;
      }
      if (t.closest('[data-reset]')) { draft = funnel().map((s) => ({ ...s })); say(''); draw(); return; }
      if (t.closest('[data-save]')) {
        pull();
        const check = normalizeFunnel(draft);
        if (check.error) { say(check.error); return; }
        const moves = funnelMoves(check.stages);
        if (moves && !confirm(`Этапы изменились: ${moves} клиент(ов) перейдут на другой этап. С удалённого этапа — на ближайший этап перед ним. Сохранить?`)) return;
        const res = saveFunnel(check.stages);
        if (res.error) { say(res.error); return; }
        draft = res.stages.map((s) => ({ ...s }));
        haptic('medium');
        say('', moves ? `Сохранено. Клиентов перенесено: ${moves}` : 'Сохранено');
        draw();
      }
    }, { signal: ev.signal });
    draw();
    // Корень экрана общий для всех модулей: без снятия обработчиков нажатия сработают дважды
    return () => ev.abort();
  }
};
