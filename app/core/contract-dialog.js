// Окно «Договоры»: договоры клиента (карточка клиента и сделки) и конструктор документа из рыбы.
// Закрывается крестиком, Esc и нажатием мимо (правило модулей: <dialog> + showModal).
import { esc } from './ui.js';
import { byId, clients } from './data.js';
import { listObjects, getObject } from './objects.js';
import { summary } from './object-rules.js';
import { linksForClient, addEvent } from './client-links.js';
import { myProfile } from './me.js';
import { activePlan, showPlans } from './subscription.js';
import { planAllows } from './plans.js';
import { fill, gaps } from './template-fill.js';
import { contractValues, autoFields, ROLES } from './contract-templates.js';
import { listTemplates, getTemplate, syncTemplates, saveTemplate, resetTemplate } from './template-store.js';
import { contracts, contractsOf, STATUSES, pick } from './contracts.js';
import { iso } from './task-logic.js';

const objectName = (o) => [summary(o.data), o.data.city].filter(Boolean).join(' · ');

// Документ для Word и печати: абзацы, шрифт Times New Roman 12
function docHtml(title, text) {
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:'Times New Roman',serif;font-size:12pt;line-height:1.45;margin:2cm}p{margin:0 0 6pt;white-space:pre-wrap}</style></head>
<body>${String(text).split('\n').map((l) => `<p>${esc(l) || '&nbsp;'}</p>`).join('')}</body></html>`;
}
export function downloadDoc(title, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿', docHtml(title, text)], { type: 'application/msword' }));
  a.download = `${String(title).replace(/[\\/:*?"<>|]/g, '').slice(0, 120) || 'Договор'}.doc`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function printDoc(title, text) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(docHtml(title, text)); w.document.close(); w.focus(); w.print();
  return true;
}
// Предпросмотр: незаполненные [поля] подсвечены
const preview = (text) => esc(text).replace(/\[([^\]]+)\]/g, '<mark>[$1]</mark>');

let dlg;
// view: list | compose | doc | template (редактор шаблона; draft — заготовка из загруженного файла)
export async function openContracts({ clientId = '', view = clientId ? 'list' : 'compose', templateId = '', contract = null, draft = null, onChange } = {}) {
  if (!planAllows(activePlan(), 'pro')) {
    showPlans({ plan: 'pro', message: 'Договоры из шаблонов доступны с тарифа «Про».', refresh: false });
    return;
  }
  await syncTemplates();
  dlg?.remove();
  dlg = document.createElement('dialog');
  dlg.className = 'plans-dialog cd';
  dlg.setAttribute('aria-labelledby', 'cd-title');
  document.body.append(dlg);
  const client = () => byId(clientId);
  const changed = () => onChange?.();

  async function showList() {
    const c = client();
    dlg.innerHTML = `<header class="row-between cd-head"><h2 class="h2" id="cd-title">Договоры${c ? ` · ${esc(c.name)}` : ''}</h2><button class="icon-btn" type="button" data-close aria-label="Закрыть">×</button></header>
      <div class="cd-list" data-list><p class="label">Загружаю…</p></div>
      <div class="cd-actions"><button class="btn primary" type="button" data-new>＋ Договор из шаблона</button><a class="btn ghost" href="#/contracts" data-leave>Все договоры</a></div>`;
    const box = dlg.querySelector('[data-list]');
    try {
      const list = await contractsOf(clientId);
      box.innerHTML = list.length ? list.map((r) => `<div class="cd-item" data-id="${esc(r.id)}">
        <span class="cd-item-main"><b>${esc(r.title)}</b><span class="label">${[r.status, r.date && `от ${new Date(r.date).toLocaleDateString('ru-RU')}`, r.until && `срок ${new Date(r.until).toLocaleDateString('ru-RU')}`, getObject(r.objectId) && objectName(getObject(r.objectId))].filter(Boolean).map(esc).join(' · ')}</span></span>
        <span class="cd-item-actions">${r.text ? '<button class="btn ghost" type="button" data-open>Открыть</button><button class="btn ghost" type="button" data-doc>.doc</button>' : '<span class="label">без документа</span>'}</span>
      </div>`).join('') : '<p class="label">Договоров пока нет. Создайте из шаблона — данные клиента, объекта и сделки подставятся сами.</p>';
      box.onclick = (e) => {
        const r = list.find((x) => x.id === e.target.closest('[data-id]')?.dataset.id);
        if (!r) return;
        if (e.target.closest('[data-open]')) showDoc(r);
        if (e.target.closest('[data-doc]')) downloadDoc(r.title, r.text);
      };
    } catch { box.innerHTML = '<p class="label">Не удалось загрузить договоры.</p>'; }
    dlg.querySelector('[data-new]').onclick = () => showCompose();
  }

  function showCompose(tid = templateId) {
    const templates = listTemplates();
    let t = getTemplate(tid) || templates[0];
    const linked = linksForClient(clientId).map((l) => l.objectId);
    const objects = listObjects().filter((o, i, all) => o.status !== 'archived' && all.findIndex((x) => x.id === o.id) === i);
    let objectId = linked.find((id) => getObject(id)) || '', role = t.role, manual = {};
    const groups = [...new Set(templates.map((x) => x.group))];
    dlg.innerHTML = `<header class="row-between cd-head"><h2 class="h2" id="cd-title">Новый договор</h2><button class="icon-btn" type="button" data-close aria-label="Закрыть">×</button></header>
      <div class="cd-compose">
        <div class="cd-side">
          <label>Шаблон<select class="input" data-t>${groups.map((g) => `<optgroup label="${esc(g)}">${templates.filter((x) => x.group === g).map((x) => `<option value="${esc(x.id)}"${x.id === t.id ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</optgroup>`).join('')}</select></label>
          <div class="cd-grid">
            <label>Клиент<select class="input" data-c><option value="">Без клиента</option>${clients.map((c) => `<option value="${esc(c.id)}"${c.id === clientId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
            <label>Клиент в договоре —<select class="input" data-r>${ROLES.map(([id, n]) => `<option value="${id}"${id === role ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
          </div>
          <label>Объект<select class="input" data-o><option value="">Без объекта</option>${objects.map((o) => `<option value="${esc(o.id)}"${o.id === objectId ? ' selected' : ''}>${esc(objectName(o))}</option>`).join('')}</select></label>
          <div class="row-between"><b>Поля договора</b><span class="label" data-count></span></div>
          <div class="cd-fields" data-fields></div>
          <button class="btn ghost" type="button" data-edit-tpl>Править шаблон</button>
        </div>
        <div class="cd-main"><div class="cd-preview" data-preview aria-live="polite"></div></div>
      </div>
      <div class="cd-actions"><button class="btn primary" type="button" data-save>Сохранить${clientId ? ' к клиенту' : ' в реестр'}</button><button class="btn ghost" type="button" data-word>Скачать для Word</button><button class="btn ghost" type="button" data-print>Печать / PDF</button>${clientId ? '<button class="btn ghost" type="button" data-back>Назад</button>' : ''}<span class="label" role="status" data-status></span></div>`;
    const $ = (q) => dlg.querySelector(q);
    const auto = () => contractValues({ client: byId($('[data-c]').value), object: getObject(objectId), agent: myProfile(), role });
    const values = () => ({ ...auto(), ...manual });
    const text = () => fill(t.text, values());
    function fields() {
      const v = values(), keys = [...new Set(gaps(t.text).map((k) => k.trim()))];
      $('[data-fields]').innerHTML = keys.map((k) => `<label><span class="label">${esc(k)}</span><input class="input" data-k="${esc(k.toLowerCase())}" value="${esc(v[k.toLowerCase()] ?? '')}"></label>`).join('');
      const filled = keys.filter((k) => v[k.toLowerCase()]).length;
      $('[data-count]').textContent = `заполнено ${filled} из ${keys.length}`;
      draw();
    }
    const draw = () => { $('[data-preview]').innerHTML = preview(text()); };
    $('[data-t]').onchange = (e) => { t = getTemplate(e.target.value); role = t.role; $('[data-r]').value = role; fields(); };
    $('[data-c]').onchange = fields;
    $('[data-r]').onchange = (e) => { role = e.target.value; fields(); };
    $('[data-o]').onchange = (e) => { objectId = e.target.value; fields(); };
    $('[data-fields]').oninput = (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      manual[k] = e.target.value;
      draw();
      const all = [...dlg.querySelectorAll('[data-k]')];
      $('[data-count]').textContent = `заполнено ${all.filter((i) => i.value).length} из ${all.length}`;
    };
    $('[data-edit-tpl]').onclick = () => showTemplate(t.id, () => showCompose(t.id));
    $('[data-word]').onclick = () => downloadDoc(t.title, text());
    $('[data-print]').onclick = () => { if (!printDoc(t.title, text())) $('[data-status]').textContent = 'Браузер не дал открыть окно печати — скачайте для Word.'; };
    if (clientId) $('[data-back]').onclick = showList;
    $('[data-save]').onclick = async (e) => {
      const cid = $('[data-c]').value, c = byId(cid), v = values();
      e.target.disabled = true;
      try {
        const rec = { title: `${t.title}${c ? ` — ${c.name}` : ''}`, number: v['номер договора'] || '', date: iso(new Date()), status: 'Черновик',
          clientId: cid, objectId, until: c?.deal?.untilDate || '', note: '', template: t.id, text: text() };
        const { id } = await contracts.add(rec);
        if (cid) addEvent(cid, 'deal', `Договор «${t.title}» создан из шаблона`);
        changed();
        showDoc({ ...rec, id }, 'Договор сохранён. Текст можно поправить здесь.'); // сразу к правке готового текста
      } catch { $('[data-status]').textContent = 'Не удалось сохранить договор.'; }
      finally { e.target.disabled = false; }
    };
    fields();
  }

  function showDoc(r, note = '') {
    dlg.innerHTML = `<header class="row-between cd-head"><h2 class="h2" id="cd-title">${esc(r.title)}</h2><button class="icon-btn" type="button" data-close aria-label="Закрыть">×</button></header>
      <div class="cd-grid"><label>Статус<select class="input" data-s>${STATUSES.map((s) => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
      <label class="cd-edit"><span class="label">Текст договора — можно править</span><textarea class="input" data-text rows="18">${esc(r.text)}</textarea></label>
      <div class="cd-actions"><button class="btn primary" type="button" data-save>Сохранить</button><button class="btn ghost" type="button" data-word>Скачать для Word</button><button class="btn ghost" type="button" data-print>Печать / PDF</button>${clientId ? '<button class="btn ghost" type="button" data-back>Назад</button>' : ''}<span class="label" role="status" data-status></span></div>`;
    const $ = (q) => dlg.querySelector(q);
    $('[data-status]').textContent = note;
    const cur = () => ({ ...pick(r), status: $('[data-s]').value, text: $('[data-text]').value });
    $('[data-word]').onclick = () => downloadDoc(r.title, cur().text);
    $('[data-print]').onclick = () => { if (!printDoc(r.title, cur().text)) $('[data-status]').textContent = 'Браузер не дал открыть окно печати — скачайте для Word.'; };
    if (clientId) $('[data-back]').onclick = showList;
    $('[data-save]').onclick = async () => {
      try {
        const next = cur();
        await contracts.update(r.id, next);
        if (r.clientId && next.status !== r.status) addEvent(r.clientId, 'deal', `Договор «${r.title}»: ${next.status.toLowerCase()}`);
        Object.assign(r, next);
        $('[data-status]').textContent = 'Сохранено.';
        changed();
      } catch { $('[data-status]').textContent = 'Не удалось сохранить.'; }
    };
  }

  // Редактор шаблона: название, сторона клиента, текст с [полями]; стандартный можно вернуть к исходному
  function showTemplate(id, back) {
    const t = (id && getTemplate(id)) || { id: '', title: draft?.title || '', text: draft?.text || '', role: draft?.role || 'buyer' };
    dlg.innerHTML = `<header class="row-between cd-head"><h2 class="h2" id="cd-title">${t.id ? 'Шаблон' : 'Новый шаблон'}</h2><button class="icon-btn" type="button" data-close aria-label="Закрыть">×</button></header>
      <div class="cd-grid"><label>Название<input class="input" data-title maxlength="120" value="${esc(t.title)}" required></label>
        <label>Клиент в договоре —<select class="input" data-r>${ROLES.map(([r, n]) => `<option value="${r}"${r === t.role ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="cd-compose">
        <div class="cd-side"><b>Подставятся сами</b><span class="label">Нажмите — поле встанет в текст на место курсора. Свои поля пишите так же: [номер квартиры].</span><div class="cd-chips" data-chips></div></div>
        <label class="cd-edit"><span class="label" data-count></span><textarea class="input" data-text rows="18" spellcheck="true">${esc(t.text)}</textarea></label>
      </div>
      <div class="cd-actions"><button class="btn primary" type="button" data-save>Сохранить</button><button class="btn ghost" type="button" data-use>Сохранить и заполнить</button>${t.edited ? '<button class="btn ghost" type="button" data-reset>Вернуть исходный текст</button>' : ''}${back ? '<button class="btn ghost" type="button" data-back>Назад</button>' : ''}<span class="label" role="status" data-status></span></div>`;
    const $ = (q) => dlg.querySelector(q), area = $('[data-text]');
    const chips = () => { $('[data-chips]').innerHTML = autoFields($('[data-r]').value).map((k) => `<button class="ts-chip-btn" type="button" data-ins="${esc(k)}">${esc(k)}</button>`).join(''); count(); };
    const count = () => {
      const keys = [...new Set(gaps(area.value).map((k) => k.trim().toLowerCase()))], auto = new Set(autoFields($('[data-r]').value));
      $('[data-count]').textContent = `Полей в тексте: ${keys.length}, заполнятся сами: ${keys.filter((k) => auto.has(k)).length}`;
    };
    $('[data-r]').onchange = chips;
    area.oninput = count;
    $('[data-chips]').onclick = (e) => {
      const k = e.target.closest('[data-ins]')?.dataset.ins;
      if (!k) return;
      area.setRangeText(`[${k}]`, area.selectionStart, area.selectionEnd, 'end');
      area.focus(); count();
    };
    const save = async () => {
      const title = $('[data-title]').value.trim();
      if (!title || !area.value.trim()) { $('[data-status]').textContent = 'Нужны название и текст шаблона.'; return null; }
      try { const saved = await saveTemplate(t.id, { title, text: area.value, role: $('[data-r]').value }); changed(); return saved; }
      catch { $('[data-status]').textContent = 'Не удалось сохранить шаблон.'; return null; }
    };
    $('[data-save]').onclick = async () => { const r = await save(); if (r) { if (back) back(); else showTemplate(r.id); dlg.querySelector('[data-status]').textContent = 'Шаблон сохранён.'; } };
    $('[data-use]').onclick = async () => { const r = await save(); if (r) showCompose(r.id); };
    if (t.edited) $('[data-reset]').onclick = async () => { if (!confirm('Вернуть исходный текст шаблона? Ваши правки в нём пропадут.')) return; await resetTemplate(t.id).catch(() => {}); changed(); showTemplate(t.id, back); };
    if (back) $('[data-back]').onclick = back;
    chips();
  }

  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close],[data-leave]')) dlg.close(); }); // data-leave: ссылка уходит на другую страницу и закрывает окно
  dlg.addEventListener('close', () => dlg.remove());
  if (view === 'doc' && contract) showDoc(contract);
  else if (view === 'template') showTemplate(templateId);
  else if (view === 'compose') showCompose(); else showList();
  dlg.showModal();
}
