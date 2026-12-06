// Воронка: доска этапов. Перенос мышью, долгим нажатием на телефоне или меню «⋯»,
// деньги и прогноз по колонкам, застрявшие, конверсия, закрытие и отказ, фильтры, массовые действия.
import { icon } from '../../core/icons.js';
import { esc, dismissable } from '../../core/ui.js';
import { faceSvg } from '../../core/avatar.js';
import { clients, STAGES, byId } from '../../core/data.js';
import { rub } from '../../core/finance.js';
import { haptic } from '../../core/telegram.js';
import { addTask } from '../../core/tasks.js';
import { openTaskSheet } from '../../core/task-sheet.js';
import { SEGMENTS, filterClients, shortNameOf } from '../../core/client-logic.js';
import { clientState, setStage, closeClient, reopenClient, setDeal, stageEvents } from '../../core/client-links.js';
import { columnStats, conversion, daysInStage, isStuck, dealValue, LOSS_REASONS, lossReport, STAGE_P, OUTCOMES, DROPPED, outcomeLabel, isDue } from '../../core/funnel-logic.js';
import { depositStage } from '../../core/funnel.js';

const SORTS = [['attention', 'Требуют внимания'], ['value', 'По сумме'], ['days', 'Дольше на этапе']];
const RANK = { lost: 0, cooling: 1, hot: 2, ok: 3, closed: 4 };
const money = (n) => (n ? rub(n) : '—');
const digits = (p) => String(p || '').replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7');
const today = () => new Date().toLocaleDateString('sv-SE');
const when = (iso) => new Date(iso + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');

// Контекст доски — в памяти вкладки
let query = '', segment = 'all', sort = 'attention', view = 'board', selecting = false;
let phoneCol = 0; // этап, открытый на телефоне (номер или 'won')
const selected = new Set();

function card(c, s) {
  const d = daysInStage(c), stuck = isStuck(c), n = esc(c.name), id = esc(c.id);
  const late = s.next && s.next.date < today();
  const next = s.next ? `${when(s.next.date)}${s.next.time ? ', ' + esc(s.next.time) : ''} · ${esc(s.next.title)}` : 'Нет следующего шага';
  return `<article class="kb-card${selected.has(c.id) ? ' sel' : ''}" data-card="${id}">
  ${selecting ? `<input type="checkbox" class="kb-check" data-pick="${id}"${selected.has(c.id) ? ' checked' : ''} aria-label="Выбрать: ${n}">` : ''}
  <div class="kb-top">
    <span class="avatar face kb-av" data-peek="${id}" role="button" tabindex="0" aria-label="Быстрая карточка: ${n}">${faceSvg(c.name)}<span class="dot kb-dot" style="background:${s.health.color}" title="${s.health.label}"></span></span>
    <span class="kb-who"><button type="button" class="peek-name" data-peek="${id}">${n}</button><span class="label">${esc(c.budget || 'бюджет не указан')} · ${s.health.label}</span></span>
    <button type="button" class="icon-btn kb-more" data-more="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="Перенести: ${n}">${icon('more', 18)}</button>
  </div>
  <div class="kb-next${!s.next || late ? ' warn' : ''}">${icon('checklist', 14)}<span>${next}</span></div>
  ${d != null ? `<div class="kb-days${stuck ? ' stuck' : ''}">${d} дн. на этапе${stuck ? ' · застрял' : ''}</div>` : ''}
  <div class="kb-act">
    <a class="icon-btn" href="tel:+${digits(c.phone)}" aria-label="Позвонить: ${n}">${icon('phone', 18)}</a>
    <a class="icon-btn" href="https://wa.me/${digits(c.phone)}" target="_blank" rel="noopener" aria-label="Написать: ${n}">${icon('send', 18)}</a>
    <button type="button" class="icon-btn" data-new-task="${id}" aria-label="Задача: ${n}">${icon('checklist', 18)}</button>
    <a class="icon-btn kb-open" href="#/client?id=${encodeURIComponent(c.id)}" aria-label="Открыть карточку: ${n}">${icon('next', 18)}</a>
  </div>
</article>`;
}

export default {
  id: 'kanban', title: 'Воронка', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen web kb">
<div class="kb-head">
  <div><h1 class="h1">Воронка</h1><span class="label kb-sum" data-total aria-live="polite"></span></div>
  <span class="kb-sp"></span>
  <a class="btn ghost" href="#/funnel-setup" aria-label="Настроить воронку">${icon('gear', 16)}<span class="kb-tx">Настроить</span></a>
  <a class="btn ghost" href="#/table" data-table>Таблица</a>
  <button type="button" class="btn ghost" data-select aria-pressed="false">Выбрать</button>
  <a class="btn primary" href="#/client?new=1">Новый клиент</a>
</div>
<div class="seg kb-jump" role="tablist" aria-label="Этапы" data-jump></div>
<div class="kb-tools">
  <label class="input kb-search">${icon('search', 18)}<input data-q placeholder="Имя, телефон, район, бюджет" aria-label="Поиск по воронке"></label>
  <select class="input kb-sort" data-sort aria-label="Сортировка в колонках">${SORTS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
  <button type="button" class="btn ghost" data-view></button>
</div>
<div class="kb-chips" role="group" aria-label="Сегменты" data-segs></div>
<div class="kb-board" data-board></div>
<div data-closed hidden></div>
<span class="label kb-hint" data-hint>Перетащите карточку на другой этап, на телефоне — после долгого нажатия. Или нажмите «⋯».</span>
<div class="kb-zones" data-zones hidden><div class="kb-zone" data-zone="postponed">Отложить до…</div><div class="kb-zone" data-zone="nocontact">Не выходит на связь</div><div class="kb-zone" data-zone="lost">Срыв</div></div>
<div class="kb-bar" data-bulk hidden></div>
<div class="kb-bar" data-snack role="status" hidden></div>
</div>`;
  },

  mount(root) {
    const $ = (s) => root.querySelector(s);
    const board = $('[data-board]');
    const ev = new AbortController(), on = { signal: ev.signal };
    let landed = null, snackTimer = 0, closeMenu = () => {};

    // ── Отрисовка ──
    const draw = () => {
      const open = clients.filter((c) => !c.outcome), wonList = clients.filter((c) => c.outcome?.kind === 'won'), closed = clients.filter((c) => DROPPED.includes(c.outcome?.kind));
      const state = new Map(clients.map((c) => [c.id, clientState(c)]));
      const list = filterClients(open, { segment, query }, (c) => state.get(c.id));
      const by = {
        attention: (a, b) => RANK[state.get(a.id).health.level] - RANK[state.get(b.id).health.level] || (isStuck(b) - isStuck(a)),
        value: (a, b) => dealValue(b) - dealValue(a),
        days: (a, b) => (daysInStage(b) ?? -1) - (daysInStage(a) ?? -1)
      }[sort];
      const conv = conversion(clients, stageEvents());
      const cols = STAGES.map((_, i) => list.filter((c) => c.stage === i).sort(by));
      const stats = cols.map((l, i) => columnStats(l, i));
      const total = columnStats(open, 0);
      $('[data-total]').textContent = `${open.length} в работе · ${money(total.value)} · прогноз комиссии ${money(stats.reduce((s, x) => s + x.forecast, 0))}`;
      $('[data-segs]').innerHTML = SEGMENTS.filter(([id]) => id !== 'pin').map(([id, n]) => `<button type="button" class="ts-chip-btn${id === segment ? ' on' : ''}" aria-pressed="${id === segment}" data-seg="${id}">${n}</button>`).join('');
      // На телефоне этапы — вкладки: видна одна колонка. Вкладка — ещё и цель переноса карточки (data-col / data-zone).
      const tab = (key, label, n, attr) => `<button type="button" role="tab" class="${String(phoneCol) === String(key) ? 'on' : ''}" aria-selected="${String(phoneCol) === String(key)}" data-jump-to="${key}" ${attr} title="${esc(label)}">${esc(label.split(' / ')[0])} <span class="kb-tab-n">${n}</span></button>`;
      $('[data-jump]').innerHTML = STAGES.map((s, i) => tab(i, s, cols[i].length, `data-col="${i}"`)).join('') + tab('won', OUTCOMES.won.label, wonList.length, 'data-zone="won"');
      const due = closed.filter((c) => isDue(c.outcome, today())).length;
      $('[data-view]').textContent = view === 'board' ? `Выпавшие · ${closed.length}${due ? ` · вернуться: ${due}` : ''}` : '‹ К доске';
      $('[data-select]').setAttribute('aria-pressed', selecting);
      $('[data-select]').textContent = selecting ? 'Готово' : 'Выбрать';
      board.hidden = view !== 'board';
      $('[data-hint]').hidden = view !== 'board';
      ['[data-segs]', '[data-jump]', '[data-sort]', '.kb-search'].forEach((k) => { $(k).hidden = view !== 'board'; });
      board.innerHTML = STAGES.map((name, i) => `<section class="kb-col${String(phoneCol) === String(i) ? ' on' : ''}" data-col="${i}" aria-label="${name}">
  <header class="kb-col-h">
    <div class="row-between"><b>${name}</b><span class="kb-count">${stats[i].count}</span></div>
    <span class="label">${money(stats[i].value)} · прогноз ${money(stats[i].forecast)}</span>
    <span class="label kb-conv">${conv[i].next != null ? `→ дальше ${conv[i].next}%` : `вероятность ${Math.round(STAGE_P[i] * 100)}%`}${conv[i].avgDays != null ? ` · ~${conv[i].avgDays} дн. на этапе` : ''}</span>
    ${stats[i].stuck ? `<span class="kb-stuck">Застряли: ${stats[i].stuck}</span>` : ''}
  </header>
  <div class="kb-list">${cols[i].map((c) => card(c, state.get(c.id))).join('') || '<span class="label kb-empty">Пусто</span>'}</div>
</section>`).join('') + `<section class="kb-col kb-won${phoneCol === 'won' ? ' on' : ''}" data-zone="won" aria-label="${OUTCOMES.won.label}">
  <header class="kb-col-h">
    <div class="row-between"><b>${OUTCOMES.won.label}</b><span class="kb-count">${wonList.length}</span></div>
    <span class="label">${money(wonList.reduce((s, c) => s + dealValue(c), 0))} · сделки завершены</span>
  </header>
  <div class="kb-list">${wonList.map(doneCard).join('') || '<span class="label kb-empty">Перетащите сюда клиента после сделки</span>'}</div>
</section>`;
      if (landed) { board.querySelector(`[data-card="${CSS.escape(landed)}"]`)?.classList.add('landed'); landed = null; }
      drawClosed(closed);
      drawBulk();
    };

    // Компактная карточка исхода: «Закрытые» и выпавшие клиенты
    const doneCard = (c) => `<article class="card kb-done${isDue(c.outcome, today()) ? ' due' : ''}">
    <div class="kb-top"><span class="avatar face kb-av" data-peek="${esc(c.id)}" role="button" tabindex="0" aria-label="Быстрая карточка: ${esc(c.name)}">${faceSvg(c.name)}</span>
      <span class="kb-who"><button type="button" class="peek-name" data-peek="${esc(c.id)}">${esc(c.name)}</button><span class="label">${esc(outcomeLabel(c.outcome))} · ${when(c.outcome.at)} · с этапа «${esc(STAGES[c.stage] || '')}»</span></span></div>
    ${isDue(c.outcome, today()) ? '<span class="kb-due">Пора вернуться к клиенту</span>' : ''}
    ${c.outcome.note ? `<span class="label">${esc(c.outcome.note)}</span>` : ''}
    <button type="button" class="btn" data-reopen="${esc(c.id)}">Вернуть в работу</button>
  </article>`;

    const drawClosed = (closed) => {
      const box = $('[data-closed]');
      box.hidden = view !== 'closed';
      if (view !== 'closed') return;
      const rep = lossReport(closed);
      const byDate = (a, b) => String(a.outcome.until || a.outcome.at).localeCompare(String(b.outcome.until || b.outcome.at));
      box.innerHTML = `<div class="kb-closed">
  <span class="label">Выпали из воронки: ${closed.length}. Отложенные вернутся задачей в план дня в свой день.</span>
  ${DROPPED.map((k) => { const list = closed.filter((c) => c.outcome.kind === k).sort(byDate); return `<section class="kb-group"><div class="row-between"><span class="h2">${OUTCOMES[k].label}</span><span class="label">${list.length}</span></div><div class="cols">${list.map(doneCard).join('') || '<span class="label">Нет клиентов</span>'}</div></section>`; }).join('')}
  ${rep.length ? `<section class="card"><span class="h2">Почему срывы</span>${rep.map((r) => { const top = Object.entries(r.stages).sort((a, b) => b[1] - a[1])[0]; return `<div class="row-between kb-reason"><span>${esc(r.reason)}</span><span class="label">${r.count} · чаще на этапе «${STAGES[top[0]]}»</span></div>`; }).join('')}</section>` : ''}
</div>`;
    };

    const drawBulk = () => {
      const bar = $('[data-bulk]');
      bar.hidden = !selecting;
      if (!selecting) return;
      bar.innerHTML = `<b>Выбрано: ${selected.size}</b>
  <select class="input" data-bulk-stage aria-label="Перенести выбранных"${selected.size ? '' : ' disabled'}><option value="">Перенести на этап…</option>${STAGES.map((s, i) => `<option value="${i}">${s}</option>`).join('')}</select>
  <button type="button" class="btn" data-bulk-task${selected.size ? '' : ' disabled'}>${icon('checklist', 16)} Задача всем</button>
  <button type="button" class="btn ghost" data-select>Готово</button>`;
    };

    // ── Подсказка снизу с действием (отмена, поставить показ) ──
    const snack = (text, action) => {
      const bar = $('[data-snack]');
      clearTimeout(snackTimer);
      bar.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" class="btn" data-snack-act>${esc(action[0])}</button>` : ''}`;
      bar.hidden = false;
      bar.onclick = (e) => { if (e.target.closest('[data-snack-act]')) { bar.hidden = true; action[1](); } };
      snackTimer = setTimeout(() => { bar.hidden = true; }, 6000);
    };

    // ── Диалоги: <dialog> с крестиком, затемнением и Esc ──
    const dialog = (html, submit) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'ts kb-dlg';
      dlg.innerHTML = `<form class="kb-dlg-in" novalidate>${html}<span class="err" data-err aria-live="polite"></span></form>`;
      document.body.appendChild(dlg);
      const close = () => { dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); }, 200); };
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) close(); });
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
      dlg.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const err = submit(e.target);
        if (err) dlg.querySelector('[data-err]').textContent = err; else close();
      });
      dlg.showModal();
      requestAnimationFrame(() => dlg.classList.add('in'));
      return dlg;
    };
    const dlgHead = (title) => `<div class="row-between"><span class="h2">${title}</span><button type="button" class="ts-x" data-x aria-label="Закрыть">×</button></div>`;

    // Аванс или бронь: вид, сумма и срок — карточка сразу появится в «Сделках»
    const dealDialog = (c, done, stage) => {
      const d = c.deal || {};
      dialog(`${dlgHead(`${esc(STAGES[stage])} · ${esc(shortNameOf(c.name))}`)}
  <div class="kb-reasons">${['Бронь', 'Аванс'].map((k) => `<label class="ts-chip"><input type="radio" name="kind" value="${k}"${(d.kind || 'Бронь') === k ? ' checked' : ''}><span>${k}</span></label>`).join('')}</div>
  <label class="ts-f"><span class="label">Объект</span><input class="input" name="object" maxlength="140" value="${esc(d.object || [c.type, c.loc].filter(Boolean).join(', '))}"></label>
  <div class="kb-row"><label class="ts-f"><span class="label">Цена</span><input class="input" name="price" maxlength="40" value="${esc(d.price || c.budget || '')}"></label>
  <label class="ts-f"><span class="label">Сумма брони или аванса</span><input class="input" name="sum" maxlength="40" value="${esc(d.sum || '')}" placeholder="50 тыс."></label></div>
  <label class="ts-f"><span class="label">Действует до</span><input class="input" type="date" name="until" min="${today()}" value="${esc(d.untilDate || '')}" required></label>
  <button class="btn primary">Перевести на «${esc(STAGES[stage])}»</button>`, (f) => {
        if (!f.elements.until.value) return 'Укажите, до какого числа действует бронь или аванс';
        setDeal(c.id, { kind: f.elements.kind.value, object: f.elements.object.value.trim(), price: f.elements.price.value.trim(), sum: f.elements.sum.value.trim(), untilDate: f.elements.until.value, step: d.step ?? 0 });
        done();
        return '';
      });
    };

    const lossDialog = (c) => dialog(`${dlgHead(`Срыв · ${esc(shortNameOf(c.name))}`)}
  <span class="label">Причина поможет понять, на каком этапе и почему срываются сделки</span>
  <div class="kb-reasons" role="radiogroup" aria-label="Причина">${LOSS_REASONS.map((r) => `<label class="ts-chip"><input type="radio" name="reason" value="${esc(r)}"><span>${esc(r)}</span></label>`).join('')}</div>
  <label class="ts-f"><span class="label">Комментарий</span><input class="input" name="note" maxlength="160" placeholder="Необязательно"></label>
  <button class="btn primary">Отметить срыв</button>`, (f) => {
      const reason = f.elements.reason.value;
      if (!reason) return 'Выберите причину';
      drop(c.id, 'lost', { reason, note: f.elements.note.value.trim() });
      return '';
    });
    // Отложено до даты: клиенту актуально, но мешают обстоятельства. В этот день вернётся задачей.
    const postponeDialog = (c) => {
      const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE');
      dialog(`${dlgHead(`Отложить · ${esc(shortNameOf(c.name))}`)}
  <span class="label">Вопрос актуален, но мешают обстоятельства. В выбранный день клиент вернётся задачей в план дня.</span>
  <label class="ts-f"><span class="label">Отложено до</span><input class="input" type="date" name="until" min="${tomorrow}" required></label>
  <label class="ts-f"><span class="label">Что случилось</span><input class="input" name="note" maxlength="160" placeholder="Например: ждёт продажу своей квартиры"></label>
  <button class="btn primary">Отложить</button>`, (f) => {
        if (!f.elements.until.value) return 'Укажите, до какого числа отложить';
        if (f.elements.until.value < tomorrow) return 'Дата должна быть не раньше завтра';
        drop(c.id, 'postponed', { until: f.elements.until.value, note: f.elements.note.value.trim() });
        return '';
      });
    };
    // Любой исход: сохранить, перерисовать, дать отменить
    const drop = (id, kind, extra) => {
      const c = closeClient(id, kind, extra);
      haptic('medium');
      draw();
      snack(`${shortNameOf(c.name)}: ${outcomeLabel(c.outcome)}`, ['Отменить', () => { reopenClient(id); landed = id; draw(); }]);
    };
    const outcome = (id, kind) => (kind === 'won' || kind === 'nocontact' ? drop(id, kind) : kind === 'postponed' ? postponeDialog(byId(id)) : lossDialog(byId(id)));

    // ── Действия с этапом ──
    const moveTo = (id, stage) => {
      const c = byId(id);
      if (!c || c.stage === stage) return;
      const from = c.stage, name = shortNameOf(c.name);
      const go = () => {
        setStage(id, stage);
        landed = id;
        haptic('light');
        draw();
        snack(`${name} → ${STAGES[stage]}`, /показ|встреч/i.test(STAGES[stage])
          ? ['Поставить показ', () => openTaskSheet(id, { kind: 'show', title: `Показ — ${name}` })]
          : ['Отменить', () => { setStage(id, from); landed = id; draw(); }]);
      };
      // Аванс или бронь — спросить сумму и срок, клиент сразу появится в «Сделках»
      if (stage === depositStage() && from < stage) dealDialog(c, go, stage); else go();
    };

    // Меню «⋯»: перенос без перетаскивания — для телефона, клавиатуры и экранного диктора
    const openMenu = (btn) => {
      closeMenu();
      const c = byId(btn.dataset.more), top = btn.parentElement;
      const menu = document.createElement('div');
      menu.className = 'kb-menu';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = `${STAGES.map((s, i) => `<button type="button" role="menuitem" data-move="${i}"${i === c.stage ? ' disabled' : ''}>${i === c.stage ? '✓ ' : ''}${s}</button>`).join('')}<hr><button type="button" role="menuitem" data-out="won">В закрытые — сделка завершена</button><hr><button type="button" role="menuitem" data-out="postponed">Отложить до…</button><button type="button" role="menuitem" data-out="nocontact">Не выходит на связь</button><button type="button" role="menuitem" data-out="lost">Срыв…</button>`;
      top.appendChild(menu);
      btn.setAttribute('aria-expanded', 'true');
      const off = dismissable(top, () => { menu.remove(); btn.setAttribute('aria-expanded', 'false'); closeMenu = () => {}; });
      closeMenu = () => { off(); menu.remove(); btn.setAttribute('aria-expanded', 'false'); closeMenu = () => {}; };
      menu.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        closeMenu();
        if (b.dataset.move) moveTo(c.id, +b.dataset.move);
        else outcome(c.id, b.dataset.out);
      });
      menu.querySelector('button:not(:disabled)').focus();
    };

    // ── Перетаскивание: мышь — сразу, палец — после долгого нажатия ──
    let press = null, drag = null, justDragged = false;
    const zones = $('[data-zones]');
    const targetAt = (x, y) => { const el = document.elementFromPoint(x, y); return el?.closest('[data-zone]') || el?.closest('[data-col]'); };
    const hover = () => {
      const t = targetAt(drag.x, drag.y);
      root.querySelectorAll('.kb-col.over, .kb-zone.over').forEach((el) => { if (el !== t) el.classList.remove('over'); });
      t?.classList.add('over');
      drag.ghost.style.translate = `${drag.x - drag.x0}px ${drag.y - drag.y0}px`;
    };
    const tick = () => {
      if (!drag) return;
      const r = board.getBoundingClientRect();
      if (drag.x < r.left + 40) board.scrollLeft -= 12; else if (drag.x > r.right - 40) board.scrollLeft += 12;
      if (drag.y < 64) window.scrollBy(0, -12); else if (drag.y > innerHeight - 64 && zones.hidden) window.scrollBy(0, 12);
      hover();
      drag.raf = requestAnimationFrame(tick);
    };
    const start = () => {
      const el = press.card, r = el.getBoundingClientRect();
      const ghost = el.cloneNode(true);
      ghost.classList.add('kb-ghost');
      Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px' });
      ghost.removeAttribute('data-card');
      document.body.appendChild(ghost);
      el.classList.add('lifted');
      drag = { id: el.dataset.card, el, ghost, x0: press.x, y0: press.y, x: press.x, y: press.y };
      press = null;
      zones.hidden = false;
      board.classList.add('dragging');
      closeMenu();
      haptic('medium');
      drag.raf = requestAnimationFrame(tick);
    };
    const finish = (drop) => {
      if (!drag) return;
      cancelAnimationFrame(drag.raf);
      const t = drop && targetAt(drag.x, drag.y), id = drag.id;
      drag.ghost.remove();
      drag.el.classList.remove('lifted');
      root.querySelectorAll('.over').forEach((el) => el.classList.remove('over'));
      zones.hidden = true;
      board.classList.remove('dragging');
      drag = null;
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      if (!t) return;
      if (t.dataset.zone) outcome(id, t.dataset.zone);
      else moveTo(id, +t.dataset.col);
    };
    board.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('[data-card]');
      if (!el || e.button > 0 || selecting || e.target.closest('a,button,input,select,[data-peek]')) return;
      press = { card: el, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (press.touch) press.timer = setTimeout(() => press && start(), 400);
    }, on);
    document.addEventListener('pointermove', (e) => {
      if (drag) { drag.x = e.clientX; drag.y = e.clientY; return; }
      if (!press) return;
      const far = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (press.touch) { if (far > 8) { clearTimeout(press.timer); press = null; } } // это прокрутка, не перенос
      else if (far > 5) { start(); drag.x = e.clientX; drag.y = e.clientY; }
    }, on);
    const release = (drop) => () => { if (press) { clearTimeout(press.timer); press = null; } finish(drop); };
    document.addEventListener('pointerup', release(true), on);
    document.addEventListener('pointercancel', release(false), on);
    // Пока карточка поднята пальцем, страница не прокручивается
    document.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false, signal: ev.signal });
    board.addEventListener('contextmenu', (e) => { if (drag || press) e.preventDefault(); }, on);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) finish(false); }, on);

    // ── Нажатия ──
    root.addEventListener('click', (e) => {
      const t = e.target;
      const more = t.closest('[data-more]');
      if (more) { more.getAttribute('aria-expanded') === 'true' ? closeMenu() : openMenu(more); return; }
      const sg = t.closest('[data-seg]');
      if (sg) { segment = sg.dataset.seg; haptic('light'); draw(); return; }
      const j = t.closest('[data-jump-to]');
      if (j) { phoneCol = j.dataset.jumpTo === 'won' ? 'won' : +j.dataset.jumpTo; haptic('light'); draw(); j.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); return; }
      if (t.closest('[data-view]')) { view = view === 'board' ? 'closed' : 'board'; draw(); return; }
      if (t.closest('[data-select]')) { selecting = !selecting; selected.clear(); draw(); return; }
      const ro = t.closest('[data-reopen]');
      if (ro) { reopenClient(ro.dataset.reopen); landed = ro.dataset.reopen; haptic('light'); draw(); return; }
      if (t.closest('[data-bulk-task]')) {
        selected.forEach((id) => addTask({ title: `Связаться — ${shortNameOf(byId(id)?.name)}`, kind: 'call', clientId: id, date: today(), time: '', remind: '' }));
        haptic('medium');
        snack(`Задачи в плане дня: ${selected.size}`);
        selecting = false; selected.clear(); draw();
        return;
      }
      const pick = t.closest('[data-pick]');
      const cardEl = t.closest('[data-card]');
      if (selecting && cardEl && !t.closest('a,button,[data-peek]')) {
        const id = cardEl.dataset.card;
        if (pick ? pick.checked : !selected.has(id)) selected.add(id); else selected.delete(id);
        cardEl.classList.toggle('sel', selected.has(id));
        cardEl.querySelector('[data-pick]').checked = selected.has(id);
        drawBulk();
        return;
      }
      if (cardEl && !justDragged && !t.closest('a,button,input,[data-peek],.kb-menu')) location.hash = `#/client?id=${encodeURIComponent(cardEl.dataset.card)}`;
    }, on);
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-sort]')) { sort = e.target.value; draw(); }
      if (e.target.matches('[data-bulk-stage]') && e.target.value !== '') {
        const stage = +e.target.value, n = selected.size;
        selected.forEach((id) => setStage(id, stage));
        haptic('medium');
        selecting = false; selected.clear(); draw();
        snack(`Перенесено на «${STAGES[stage]}»: ${n}`);
      }
    }, on);
    const field = $('[data-q]');
    field.value = query;
    $('[data-sort]').value = sort;
    field.addEventListener('input', () => { query = field.value; draw(); }, on);

    draw();
    return () => { ev.abort(); closeMenu(); clearTimeout(snackTimer); if (drag) { cancelAnimationFrame(drag.raf); drag.ghost.remove(); } document.querySelectorAll('dialog.kb-dlg').forEach((d) => d.remove()); };
  }
};
