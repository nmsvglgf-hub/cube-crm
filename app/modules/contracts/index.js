import { backLink, esc } from '../../core/ui.js';
import { clients, byId } from '../../core/data.js';
import { listObjects, getObject } from '../../core/objects.js';
import { summary } from '../../core/object-rules.js';
import { addTask } from '../../core/tasks.js';
import { addEvent } from '../../core/client-links.js';
import { iso } from '../../core/task-logic.js';

import { contracts, STATUSES, FIELDS, pick } from '../../core/contracts.js';
import { listTemplates, removeTemplate, resetTemplate, hiddenList, syncTemplates } from '../../core/template-store.js';
import { openContracts } from '../../core/contract-dialog.js';
import { docxToText } from '../../core/docx.js';

// Библиотека рыб по группам: заполнить, править, удалить; скрытые стандартные можно вернуть
const library = () => {
  const all = listTemplates(), groups = [...new Set(all.map((t) => t.group))], hidden = hiddenList();
  return groups.map((g) => `<div class="tpl-group"><span class="label">${esc(g)}</span>${all.filter((t) => t.group === g).map((t) => `<div class="tpl-item" data-tpl="${esc(t.id)}"><span>${esc(t.title)}${t.edited ? ' <span class="label">· изменён</span>' : ''}</span><span class="tpl-actions"><button class="btn primary" type="button" data-fill>Заполнить</button><button class="btn ghost" type="button" data-edit-tpl>Править</button><button class="btn ghost" type="button" data-del-tpl aria-label="Удалить шаблон «${esc(t.title)}»">Удалить</button></span></div>`).join('')}</div>`).join('')
    + (hidden.length ? `<div class="tpl-group"><span class="label">Удалённые стандартные</span>${hidden.map((t) => `<div class="tpl-item" data-tpl="${esc(t.id)}"><span class="label">${esc(t.title)}</span><span class="tpl-actions"><button class="btn ghost" type="button" data-restore>Вернуть</button></span></div>`).join('')}</div>` : '');
};
const objectName = (o) => (o ? [summary(o.data), o.data.city].filter(Boolean).join(' · ') : '');
const daysLeft = (until) => Math.round((new Date(until) - new Date(iso(new Date()))) / 864e5);

export default {
  id: 'contracts', title: 'Договорная база', tab: 'tools',
  render(params = {}) {
    const objects = listObjects().filter((o) => o.status !== 'archived');
    return `<div class="screen tool-detail contracts"><div>${backLink('#/tools')}<h1 class="h1">Договорная база</h1></div>
      <section class="card"><div class="row-between contracts-head"><div><h2 class="h2">Шаблоны договоров</h2><p class="label">Рыбы ключевых договоров. Данные клиента, объекта, сделки и ваши подставятся сами, остальное — вписать. Перед подписанием покажите юристу.</p></div>
        <span class="tpl-actions"><button class="btn ghost" type="button" data-new-tpl>Новый шаблон</button><label class="btn ghost tpl-upload">Загрузить файл<input type="file" accept=".docx,.txt,.md" data-upload class="sr-only"></label></span></div>
        <p class="label">Свои рыбы — из Word (.docx) или текста. Поля отметьте квадратными скобками: [ФИО покупателя], [цена], [адрес объекта] — конструктор заполнит их из карточек. Шаблоны сохраняются в аккаунте и доступны на всех устройствах.</p>
        <div data-library>${library()}</div><span class="label" role="status" data-tpl-status></span></section>
      <form class="card tool-detail-form">
        <h2 class="h2" data-form-title>Добавить договор вручную</h2>
        <label>Название <input class="input" name="title" maxlength="160" required placeholder="Договор аванса, ДКП, агентский…"></label>
        <div class="tool-detail-grid">
          <label>Номер <input class="input" name="number" maxlength="64"></label>
          <label>Дата <input class="input" name="date" type="date"></label>
          <label>Статус <select class="input" name="status">${STATUSES.map((s) => `<option>${s}</option>`).join('')}</select></label>
        </div>
        <div class="tool-detail-grid">
          <label>Клиент <select class="input" name="clientId"><option value="">Не выбран</option>${clients.map((c) => `<option value="${esc(c.id)}"${c.id === params.client ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label>Объект <select class="input" name="objectId"><option value="">Не выбран</option>${objects.map((o) => `<option value="${esc(o.id)}">${esc(objectName(o))}</option>`).join('')}</select></label>
          <label>Срок (аванс, бронь, сделка) <input class="input" name="until" type="date"></label>
        </div>
        <label>Заметка <input class="input" name="note" maxlength="500" placeholder="Сумма аванса, условия, что ждём"></label>
        <label class="contracts-check"><input type="checkbox" name="remind" checked> Поставить задачу на дату срока</label>
        <div class="contracts-form-actions"><button class="btn primary" data-submit>Добавить</button><button class="btn ghost" type="button" data-cancel hidden>Отмена</button></div>
        <div class="label" role="status" data-contract-status></div>
      </form>
      <section class="card"><div class="row-between contracts-head"><h2 class="h2">Реестр договоров</h2>
        <div class="contracts-filter" role="group" aria-label="Фильтр по статусу" data-filter></div></div>
        <div data-contracts></div></section>
    </div>`;
  },
  mount(outlet) {
    const root = outlet.querySelector('.contracts');
    const form = root.querySelector('form');
    const list = root.querySelector('[data-contracts]');
    const status = root.querySelector('[data-contract-status]');
    const submit = form.querySelector('[data-submit]');
    const cancel = form.querySelector('[data-cancel]');
    let records = [], filter = 'Все', editing = null;
    const store = contracts;

    // Шаблоны: заполнить, загрузить свой, удалить свой
    const lib = root.querySelector('[data-library]'), tplStatus = root.querySelector('[data-tpl-status]');
    const redraw = () => { lib.innerHTML = library(); };
    const changed = () => { redraw(); load(); };
    syncTemplates().then(redraw);
    root.querySelector('[data-new-tpl]').addEventListener('click', () => openContracts({ view: 'template', onChange: changed }));
    lib.addEventListener('click', async (e) => {
      const id = e.target.closest('[data-tpl]')?.dataset.tpl;
      if (!id) return;
      try {
        if (e.target.closest('[data-fill]')) openContracts({ view: 'compose', templateId: id, onChange: changed });
        if (e.target.closest('[data-edit-tpl]')) openContracts({ view: 'template', templateId: id, onChange: changed });
        if (e.target.closest('[data-del-tpl]') && confirm('Удалить шаблон? Созданные из него договоры останутся; стандартный можно будет вернуть.')) { await removeTemplate(id); redraw(); }
        if (e.target.closest('[data-restore]')) { await resetTemplate(id); redraw(); }
      } catch { tplStatus.textContent = 'Не удалось изменить шаблон.'; }
    });
    root.querySelector('[data-upload]').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { tplStatus.textContent = 'Файл больше 5 МБ — загрузите текст договора без картинок.'; return; }
      try {
        const text = /\.docx$/i.test(file.name) ? await docxToText(await file.arrayBuffer()) : await file.text();
        if (!text.trim()) throw new Error('empty');
        // Файл открывается в редакторе: проверить текст, расставить [поля], выбрать сторону клиента — и сохранить
        tplStatus.textContent = '';
        openContracts({ view: 'template', draft: { title: file.name.replace(/\.(docx|txt|md)$/i, ''), text }, onChange: changed });
      } catch { tplStatus.textContent = 'Не удалось прочитать файл. Подходят .docx (Word) и .txt; старый .doc сохраните как .docx.'; }
    });

    function draw() {
      const counts = Object.fromEntries(STATUSES.map((s) => [s, records.filter((r) => r.status === s).length]));
      root.querySelector('[data-filter]').innerHTML = ['Все', ...STATUSES].map((s) => `<button type="button" class="ts-chip-btn${s === filter ? ' on' : ''}" aria-pressed="${s === filter}" data-f="${s}">${s} ${s === 'Все' ? records.length : counts[s]}</button>`).join('');
      const shown = records.filter((r) => filter === 'Все' || r.status === filter)
        .sort((a, b) => (a.until || '9999').localeCompare(b.until || '9999'));
      list.innerHTML = shown.length ? shown.map((r) => {
        const c = byId(r.clientId), o = getObject(r.objectId);
        const left = r.until && r.status !== 'Подписан' ? daysLeft(r.until) : null;
        return `<div class="tool-detail-line contracts-line" data-id="${esc(r.id)}">
          <div class="row-between contracts-top"><b>${esc(r.title)}</b>
            <select class="input contracts-status" data-status aria-label="Статус договора">${STATUSES.map((s) => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
          <span class="label">${[r.number && `№ ${r.number}`, r.date && `от ${new Date(r.date).toLocaleDateString('ru-RU')}`].filter(Boolean).map(esc).join(' · ')}</span>
          ${c || o ? `<span class="contracts-links">${c ? `<button class="peek-name" type="button" data-peek="${esc(c.id)}">${esc(c.name)}</button>` : ''}${o ? `<a class="link" href="#/object?id=${encodeURIComponent(o.id)}">${esc(objectName(o))}</a>` : ''}</span>` : ''}
          ${r.until ? `<span class="contracts-until${left !== null && left < 0 ? ' late' : left !== null && left <= 3 ? ' soon' : ''}">Срок ${new Date(r.until).toLocaleDateString('ru-RU')}${left === null ? '' : left < 0 ? ` · просрочен на ${-left} дн.` : left === 0 ? ' · сегодня' : ` · через ${left} дн.`}</span>` : ''}
          ${r.note ? `<span class="label">${esc(r.note)}</span>` : ''}
          <div class="contracts-actions">${r.text ? '<button class="btn primary" type="button" data-doc>Документ</button>' : ''}<button class="btn ghost" type="button" data-edit>Изменить</button><button class="btn ghost" type="button" data-del>Удалить</button></div>
        </div>`;
      }).join('') : `<p class="label">${records.length ? 'Нет договоров с этим статусом.' : 'Договоров пока нет.'}</p>`;
    }
    const load = async () => {
      try { records = await store.list(); draw(); }
      catch { list.textContent = 'Не удалось загрузить реестр.'; }
    };
    function reset() {
      editing = null; form.reset();
      form.querySelector('[data-form-title]').textContent = 'Добавить договор';
      submit.textContent = 'Добавить'; cancel.hidden = true;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const before = editing && records.find((r) => r.id === editing);
      // Форма меняет только свои поля: текст документа и шаблон сохраняются
      const contract = pick({ ...(before || {}), ...Object.fromEntries([...data].filter(([k]) => FIELDS.includes(k))) });
      contract.title = contract.title.trim();
      if (!contract.title) { status.textContent = 'Введите название договора.'; return; }
      submit.disabled = true;
      try {
        if (editing) await store.update(editing, contract); else await store.add(contract);
        if (contract.clientId && (!before || before.status !== contract.status)) addEvent(contract.clientId, 'deal', `Договор «${contract.title}»: ${contract.status.toLowerCase()}`);
        const remind = data.get('remind') && contract.until && contract.until !== before?.until && contract.status !== 'Подписан';
        if (remind) addTask({ title: `Срок по договору «${contract.title}»`, clientId: contract.clientId, date: contract.until, time: '', kind: 'docs', important: true });
        status.textContent = (editing ? 'Изменения сохранены.' : 'Договор добавлен.') + (remind ? ' Задача на срок поставлена.' : '');
        reset();
        await load();
      } catch {
        status.textContent = 'Не удалось сохранить договор.';
      } finally {
        submit.disabled = false;
      }
    });
    cancel.addEventListener('click', () => { reset(); status.textContent = ''; });

    root.querySelector('[data-filter]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (b) { filter = b.dataset.f; draw(); }
    });
    list.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-status]')) return;
      const r = records.find((x) => x.id === e.target.closest('[data-id]').dataset.id);
      const next = { ...pick(r), status: e.target.value };
      try {
        await store.update(r.id, next);
        if (r.clientId) addEvent(r.clientId, 'deal', `Договор «${r.title}»: ${next.status.toLowerCase()}`);
        status.textContent = `Статус: ${next.status}.`;
        await load();
      } catch { status.textContent = 'Не удалось сменить статус.'; e.target.value = r.status; }
    });
    list.addEventListener('click', async (e) => {
      const line = e.target.closest('[data-id]');
      if (!line) return;
      const r = records.find((x) => x.id === line.dataset.id);
      if (e.target.closest('[data-doc]')) openContracts({ view: 'doc', contract: r, onChange: load });
      if (e.target.closest('[data-edit]')) {
        editing = r.id;
        for (const k of FIELDS) if (form.elements[k]) form.elements[k].value = r[k] ?? '';
        form.querySelector('[data-form-title]').textContent = 'Изменить договор';
        submit.textContent = 'Сохранить'; cancel.hidden = false;
        form.scrollIntoView({ block: 'start', behavior: 'smooth' });
        form.elements.title.focus({ preventScroll: true });
      }
      if (e.target.closest('[data-del]') && confirm(`Удалить договор «${r.title}»? Отменить нельзя.`)) {
        try { await store.remove(r.id); if (editing === r.id) reset(); status.textContent = 'Договор удалён.'; await load(); }
        catch { status.textContent = 'Не удалось удалить договор.'; }
      }
    });
    load();
  }
};
