// План дня: просрочено, по времени, тишина. Отметки — капля в кружке.
import { backLink, esc } from '../../core/ui.js';
import { tasks } from '../../core/data.js';
import { haptic } from '../../core/telegram.js';

// Дата «сегодня» для задач, созданных в окне «Новая задача» (у демо-задач даты нет)
const today = () => new Date().toLocaleDateString('sv-SE');

const SECTIONS = [
  ['Просрочено', 'var(--r)', (t) => t.overdue],
  ['Сегодня', 'var(--l2)', (t) => t.time && !t.overdue && (!t.date || t.date <= today())],
  ['Позже', 'var(--l1)', (t) => !t.overdue && t.date > today()],
  ['Тишина больше 14 дней', 'var(--y)', (t) => t.silence]
];

export default {
  id: 'day-plan', title: 'План дня', tab: 'home', layout: 'mobile',

  render() {
    return `<div class="screen">
${backLink('#/home')}
<div style="display:flex;align-items:center;gap:16px">
  <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="31" fill="none" stroke="var(--ln)" stroke-width="3"/><circle data-ring cx="36" cy="36" r="31" fill="none" stroke="var(--l2)" stroke-width="3" stroke-linecap="round" stroke-dasharray="195" stroke-dashoffset="195" transform="rotate(-90 36 36)" style="transition:stroke-dashoffset 600ms var(--ease)"/><text data-ring-t x="36" y="41" text-anchor="middle" font-size="15" font-weight="600" fill="var(--tx)">0/${tasks.length}</text></svg>
  <div style="flex:1"><div class="label">Среда, 2 декабря</div><div class="h1">План дня</div></div>
  <button class="btn primary" data-new-task aria-label="Новая задача">+ Задача</button>
</div>
${SECTIONS.filter(([, , pick]) => tasks.some(pick)).map(([title, color, pick]) => `
<div class="label" style="display:flex;align-items:center;gap:8px;margin-top:8px"><span class="dot" style="background:${color}"></span>${title}</div>
${tasks.filter(pick).map((t) => `
<div class="card" style="flex-direction:row;align-items:center;gap:12px;padding:10px 14px">
  ${t.time && !t.overdue ? `<span class="label" style="min-width:40px;white-space:nowrap">${t.time}</span>` : ''}
  <button class="chk" data-task="${t.id}" aria-label="Отметить выполненной"><i></i></button>
  <a href="${t.clientId ? `#/client?id=${t.clientId}` : '#/day-plan'}" style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:44px"><span data-title="${t.id}">${t.important ? '<span class="dot" style="background:var(--y);margin-right:6px" aria-label="Важная"></span>' : ''}${esc(t.title)}</span>${t.overdue ? '<span style="font-size:12px;color:var(--r)">вчера</span>' : ''}</a>
</div>`).join('')}`).join('')}
</div>`;
  },

  mount(root) {
    const done = new Set();
    const ring = root.querySelector('[data-ring]');
    const ringT = root.querySelector('[data-ring-t]');
    const update = () => {
      ring.style.strokeDashoffset = 195 - 195 * done.size / tasks.length;
      ringT.textContent = `${done.size}/${tasks.length}`;
    };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-task]');
      if (!b) return;
      const id = b.dataset.task;
      done.has(id) ? done.delete(id) : done.add(id);
      b.classList.toggle('on', done.has(id));
      const title = root.querySelector(`[data-title="${id}"]`);
      title.style.textDecoration = done.has(id) ? 'line-through' : 'none';
      title.style.color = done.has(id) ? 'var(--mu)' : 'var(--tx)';
      haptic('light');
      update();
    });
  }
};
