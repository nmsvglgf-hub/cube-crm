// Окно «Новая задача»: поля задачи и привязка карточки клиента.
// Открывается с любого экрана: элемент с data-new-task (можно data-new-task="<id клиента>").
// На телефоне — шторка снизу, шире — окно по центру.
import { icon } from './icons.js';
import { faceSvg } from './avatar.js';
import { esc, dismissable } from './ui.js';
import { clients, STAGES, byId } from './data.js';
import { haptic } from './telegram.js';
import { getUi } from './store.js';
import { downloadIcs } from './calendar.js';
import { addTask } from './tasks.js';
import { KINDS, REPEATS, iso, shortName } from './task-logic.js';

const REMIND = [['', 'Без напоминания'], ['15', 'За 15 минут'], ['60', 'За час'], ['1440', 'За день']];
const dayOffset = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

const clientCard = (c) => `<div class="ts-client">
  <span class="avatar face" style="width:40px;height:40px">${faceSvg(c.name)}</span>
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

// preset — заполнение из ленты дня или быстрой фразы: { date, time, title, kind, address }
export function openTaskSheet(clientId = '', preset = {}) {
  dlg?.remove();
  dlg = document.createElement('dialog');
  dlg.className = 'ts';
  dlg.setAttribute('aria-labelledby', 'ts-title');
  dlg.innerHTML = `<form method="dialog" novalidate>
  <div class="row-between"><b id="ts-title" class="h2">Новая задача</b><button type="button" class="ts-x" data-close aria-label="Закрыть">×</button></div>

  <label class="ts-f"><span class="label">Что сделать</span>
    <input class="input" name="title" required maxlength="140" autocomplete="off" value="${esc(preset.title || '')}" placeholder="Например: позвонить, обсудить взнос"></label>

  <div class="ts-f"><span class="label">Тип</span>${chips('kind', KINDS, preset.kind || 'call')}</div>

  <div class="ts-f"><span class="label">Клиент</span>
    <div data-client-slot></div>
    <div data-picker style="position:relative">
       <input class="input" data-search role="combobox" aria-expanded="false" aria-controls="ts-results" style="width:100%" placeholder="Найти по имени или телефону" autocomplete="off" aria-label="Найти клиента">
      <div class="ts-list" id="ts-results" data-results hidden></div>
    </div>
  </div>

  <div class="ts-row">
    <div class="ts-f" style="flex:2 1 220px"><span class="label">Когда</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="ts-chip-btn on" data-day="0">Сегодня</button><button type="button" class="ts-chip-btn" data-day="1">Завтра</button>
        <input class="input" type="date" name="date" value="${preset.date || dayOffset(0)}" min="${dayOffset(0)}" aria-label="Дата" style="flex:1;min-width:140px">
      </div></div>
    <label class="ts-f" style="flex:1 1 110px"><span class="label">Время</span><input class="input" type="time" name="time" step="900" value="${esc(preset.time || '')}"></label>
  </div>

  <div class="ts-row">
    <label class="ts-f" style="flex:1 1 180px"><span class="label">Напомнить</span>
      <select class="input" name="remind">${REMIND.map(([v, l]) => `<option value="${v}"${v === '60' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="ts-f" style="flex:1 1 180px"><span class="label">Повтор</span>
      <select class="input" name="repeat">${REPEATS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
  </div>

  <div class="ts-row">
    <label class="ts-f" style="flex:2 1 220px"><span class="label">Адрес · для показа и встречи, попадёт в маршрут</span>
      <input class="input" name="address" maxlength="160" autocomplete="street-address" value="${esc(preset.address || '')}" placeholder="Например: Мытищи, ул. Колпакова, 10"></label>
    <label class="ts-f ts-switch" style="flex:1 1 140px"><input type="checkbox" name="important"><span class="ts-knob" aria-hidden="true"></span><span>Важная</span></label>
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
    hideResults();
    search.value = '';
    hint();
  };
  // Подсказка в поле «Что сделать» из типа и клиента
  const hint = () => {
    const kind = f.elements.kind.value;
    title.placeholder = client ? `${Object.fromEntries(KINDS)[kind]} — ${shortName(client.name)}` : 'Например: позвонить, обсудить взнос';
  };
  let offResults = () => {};
  const hideResults = () => { offResults(); offResults = () => {}; results.hidden = true; search.setAttribute('aria-expanded', 'false'); };
  const showResults = () => {
    const q = search.value.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const found = clients.filter((c) => !q || c.name.toLowerCase().includes(q) || (digits && c.phone.replace(/\D/g, '').includes(digits))).slice(0, 5);
    results.innerHTML = found.length
      ? found.map((c) => `<button type="button" data-pick="${c.id}"><span class="avatar face" style="width:28px;height:28px">${faceSvg(c.name)}</span><span style="flex:1;text-align:left">${esc(c.name)}</span><span class="label">${STAGES[c.stage]}</span></button>`).join('')
      : '<div class="label" style="padding:10px 12px">Клиент не найден</div>';
    if (results.hidden) { results.hidden = false; search.setAttribute('aria-expanded', 'true'); offResults = dismissable(picker, hideResults); }
  };
  const close = () => { hideResults(); dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); }, 200); };

  search.addEventListener('input', showResults);
  search.addEventListener('focus', showResults);
  f.addEventListener('change', (e) => { if (e.target.name === 'kind') hint(); if (e.target.name === 'date') syncDays(); });
  const syncDays = () => dlg.querySelectorAll('[data-day]').forEach((b) => b.classList.toggle('on', f.elements.date.value === dayOffset(+b.dataset.day)));

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return close(); // нажали на затемнение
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
    const t = addTask({
      title: text, kind: f.elements.kind.value, clientId: client?.id || '',
      date: f.elements.date.value, time: f.elements.time.value, remind: f.elements.remind.value,
      repeat: f.elements.repeat.value, address: f.elements.address.value.trim(),
      important: f.elements.important.checked, note: f.elements.note.value.trim()
    });
    // Внутри нажатия «Создать» — иначе телефон не откроет файл.
    if (getUi().calendarAuto) downloadIcs([t], 'cube-crm-задача.ics');
    haptic('medium');
    close();
    if (location.hash.startsWith('#/day-plan')) dispatchEvent(new Event('cube:refresh'));
    else location.hash = '#/day-plan';
  });

  setClient(client);
  syncDays();
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('in'));
  if (!matchMedia('(pointer: coarse)').matches) title.focus();
}
