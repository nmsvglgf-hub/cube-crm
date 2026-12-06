// Окно «Маршрут сделки»: шаги по типу сделки, документы, сроки и задача в план дня.
// Закрывается крестиком, Esc и нажатием мимо (правило модулей: <dialog> + showModal).
import { esc } from './ui.js';
import { byId } from './data.js';
import { setDeal, addEvent } from './client-links.js';
import { addTask } from './tasks.js';
import { ROUTES, stepsOf, guessType, newRoute, routeStatus, markStep, markDoc, changeType } from './deal-route.js';

const ruDate = (d) => new Date(d + 'T00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');

// Короткая строка для карточек: «Шаг 3 из 13: Проверка объекта · просрочено 1»
export function routeLine(client, today = new Date()) {
  const r = client?.deal?.route;
  if (!r) return { text: 'Маршрут не начат', late: false, pct: 0 };
  const s = routeStatus(r, today);
  return {
    text: s.finished ? 'Сделка закрыта: все шаги пройдены' : `Шаг ${s.done + 1} из ${s.total}: ${s.current.title}${s.overdue.length ? ` · просрочено ${s.overdue.length}` : ''}`,
    late: s.overdue.length > 0, pct: Math.round((s.done / s.total) * 100)
  };
}

export function openRoute({ clientId, onChange } = {}) {
  const c = byId(clientId);
  if (!c) return;
  let route = c.deal?.route || newRoute(guessType(c));
  const open = new Set();
  let changed = false;
  const dlg = document.createElement('dialog');
  dlg.className = 'plans-dialog cd rt';
  dlg.setAttribute('aria-labelledby', 'rt-title');
  document.body.append(dlg);

  const save = (text) => {
    setDeal(clientId, { route });
    if (text) addEvent(clientId, 'deal', text);
    changed = true;
  };
  if (!c.deal?.route) save('Маршрут сделки начат');

  function draw(status = '') {
    const s = routeStatus(route), late = new Set(s.overdue.map((x) => x.id));
    dlg.innerHTML = `<header class="row-between cd-head"><h2 class="h2" id="rt-title">Маршрут сделки · ${esc(c.name)}</h2><button class="icon-btn" type="button" data-close aria-label="Закрыть">×</button></header>
      <div class="cd-grid"><label>Тип сделки<select class="input" data-type>${ROUTES.map((r) => `<option value="${r.id}"${r.id === route.type ? ' selected' : ''}>${esc(r.title)}</option>`).join('')}</select></label></div>
      <div class="rt-sum"><div class="rt-bar" role="progressbar" aria-label="Пройдено шагов" aria-valuemin="0" aria-valuemax="${s.total}" aria-valuenow="${s.done}"><i style="width:${Math.round((s.done / s.total) * 100)}%"></i></div>
        <span class="label">Пройдено ${s.done} из ${s.total} · документы ${s.docsDone} из ${s.docsTotal}${s.overdue.length ? ` · <b class="rt-late-t">просрочено ${s.overdue.length}</b>` : ''}</span></div>
      <ol class="rt-list">${stepsOf(route.type).map((st) => {
        const done = route.done?.[st.id], docsDone = st.docs.filter((_, i) => route.docs?.[`${st.id}:${i}`]).length;
        const cls = done ? 'done' : st.id === s.current?.id ? 'now' : '';
        return `<li class="rt-step ${cls}${late.has(st.id) ? ' late' : ''}" data-id="${st.id}">
          <div class="rt-row">
            <label class="rt-check"><input type="checkbox" data-step${done ? ' checked' : ''}><span><b>${esc(st.title)}</b><span class="label">${esc(st.who)}${done ? ` · готово ${ruDate(done)}` : ''}</span></span></label>
            <span class="rt-ctl"><label class="sr-only" for="rt-due-${st.id}">Срок: ${esc(st.title)}</label><input class="input rt-due" id="rt-due-${st.id}" type="date" data-due value="${esc(route.due?.[st.id] || '')}"${done ? ' disabled' : ''}>
              ${done ? '' : '<button class="btn ghost" type="button" data-task>Задача</button>'}</span>
          </div>
          <details${open.has(st.id) ? ' open' : ''}><summary class="label">Документы ${docsDone} из ${st.docs.length}</summary>
            ${st.hint ? `<p class="label rt-hint">${esc(st.hint)}</p>` : ''}
            <div class="rt-docs">${st.docs.map((d, i) => `<label><input type="checkbox" data-doc="${st.id}:${i}"${route.docs?.[`${st.id}:${i}`] ? ' checked' : ''}> ${esc(d)}</label>`).join('')}</div>
          </details>
        </li>`;
      }).join('')}</ol>
      <p class="label">Сроки — ориентир от даты начала: поправьте под банк, застройщика и стороны. Документы отмечайте по мере получения.</p>
      <span class="label" role="status" data-status>${esc(status)}</span>`;
  }

  dlg.addEventListener('toggle', (e) => {
    const id = e.target.closest?.('[data-id]')?.dataset.id;
    if (id && e.target.tagName === 'DETAILS') (e.target.open ? open.add(id) : open.delete(id));
  }, true);
  dlg.addEventListener('change', (e) => {
    const li = e.target.closest('[data-id]'), id = li?.dataset.id, st = id && stepsOf(route.type).find((x) => x.id === id);
    if (e.target.matches('[data-type]')) { route = changeType(route, e.target.value); save(`Тип сделки: ${ROUTES.find((r) => r.id === route.type).title}`); return draw(); }
    if (!st) return;
    if (e.target.matches('[data-step]')) { route = markStep(route, id, e.target.checked); save(e.target.checked ? `Сделка: «${st.title}» — готово` : ''); return draw(); }
    if (e.target.matches('[data-doc]')) { route = markDoc(route, e.target.dataset.doc, e.target.checked); save(); return draw(); }
    if (e.target.matches('[data-due]')) { route = { ...route, due: { ...route.due, [id]: e.target.value } }; save(); return draw(); }
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) return dlg.close();
    const id = e.target.closest('[data-task]') && e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    const st = stepsOf(route.type).find((x) => x.id === id);
    addTask({ title: `${st.title} — ${c.name}`, clientId, date: route.due?.[id] || '', time: '', kind: 'docs', important: true });
    draw(`Задача «${st.title}» поставлена${route.due?.[id] ? ` на ${ruDate(route.due[id])}` : ''}.`);
  });
  dlg.addEventListener('close', () => { dlg.remove(); if (changed) onChange?.(); }); // экран обновляется после закрытия, не на каждой отметке
  draw();
  dlg.showModal();
}
