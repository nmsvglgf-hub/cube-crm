// Список клиентов (мобильный): сегменты, «здоровье», сортировка, задача всему сегменту, поиск дублей.
// Таблица и канбан — в веб-модулях table и kanban.
import { icon } from '../../core/icons.js';
import { esc } from '../../core/ui.js';
import { faceSvg } from '../../core/avatar.js';
import { clients, STAGES, byId } from '../../core/data.js';
import { haptic } from '../../core/telegram.js';
import { addTask } from '../../core/tasks.js';
import { SEGMENTS, filterClients, findDuplicates, shortNameOf } from '../../core/client-logic.js';
import { clientState, mergeInto } from '../../core/client-links.js';

// Контекст списка — в памяти вкладки, без контактных данных в URL.
let query = '';
let segment = 'all';
let sort = 'attention';
let scroll = 0;
const RANK = { lost: 0, cooling: 1, hot: 2, ok: 3, closed: 4 };
const SORTS = [['attention', 'Сначала требующие внимания'], ['stage', 'По этапу'], ['name', 'По имени']];

function rows() {
  const state = new Map(clients.map((c) => [c.id, clientState(c)]));
  const list = filterClients(clients, { segment, query }, (c) => state.get(c.id));
  const by = {
    attention: (a, b) => RANK[state.get(a.id).health.level] - RANK[state.get(b.id).health.level] || (b.lastTouchDays || 0) - (a.lastTouchDays || 0),
    stage: (a, b) => b.stage - a.stage,
    name: (a, b) => a.name.localeCompare(b.name, 'ru')
  }[sort];
  return { list: [...list].sort(by), state };
}

function card(c, s) {
  return `<a class="card tap cl-row" href="#/client?id=${encodeURIComponent(c.id)}">
  <span class="avatar face" style="width:44px;height:44px">${faceSvg(c.name)}<span class="dot cl-dot" style="background:${s.health.color}" title="${s.health.label}"></span></span>
  <span class="cl-main"><b style="font-weight:500">${esc(c.name)}</b><span class="label">${STAGES[c.stage]} · ${esc(c.budget)} · ${esc(c.loc)}</span>
    <span class="client-next"><span class="cl-badge" style="color:${s.health.color}">${s.health.label}</span> · ${s.next ? esc(s.next.title) : '<span class="client-overdue">нет следующего шага</span>'}</span></span>
  <span style="color:var(--mu)">${icon('next', 18)}</span>
</a>`;
}

export default {
  id: 'clients', title: 'Клиенты', tab: 'clients', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen clients-screen">
<div class="row-between"><h1 class="h1">Клиенты</h1><a class="btn primary" href="#/client?new=1" style="display:flex;align-items:center;gap:6px">${icon('userPlus', 18)}Новый</a></div>
<label class="input" style="display:flex;align-items:center;gap:8px;color:var(--mu)">${icon('search', 18)}<input data-q placeholder="Имя, телефон, район, бюджет" aria-label="Поиск клиента" style="flex:1;border:none;background:transparent;outline:none"></label>
<div class="cl-segs" role="group" aria-label="Сегменты">${SEGMENTS.map(([id, n]) => `<button class="dp-chip${id === segment ? ' on' : ''}" aria-pressed="${id === segment}" data-seg="${id}">${n}</button>`).join('')}</div>
<div class="row-between cl-tools"><span class="label" data-count aria-live="polite"></span>
  <select class="input cl-sort" data-sort aria-label="Сортировка">${SORTS.map(([k, n]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
<div data-dups></div>
<div data-list class="client-list"></div>
<button class="btn ghost" data-bulk hidden>${icon('checklist', 16)} Задача «Отправить подборку» всем в сегменте</button>
<div style="display:flex;gap:8px"><a class="btn ghost" href="#/kanban" style="display:flex;align-items:center">Канбан</a><a class="btn ghost" href="#/table" style="display:flex;align-items:center">Таблица</a></div>
</div>`;
  },

  mount(root) {
    const list = root.querySelector('[data-list]');
    const draw = () => {
      const { list: found, state } = rows();
      list.innerHTML = found.length ? found.map((c) => card(c, state.get(c.id))).join('') : '<div class="label" style="text-align:center;padding:24px">Никого не нашли. Смените сегмент, проверьте написание или добавьте клиента.</div>';
      root.querySelector('[data-count]').textContent = `${found.length} из ${clients.length}`;
      const bulk = root.querySelector('[data-bulk]');
      bulk.hidden = segment === 'all' || !found.length;
      bulk.dataset.ids = found.map((c) => c.id).join(',');
      const dups = findDuplicates(clients);
      root.querySelector('[data-dups]').innerHTML = dups.length ? `<div class="card cl-dups"><b>Похоже на дубли: ${dups.length}</b>${dups.map((p, i) => `<div class="cl-dup"><span style="flex:1">${esc(p.a.name)} и ${esc(p.b.name)} <span class="label">· ${p.reason}</span></span><button class="btn" data-merge="${i}">Объединить</button></div>`).join('')}</div>` : '';
      root.querySelectorAll('[data-seg]').forEach((b) => { b.classList.toggle('on', b.dataset.seg === segment); b.setAttribute('aria-pressed', b.dataset.seg === segment); });
    };
    const field = root.querySelector('[data-q]');
    field.value = query;
    draw();
    const frame = requestAnimationFrame(() => window.scrollTo(0, scroll));
    field.addEventListener('input', (e) => { query = e.target.value; draw(); });
    root.querySelector('[data-sort]').addEventListener('change', (e) => { sort = e.target.value; draw(); });
    root.addEventListener('click', (e) => {
      const sg = e.target.closest('[data-seg]');
      if (sg) { segment = sg.dataset.seg; haptic('light'); draw(); return; }
      const bulk = e.target.closest('[data-bulk]');
      if (bulk) {
        const ids = bulk.dataset.ids.split(',').filter(Boolean);
        const today = new Date().toLocaleDateString('sv-SE');
        ids.forEach((id) => addTask({ title: `Отправить подборку — ${shortNameOf(byId(id)?.name)}`, kind: 'msg', clientId: id, date: today, time: '', remind: '' }));
        haptic('medium');
        bulk.textContent = `Готово: ${ids.length} задач в плане дня`;
        bulk.disabled = true;
        return;
      }
      const m = e.target.closest('[data-merge]');
      if (m) {
        const p = findDuplicates(clients)[+m.dataset.merge];
        if (!p || !confirm(`Объединить «${p.b.name}» в «${p.a.name}»? Задачи, объекты и лента перейдут в карточку «${p.a.name}». Отменить нельзя.`)) return;
        mergeInto(p.a.id, p.b.id);
        haptic('medium');
        draw();
      }
    });
    return () => { cancelAnimationFrame(frame); scroll = window.scrollY; };
  }
};
