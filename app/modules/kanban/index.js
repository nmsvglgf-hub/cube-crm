// Канбан воронки (веб): перетаскивание карточек между этапами.
import { esc } from '../../core/ui.js';
import { clients, STAGES, statusColor } from '../../core/data.js';

export default {
  id: 'kanban', title: 'Воронка', layout: 'web',

  render() {
    return `<div class="screen web">
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px">
  <span class="h1" style="font-size:24px">Воронка</span><span class="label">${clients.length} клиентов</span>
  <span style="flex:1"></span>
  <a class="btn ghost" href="#/table" style="display:flex;align-items:center">Таблица</a>
  <a class="btn primary" href="#/client?new=1" style="display:flex;align-items:center">Новый клиент</a>
</div>
<span class="label">Перетащите карточку или откройте её и выберите этап</span>
<div class="scroll-x"><div data-cols style="display:grid;grid-template-columns:repeat(5,minmax(280px,1fr));gap:12px;min-width:1448px"></div></div>
</div>
<style>.kcol{background:var(--s2);border-radius:var(--radius-lg);padding:12px;min-height:520px;display:flex;flex-direction:column;gap:8px;transition:background .25s}.kcol.over{background:color-mix(in srgb,var(--l2) 12%,var(--s1))}
.kcard{background:var(--s1);box-shadow:inset 0 0 0 1px var(--ln);border-radius:var(--radius);padding:12px;display:flex;flex-direction:column;gap:6px;cursor:grab}
.kcard.landed{animation:fade var(--normal) var(--ease)}.kcard{padding:16px;gap:12px;font-size:14px}.kcard .row-between{align-items:flex-start;flex-wrap:wrap}</style>`;
  },

  mount(root) {
    const stageOf = Object.fromEntries(clients.map((c) => [c.id, c.stage]));
    const cols = root.querySelector('[data-cols]');
    let dragging = null, landed = null;
    const draw = () => {
      cols.innerHTML = STAGES.map((s, ci) => {
        const list = clients.filter((c) => stageOf[c.id] === ci);
        return `<div class="kcol" data-col="${ci}"><div class="row-between label" style="padding-bottom:10px;border-bottom:1.5px solid var(--l1)"><span>${s}</span><span>${list.length}</span></div>
          ${list.map((c) => `<a href="#/client?id=${c.id}" class="kcard ${c.id === landed ? 'landed' : ''}" draggable="true" data-card="${c.id}">
            <div class="row-between"><b style="font-weight:500">${esc(c.name)}</b><span class="label">${esc(c.budget)}</span></div>
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:${c.status === 'r' ? 'var(--r)' : 'var(--mu)'}"><span class="dot" style="width:7px;height:7px;background:${statusColor(c.status)}"></span>${esc(c.next)}</div></a>`).join('')}</div>`;
      }).join('');
    };
    cols.addEventListener('dragstart', (e) => { const c = e.target.closest('[data-card]'); if (c) { dragging = c.dataset.card; e.dataTransfer.setData('text/plain', dragging); } });
    cols.addEventListener('dragover', (e) => { const col = e.target.closest('[data-col]'); if (!col) return; e.preventDefault(); cols.querySelectorAll('.kcol').forEach((k) => k.classList.toggle('over', k === col)); });
    cols.addEventListener('drop', (e) => {
      const col = e.target.closest('[data-col]');
      if (!col || !dragging) return;
      e.preventDefault();
      stageOf[dragging] = +col.dataset.col; landed = dragging; dragging = null;
      draw();
    });
    cols.addEventListener('dragend', () => cols.querySelectorAll('.kcol').forEach((k) => k.classList.remove('over')));
    draw();
  }
};
