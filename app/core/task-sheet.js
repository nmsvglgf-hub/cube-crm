// Окно «Новая задача»: поля задачи и привязка карточки клиента.
// Открывается с любого экрана: элемент с data-new-task (можно data-new-task="<id клиента>").
// На телефоне — шторка снизу, шире — окно по центру.
import { icon } from './icons.js';
import { esc } from './ui.js';
import { clients, tasks, STAGES, byId, initials } from './data.js';
import { haptic } from './telegram.js';

const KINDS = [['call', 'Звонок'], ['meet', 'Встреча'], ['show', 'Показ'], ['docs', 'Документы'], ['msg', 'Написать'], ['other', 'Другое']];
const REMIND = [['', 'Без напоминания'], ['15', 'За 15 минут'], ['60', 'За час'], ['1440', 'За день']];
const KEY = 'cube-tasks';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOffset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const shortName = (name) => { const [a, b] = name.split(' '); return b ? `${a} ${b[0]}.` : a; };

// Сохранённая задача → строка плана дня (формат core/data.js tasks)
function toPlan(t) {
  const today = dayOffset(0);
  const when = t.date === today ? '' : t.date === dayOffset(1) ? 'завтра' : new Date(t.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  return { ...t, time: [when, t.time].filter(Boolean).join(' ') || 'сегодня', overdue: t.date < today };
}

function loadSaved() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save(t) {
  const all = loadSaved();
  all.push(t);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* без хранилища — до перезагрузки */ }
}
// Задачи, созданные раньше, — в общий список при запуске
tasks.unshift(...loadSaved().map(toPlan));

const clientCard = (c) => `<div class="ts-client">
  <span class="avatar" style="width:40px;height:40px">${esc(initials(c.name))}</span>
  <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
    <b style="font-weight:500">${esc(c.name)}</b>
    <span class="label">${STAGES[c.stage]} · ${esc(c.budget)} · ${esc(c.loc)}</span>
    <span class="label">${esc(c.phone)} · ${esc(c.next)}</span>
  </span>
  <span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
    <button type="button" class="ts-x" data-unlink aria-label="Отвязать клиента">×</button>
    <a href="#/client?id=${c.id}" data-close style="font-size:12px;color:var(--link);font-weight:500;white-space:nowrap">Карточка ›</a>
  </span>
</div>`;

const chips = (name, list, value) => `<div class="ts-chips" role="radiogroup">${list.map(([v, l]) =>
  `<label class="ts-chip"><input type="radio" name="${name}" value="${v}"${v === value ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>`;

let dlg = null;

export function openTaskSheet(clientId = '') {
  dlg?.remove();
  dlg = document.createElement('dialog');
  dlg.className = 'ts';
  dlg.setAttribute('aria-labelledby', 'ts-title');
  dlg.innerHTML = `<form method="dialog" novalidate>
  <div class="row-between"><b id="ts-title" class="h2">Новая задача</b><button type="button" class="ts-x" data-close aria-label="Закрыть">×</button></div>

  <label class="ts-f"><span class="label">Что сделать</span>
    <input class="input" name="title" required maxlength="140" autocomplete="off" placeholder="Например: позвонить, обсудить взнос"></label>

  <div class="ts-f"><span class="label">Тип</span>${chips('kind', KINDS, 'call')}</div>

  <div class="ts-f"><span class="label">Клиент</span>
    <div data-client-slot></div>
    <div data-picker style="position:relative">
      <input class="input" data-search style="width:100%" placeholder="Найти по имени или телефону" autocomplete="off" aria-label="Найти клиента">
      <div class="ts-list" data-results hidden></div>
    </div>
  </div>

  <div class="ts-row">
    <div class="ts-f" style="flex:2 1 220px"><span class="label">Когда</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="ts-chip-btn on" data-day="0">Сегодня</button><button type="button" class="ts-chip-btn" data-day="1">Завтра</button>
        <input class="input" type="date" name="date" value="${dayOffset(0)}" min="${dayOffset(0)}" aria-label="Дата" style="flex:1;min-width:140px">
      </div></div>
    <label class="ts-f" style="flex:1 1 110px"><span class="label">Время</span><input class="input" type="time" name="time" step="900"></label>
  </div>

  <div class="ts-row">
    <label class="ts-f" style="flex:1 1 180px"><span class="label">Напомнить</span>
      <select class="input" name="remind">${REMIND.map(([v, l]) => `<option value="${v}"${v === '60' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="ts-f ts-switch" style="flex:1 1 180px"><input type="checkbox" name="important"><span class="ts-knob" aria-hidden="true"></span><span>Важная</span></label>
  </div>

  <label class="ts-f"><span class="label">Комментарий</span><textarea class="input" name="note" rows="2" maxlength="500" placeholder="Детали для себя"></textarea></label>

  <div class="ts-err" data-err role="alert"></div>
  <div class="ts-row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Отмена</button><button class="btn primary" data-save>${icon('checklist', 18)} Создать задачу</button></div>
</form>`;
  document.body.appendChild(dlg);

  const f = dlg.querySelector('form');
  const slot = dlg.querySelector('[data-client-slot]');
  const picker = dlg.querySelector('[data-picker]');
  const search = dlg.querySelector('[data-search]');
  const results = dlg.querySelector('[data-results]');
  const title = f.elements.title;
  let client = byId(clientId) || null;

  const setClient = (c) => {
    client = c;
    slot.innerHTML = c ? clientCard(c) : '';
    picker.hidden = !!c;
    results.hidden = true;
    search.value = '';
    hint();
  };
  // Подсказка в поле «Что сделать» из типа и клиента
  const hint = () => {
    const kind = f.elements.kind.value;
    title.placeholder = client ? `${Object.fromEntries(KINDS)[kind]} — ${shortName(client.name)}` : 'Например: позвонить, обсудить взнос';
  };
  const showResults = () => {
    const q = search.value.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const found = clients.filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.replace(/\D/g, '').includes(digits))).slice(0, 5);
    results.innerHTML = found.length
      ? found.map((c) => `<button type="button" data-pick="${c.id}"><span class="avatar" style="width:28px;height:28px;font-size:var(--fs-xs)">${esc(initials(c.name))}</span><span style="flex:1;text-align:left">${esc(c.name)}</span><span class="label">${STAGES[c.stage]}</span></button>`).join('')
      : '<div class="label" style="padding:10px 12px">Клиент не найден</div>';
    results.hidden = false;
  };
  const close = () => { dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); }, 200); };

  search.addEventListener('input', showResults);
  search.addEventListener('focus', showResults);
  f.addEventListener('change', (e) => { if (e.target.name === 'kind') hint(); if (e.target.name === 'date') syncDays(); });
  const syncDays = () => dlg.querySelectorAll('[data-day]').forEach((b) => b.classList.toggle('on', f.elements.date.value === dayOffset(+b.dataset.day)));

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return close(); // нажали на затемнение
    if (!e.target.closest('[data-picker]')) results.hidden = true;
    const pick = e.target.closest('[data-pick]');
    if (pick) { setClient(byId(pick.dataset.pick)); haptic('light'); return; }
    if (e.target.closest('[data-unlink]')) { setClient(null); search.focus(); return; }
    const day = e.target.closest('[data-day]');
    if (day) { f.elements.date.value = dayOffset(+day.dataset.day); syncDays(); return; }
    if (e.target.closest('[data-close]')) close();
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = title.value.trim() || (client ? title.placeholder : '');
    const err = dlg.querySelector('[data-err]');
    if (!text) { err.textContent = 'Напишите, что нужно сделать, или выберите клиента'; title.focus(); return; }
    if (!f.elements.date.value) { err.textContent = 'Укажите дату'; f.elements.date.focus(); return; }
    const t = {
      id: 'u' + Date.now(), title: text, kind: f.elements.kind.value, clientId: client?.id || '',
      date: f.elements.date.value, time: f.elements.time.value, remind: f.elements.remind.value,
      important: f.elements.important.checked, note: f.elements.note.value.trim()
    };
    save(t);
    tasks.unshift(toPlan(t));
    haptic('medium');
    close();
    if (location.hash.startsWith('#/day-plan')) dispatchEvent(new Event('cube:refresh'));
    else location.hash = '#/day-plan';
  });

  setClient(client);
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('in'));
  if (!matchMedia('(pointer: coarse)').matches) title.focus();
}
