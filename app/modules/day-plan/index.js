// План дня: быстрый ввод (текст и голос), брифинг, «Сейчас», список или лента по часам,
// действия прямо из задачи, перенос одним нажатием, итог и следующий шаг, маршрут показов.
import { backLink, esc, dismissable } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { clients, byId } from '../../core/data.js';
import { haptic } from '../../core/telegram.js';
import { openTaskSheet } from '../../core/task-sheet.js';
import { listTasks, addTask, updateTask, completeTask, reopenTask, rescheduleTask, moveOpen } from '../../core/tasks.js';
import { KINDS, SHIFTS, REPEATS, iso, addDays, shortName, pickNow, parseQuick } from '../../core/task-logic.js';

const KIND = Object.fromEntries(KINDS);
const REPEAT = Object.fromEntries(REPEATS);
const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00–21:00
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
let view = 'list';
let openMenu = '';

const digits = (p = '') => p.replace(/\D/g, '');
const place = (t) => t.address || byId(t.clientId)?.loc || '';
const byTime = (a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0;
const plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;

function dayLabel(date, today) {
  if (date === today) return 'сегодня';
  if (date === addDays(today, 1)) return 'завтра';
  if (date === addDays(today, -1)) return 'вчера';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Действие прямо из задачи: звонок, сообщение, карта, карточка.
function action(t) {
  const c = byId(t.clientId);
  if (t.kind === 'call' && c?.phone) return { href: `tel:+${digits(c.phone)}`, icon: 'phone', label: `Позвонить: ${c.name}` };
  if (t.kind === 'msg' && c?.phone) return { href: `https://wa.me/${digits(c.phone)}?text=${encodeURIComponent(`Здравствуйте, ${c.name.split(' ')[0]}!`)}`, icon: 'send', label: `Написать в WhatsApp: ${c.name}`, ext: true };
  if ((t.kind === 'show' || t.kind === 'meet') && place(t)) return { href: `https://yandex.ru/maps/?text=${encodeURIComponent(place(t))}`, icon: 'building', label: `Адрес на карте: ${place(t)}`, ext: true };
  if (c) return { href: `#/client?id=${c.id}`, icon: 'file', label: `Карточка: ${c.name}` };
  return null;
}
const actionBtn = (t, cls = 'dp-act') => {
  const a = action(t);
  return a ? `<a class="${cls}" href="${esc(a.href)}"${a.ext ? ' target="_blank" rel="noopener"' : ''} aria-label="${esc(a.label)}" title="${esc(a.label)}">${icon(a.icon, 18)}</a>` : '';
};

function row(t, today) {
  const c = byId(t.clientId);
  const meta = [KIND[t.kind], t.repeat && REPEAT[t.repeat].toLowerCase(), t.auto && 'автозадача', t.date !== today && dayLabel(t.date, today)].filter(Boolean).join(' · ');
  return `<div class="dp-task${t.done ? ' done' : ''}" data-id="${esc(t.id)}">
  <div class="dp-row">
    <span class="dp-time">${t.time ? esc(t.time) : ''}</span>
    <button class="chk${t.done ? ' on' : ''}" data-done="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="${t.done ? 'Вернуть в работу' : 'Отметить выполненной'}: ${esc(t.title)}"><i></i></button>
    <span class="dp-body">
      <span class="dp-title">${t.important ? '<span class="dot" style="background:var(--y)" aria-label="Важная"></span>' : ''}${esc(t.title)}</span>
      <span class="dp-meta">${c ? `<button class="peek-name" data-peek="${esc(c.id)}" aria-label="Быстрая карточка: ${esc(c.name)}">${esc(shortName(c.name))}</button>${meta ? ' · ' : ''}` : ''}${esc(meta)}</span>
      ${t.outcome ? `<span class="dp-meta">Итог: ${esc(t.outcome)}</span>` : ''}
    </span>
    ${t.done ? '' : actionBtn(t)}
    ${t.done ? '' : `<button class="dp-more" data-more="${esc(t.id)}" aria-expanded="${openMenu === t.id}" aria-label="Перенести: ${esc(t.title)}">⋯</button>`}
  </div>
  ${openMenu === t.id && !t.done ? `<div class="dp-shift" role="group" aria-label="Перенести">${SHIFTS.map(([k, l]) => `<button class="ts-chip-btn" data-shift="${k}" data-for="${esc(t.id)}">${l}</button>`).join('')}</div>` : ''}
</div>`;
}

function briefing(all, open, now, today) {
  const todays = all.filter((t) => t.date === today);
  const done = todays.filter((t) => t.done).length;
  const overdue = open.filter((t) => t.date < today).length;
  const quiet = clients.filter((c) => !c.outcome && (c.lastTouchDays || 0) >= 14).length;
  const next = open.filter((t) => t.date === today && t.time).sort(byTime)[0];
  const h = now.getHours();
  if (h < 12) return `<b>Доброе утро</b><span>Сегодня ${plural(todays.length, 'задача', 'задачи', 'задач')}${next ? `, первая в ${esc(next.time)} — ${esc(next.title.replace(/\.$/, ''))}` : ''}. ${overdue ? `Просрочено: ${overdue}. ` : ''}${quiet ? `Ждут касания: ${plural(quiet, 'клиент', 'клиента', 'клиентов')}.` : ''}</span>`;
  const left = open.filter((t) => t.date <= today).length;
  if (h >= 18) return `<b>Итог дня</b><span>Сделано ${done} из ${todays.length}.${left ? ` Осталось ${plural(left, 'задача', 'задачи', 'задач')}.` : ' Всё закрыто — отличный день.'}</span>${left ? `<button class="btn" data-move="tomorrow">Перенести ${left} на завтра</button>` : ''}`;
  return `<b>Сделано ${done} из ${todays.length}</b><span>${next ? `Дальше в ${esc(next.time)} — ${esc(next.title.replace(/\.$/, ''))}.` : 'На сегодня по времени больше ничего.'}${overdue ? ` Просрочено: ${overdue}.` : ''}</span>`;
}

function render() {
  const now = new Date(), today = iso(now);
  const all = listTasks();
  const open = all.filter((t) => !t.done);
  const todays = all.filter((t) => t.date === today);
  const done = todays.filter((t) => t.done).length;
  const overdue = open.filter((t) => t.date < today).sort(byTime);
  const todayOpen = open.filter((t) => t.date === today).sort(byTime);
  const later = open.filter((t) => t.date > today && t.date <= addDays(today, 7)).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
  const doneToday = todays.filter((t) => t.done);
  const top = pickNow(all, byId, now);
  const route = todayOpen.filter((t) => (t.kind === 'show' || t.kind === 'meet') && place(t));
  const ring = todays.length ? 195 - 195 * done / todays.length : 195;
  const date = now.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });

  const timeline = `<div class="dp-line">
  ${todayOpen.filter((t) => !t.time).length ? `<div class="label">Без времени</div>${todayOpen.filter((t) => !t.time).map((t) => row(t, today)).join('')}` : ''}
  ${HOURS.map((h) => {
    const hh = String(h).padStart(2, '0');
    const inHour = todays.filter((t) => t.time && t.time.slice(0, 2) === hh).sort(byTime);
    const past = h < now.getHours();
    return `<div class="dp-hour${h === now.getHours() ? ' now' : ''}"><span class="dp-h">${hh}:00</span><div class="dp-slot">${inHour.length ? inHour.map((t) => row(t, today)).join('') : past ? '' : `<button class="dp-free" data-slot="${hh}:00" aria-label="Добавить задачу на ${hh}:00">+ Свободно</button>`}</div></div>`;
  }).join('')}
</div>`;

  const list = `${todayOpen.length ? `<div class="label dp-sec"><span class="dot" style="background:var(--l2)"></span>Сегодня · ${todayOpen.length}</div>${todayOpen.map((t) => row(t, today)).join('')}` : '<div class="card dp-empty">На сегодня задач нет. Добавьте фразой выше или из свободного часа в ленте.</div>'}
${later.length ? `<div class="label dp-sec"><span class="dot" style="background:var(--l1)"></span>Ближайшие 7 дней · ${later.length}</div>${later.map((t) => row(t, today)).join('')}` : ''}`;

  return `<div class="screen dp">
${backLink('#/home')}
<div class="dp-head">
  <svg width="72" height="72" viewBox="0 0 72 72" role="img" aria-label="Сделано ${done} из ${todays.length}"><circle cx="36" cy="36" r="31" fill="none" stroke="var(--ln)" stroke-width="3"/><circle cx="36" cy="36" r="31" fill="none" stroke="var(--l2)" stroke-width="3" stroke-linecap="round" stroke-dasharray="195" stroke-dashoffset="${ring}" transform="rotate(-90 36 36)" style="transition:stroke-dashoffset 600ms var(--ease)"/><text x="36" y="41" text-anchor="middle" font-size="15" font-weight="600" fill="var(--tx)">${done}/${todays.length}</text></svg>
  <div style="flex:1;min-width:0"><div class="label" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${date.charAt(0).toUpperCase() + date.slice(1)}</div><div class="h1">План дня</div></div>
  <button class="btn primary" data-new-task aria-label="Новая задача">${icon('plus', 18)}Задача</button>
</div>

<div class="dp-side">
<form class="card dp-quick" data-quick>
  <label class="label" for="dp-q">Быстро: напишите или скажите задачу</label>
  <div class="dp-qrow">
    <input class="input" id="dp-q" name="q" autocomplete="off" maxlength="200" placeholder="Завтра в 12 показ с Олегом на Ленина 5">
    ${SR ? `<button type="button" class="btn ghost dp-mic" data-mic aria-label="Сказать голосом">${icon('mic', 20)}</button>` : ''}
    <button class="btn primary" aria-label="Добавить задачу">Добавить</button>
  </div>
  <div class="dp-parse" data-parse aria-live="polite"></div>
</form>

<div class="card dp-brief">${briefing(all, open, now, today)}</div>

${top ? `<div class="card tone-sec dp-now">
  <span class="label">Сейчас важнее всего</span>
  <b class="dp-now-t">${esc(top.task.title)}</b>
  ${top.why.length ? `<div class="dp-why">${top.why.map((w) => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
  <div class="dp-now-b">${(() => { const a = action(top.task); return a ? `<a class="btn primary" href="${esc(a.href)}"${a.ext ? ' target="_blank" rel="noopener"' : ''}>${icon(a.icon, 18)} ${esc(a.label.split(':')[0])}</a>` : ''; })()}<button class="btn ghost" data-done="${esc(top.task.id)}">Готово</button></div>
</div>` : ''}

${overdue.length ? `<div class="dp-sec dp-over"><span class="label"><span class="dot" style="background:var(--r)"></span>Просрочено · ${overdue.length}</span><button class="ts-chip-btn" data-move="today">Всё на сегодня</button></div>${overdue.map((t) => row(t, today)).join('')}` : ''}

${route.length ? `<a class="card dp-route" href="https://yandex.ru/maps/?rtext=~${route.map((t) => encodeURIComponent(place(t))).join('~')}&rtt=auto" target="_blank" rel="noopener">
  <span class="dp-route-i">${icon('building', 20)}</span>
  <span style="flex:1;min-width:0"><b>Маршрут на сегодня · ${plural(route.length, 'адрес', 'адреса', 'адресов')}</b><span class="label">${route.map((t) => `${esc(t.time || '—')} ${esc(place(t))}`).join(' → ')}</span></span>
  <span class="label">Карта ›</span>
</a>` : ''}

</div>
<div class="dp-main">
<div class="seg dp-view" role="group" aria-label="Вид"><button data-view="list" class="${view === 'list' ? 'on' : ''}" aria-pressed="${view === 'list'}">Список</button><button data-view="line" class="${view === 'line' ? 'on' : ''}" aria-pressed="${view === 'line'}">Лента по часам</button></div>

${view === 'line' ? timeline : list}

${doneToday.length ? `<details class="dp-donebox"><summary class="label">Выполнено сегодня · ${doneToday.length}</summary>${doneToday.map((t) => row(t, today)).join('')}</details>` : ''}
</div>
</div>`;
}

// Итог выполненной задачи и следующий шаг — чтобы у клиента не оставалось сделки без продолжения.
function askOutcome(task, next, redraw) {
  const c = byId(task.clientId);
  const STEPS = [['', 'Без следующего шага'], ['1', 'Завтра'], ['3', 'Через 3 дня'], ['7', 'Через неделю']];
  const dlg = document.createElement('dialog');
  dlg.className = 'ts';
  dlg.setAttribute('aria-labelledby', 'dp-o-t');
  dlg.innerHTML = `<form method="dialog" novalidate>
  <div class="row-between"><b id="dp-o-t" class="h2">Готово: ${esc(task.title)}</b><button type="button" class="ts-x" data-x aria-label="Закрыть">×</button></div>
  ${next ? `<span class="label">Повторяющаяся задача: следующая — ${esc(dayLabel(next.date, iso(new Date())))}</span>` : ''}
  <label class="ts-f"><span class="label">Чем закончилось</span><textarea class="input" name="outcome" rows="2" maxlength="300" placeholder="Например: готов смотреть 2-к до 12 млн"></textarea></label>
  <div class="ts-f"><span class="label">Следующий шаг${c ? ` с клиентом ${esc(shortName(c.name))}` : ''}</span>
    <div class="ts-chips" role="radiogroup">${STEPS.map(([v, l]) => `<label class="ts-chip"><input type="radio" name="step" value="${v}"${v === (c && !next ? '1' : '') ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
  <label class="ts-f"><span class="label">Что сделать дальше</span><input class="input" name="title" maxlength="140" value="${esc(c ? `Следующий шаг — ${shortName(c.name)}` : '')}"></label>
  <div class="ts-row" style="justify-content:flex-end"><button type="button" class="btn" data-x>Пропустить</button><button class="btn primary">Сохранить</button></div>
</form>`;
  document.body.appendChild(dlg);
  const f = dlg.querySelector('form');
  const close = () => { dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); redraw(); }, 200); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) close(); }); // крестик, «Пропустить» или затемнение
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const outcome = f.elements.outcome.value.trim();
    if (outcome) updateTask(task.id, { outcome });
    const step = f.elements.step.value;
    const title = f.elements.title.value.trim();
    if (step && title) addTask({ title, kind: task.kind === 'show' ? 'msg' : task.kind, clientId: task.clientId, date: addDays(iso(new Date()), +step), time: task.time || '10:00' });
    haptic('medium');
    close();
  });
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('in'));
}

export default {
  id: 'day-plan', title: 'План дня', tab: 'home', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,
  render,

  mount(root) {
    let offMenu = () => {};
    const redraw = () => {
      const y = scrollY, focus = document.activeElement?.dataset?.done || document.activeElement?.dataset?.more;
      offMenu();
      root.innerHTML = render();
      scrollTo(0, y);
      if (focus) root.querySelector(`[data-done="${focus}"],[data-more="${focus}"]`)?.focus();
      // Меню переноса закрывается Esc, нажатием мимо или уходом фокуса
      const box = openMenu && root.querySelector(`.dp-task[data-id="${CSS.escape(openMenu)}"]`);
      offMenu = box ? dismissable(box, () => { offMenu = () => {}; openMenu = ''; redraw(); }) : () => {};
    };
    let quick = null;
    const showParse = (input) => {
      const out = root.querySelector('[data-parse]');
      const text = input.value.trim();
      quick = text ? parseQuick(text, clients, new Date()) : null;
      out.textContent = quick ? [dayLabel(quick.date, iso(new Date())), quick.time, KIND[quick.kind], byId(quick.clientId)?.name, quick.address].filter(Boolean).join(' · ') : '';
    };
    root.addEventListener('input', (e) => { if (e.target.name === 'q') showParse(e.target); });
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-quick]')) return;
      e.preventDefault();
      const input = e.target.elements.q;
      showParse(input);
      if (!quick?.title) { input.focus(); return; }
      addTask({ ...quick, remind: quick.time ? '60' : '' });
      haptic('medium');
      redraw();
      root.querySelector('[name="q"]').focus();
    });

    root.addEventListener('click', (e) => {
      const d = e.target.closest('[data-done]');
      if (d) {
        const id = d.dataset.done;
        const t = listTasks().find((x) => x.id === id);
        if (!t) return;
        haptic('light');
        if (t.done) { reopenTask(id); redraw(); return; }
        const { task, next } = completeTask(id);
        redraw();
        askOutcome(task, next, redraw);
        return;
      }
      const m = e.target.closest('[data-more]');
      if (m) { openMenu = openMenu === m.dataset.more ? '' : m.dataset.more; redraw(); return; }
      const s = e.target.closest('[data-shift]');
      if (s) { rescheduleTask(s.dataset.for, s.dataset.shift); openMenu = ''; haptic('light'); redraw(); return; }
      const mv = e.target.closest('[data-move]');
      if (mv) { const today = iso(new Date()); moveOpen(mv.dataset.move === 'today' ? today : addDays(today, 1), mv.dataset.move === 'today'); haptic('medium'); redraw(); return; }
      const v = e.target.closest('[data-view]');
      if (v) { view = v.dataset.view; redraw(); return; }
      const slot = e.target.closest('[data-slot]');
      if (slot) { openTaskSheet('', { date: iso(new Date()), time: slot.dataset.slot }); return; }
      const mic = e.target.closest('[data-mic]');
      if (mic && SR) {
        const input = root.querySelector('[name="q"]');
        const rec = new SR();
        rec.lang = 'ru-RU';
        rec.interimResults = true;
        mic.classList.add('on');
        mic.setAttribute('aria-label', 'Слушаю…');
        rec.onresult = (ev) => { input.value = [...ev.results].map((r) => r[0].transcript).join(' '); showParse(input); };
        rec.onend = () => { mic.classList.remove('on'); mic.setAttribute('aria-label', 'Сказать голосом'); input.focus(); };
        rec.onerror = rec.onend;
        rec.start();
        haptic('medium');
      }
    });
    return () => offMenu();
  }
};
