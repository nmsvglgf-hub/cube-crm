// Карточка клиента: телефон, редактирование, этапы с каплей, звонок, выбор мессенджера, чат Telegram.
import { icon } from '../../core/icons.js';
import { backLink, dragX, esc, dismissable, phoneFields, readPhones } from '../../core/ui.js';
import { faceSvg } from '../../core/avatar.js';
import { listObjects, getObject, rub } from '../../core/objects.js';
import { summary } from '../../core/object-rules.js';
import { REACTIONS, RELATIONS, phonesOf, phoneOk, findByPhones, relationLabel } from '../../core/client-logic.js';
import { outcomeLabel } from '../../core/funnel-logic.js';
import { timeline, addEvent, linksForClient, setLink, removeLink, suggestions, relationsFor, addRelation, removeRelation, clientState, setStage, reopenClient } from '../../core/client-links.js';
import { byId, clients, STAGES, saveClient, clientCount } from '../../core/data.js';
import { formatMoneyInput, parseMoneyInput } from '../../core/finance.js';
import { listTasks } from '../../core/tasks.js';

const listTasksFor = (id) => listTasks().filter((t) => t.clientId === id && !t.done).sort((a, b) => `${a.date} ${a.time || '99'}`.localeCompare(`${b.date} ${b.time || '99'}`));
import { haptic } from '../../core/telegram.js';
import { showPlans, accessRequirement } from '../../core/subscription.js';
import { openContracts } from '../../core/contract-dialog.js';
import { contractsOf } from '../../core/contracts.js';
import { openRoute, routeLine } from '../../core/deal-route-dialog.js';

const FIELDS = [['budget', 'Бюджет'], ['fee', 'Взнос'], ['pay', 'Платёж в месяц'], ['type', 'Тип'], ['loc', 'Локация', true]];
const QUICK = [
  ['Отправить расчёт', 'Отправляю сравнение: рассрочка 0% и семейная ипотека для выбранного ЖК'],
  ['PDF подборки', 'Прикрепила PDF с подборкой из трёх ЖК под ваш бюджет'],
  ['Созвонимся?', 'Удобно созвониться сегодня, чтобы обсудить взнос?']
];
const digits = (s) => String(s || '').replace(/\D/g, '');
// «8 901 …» набирается как +7 901 …
const tel = (p) => 'tel:+' + digits(p).replace(/^8(?=\d{10}$)/, '7');
const now = () => { const d = new Date(); return `сегодня, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function head(c, editing, err) {
  if (!editing) {
    return `<span style="font-size:22px;font-weight:600">${esc(c.name)}</span>
      ${phonesOf(c).map((p) => `<a href="${tel(p)}" style="display:flex;align-items:center;gap:6px;min-height:44px"><span style="color:var(--link)">${icon('phone', 14)}</span>${esc(p)}</a>`).join('')}
      <span class="label">${esc(c.note)}</span>`;
  }
  return `<input class="input" data-f="name" value="${esc(c.name)}" aria-label="Имя клиента" style="font-size:16px;font-weight:600;height:38px">
    ${phoneFields(phonesOf(c))}
    ${err ? `<span class="err">${err}</span>` : ''}
    <input class="input" data-f="note" value="${esc(c.note)}" aria-label="Заметка" style="height:34px;font-size:12px">`;
}

function fields(c, editing) {
  return FIELDS.map(([k, label, wide]) => {
    const empty = !String(c[k] || '').trim();
    const warn = !editing && empty;
    return `<div style="grid-column:span ${wide ? 2 : 1};background:${warn ? 'color-mix(in srgb,var(--y) 12%,var(--s1))' : 'var(--s1)'};border-radius:var(--radius-lg);padding:10px 12px;display:flex;flex-direction:column;gap:2px;${editing ? 'box-shadow:inset 0 0 0 1px var(--l2)' : ''}">
      <label class="label" for="f-${k}" style="font-size:var(--fs-xs)">${label}</label>
      ${editing ? `<input id="f-${k}" data-f="${k}" value="${esc(c[k])}" style="border:none;background:transparent;outline:none;font-weight:500;padding:0">` : `<b style="font-weight:500;color:${warn ? 'var(--y)' : 'var(--tx)'}">${warn ? 'уточнить' : esc(c[k])}</b>`}
    </div>`;
  }).join('');
}

const FINANCE = [['commission', 'Комиссия по сделке, ₽', 'number'], ['commissionExpectedDate', 'Ожидаемая дата выплаты', 'date'], ['commissionReceived', 'Получено комиссии — факт, ₽', 'number'], ['commissionReceivedDate', 'Дата получения', 'date']];
function financeFields(c, editing) {
  return `<div class="row-between"><span class="h2">Комиссия</span><a class="link" href="#/home">На графике ›</a></div><div class="label">Сумма агента по сделке. Прогноз — комиссия за вычетом полученного.</div><div class="client-finance-grid">${FINANCE.map(([key, label, type]) => `<label class="client-finance-field"><span class="label">${label}</span>${editing ? `<input class="input" data-f="${key}" type="${type === 'number' ? 'text' : type}" ${type === 'number' ? 'inputmode="decimal" data-money-input autocomplete="off"' : ''} value="${esc(type === 'number' ? formatMoneyInput(c[key]) : (c[key] ?? ''))}">` : `<b>${c[key] !== '' && c[key] != null ? (type === 'number' ? esc(formatMoneyInput(c[key])) + ' ₽' : esc(c[key])) : 'Не указано'}</b>`}</label>`).join('')}</div>`;
}

export default {
  id: 'client', title: 'Клиент', tab: 'clients', layout: 'mobile', chrome: false,
  css: new URL('./style.css', import.meta.url).href,

  render(params) {
    return `<div class="screen cl-screen" style="padding-bottom:calc(110px + env(safe-area-inset-bottom))">
<div class="row-between">${backLink('#/clients')}<div data-edit-btns></div></div>
<div style="display:flex;align-items:center;gap:14px"><span class="avatar face" data-ini style="width:56px;height:56px"></span><div data-head style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"></div></div>
<div class="stage-names${STAGES.length > 5 ? ' many' : ''}" data-stage-names style="grid-template-columns:repeat(${STAGES.length},minmax(0,1fr))"></div>
<div class="stage-track" data-track>
  <span class="st-line" style="left:${50 / STAGES.length}%;right:${50 / STAGES.length}%"></span>${STAGES.map((_, i) => `<span class="st-dot" style="left:${(i + 0.5) * 100 / STAGES.length}%"></span>`).join('')}
  <div class="goo-sm" style="position:absolute;inset:0"><span class="blob2 st-tail" data-tail></span><span class="blob st-head" data-headdrop></span></div>
</div>
<div data-fields style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"></div>
<div class="cl-board">
<section class="card" data-next></section>
<section class="card" data-deal hidden></section>
<section class="card" data-contracts></section>
<section class="card" data-objects></section>
<section class="card" data-rel></section>
<section class="card" data-finance></section>
</div>
<span class="label">Лента клиента</span>
<div class="hist" data-feed></div>
<div class="actions bottom-bar">
  <a data-call class="act">${icon('phone', 20)}Звонок</a>
  <button data-write class="act">${icon('send', 20)}Написать</button>
  <a href="#/calc?client=${encodeURIComponent(params.id || '')}" data-calc class="act">${icon('calc', 20)}Расчёт</a>
  <button class="act primary" data-send-pick>${icon('file', 20)}Подборка</button>
</div>
<div data-overlay></div>
</div>`;
  },

  mount(root, params) {
    const events = new AbortController();
    let isNew = params.new === '1';
    let c = isNew ? { id: 'new', name: '', phone: '', note: '', stage: 0, budget: '', fee: '', pay: '', type: '', loc: '' } : { ...(byId(params.id) || clients[0]) };
    let editing = isNew, draft = isNew ? { ...c } : null, err = '';
    const messages = [
      { me: false, text: 'Добрый день! Посмотрела подборку, второй ЖК понравился', time: '28 ноя, 18:40' },
      { me: true, text: 'Отлично! Посчитаю для него рассрочку и семейную ипотеку и пришлю сравнение', time: '28 ноя, 18:52' }
    ];
    const $ = (s) => root.querySelector(s);

    // Договоры клиента: число и последние; полный список и создание из рыбы — в окне «Договоры»
    const drawContracts = async () => {
      const box = $('[data-contracts]');
      box.innerHTML = `<div class="row-between"><span class="h2">Договоры</span><button class="btn ghost" type="button" data-open-contracts>Открыть</button></div><span class="label" data-contracts-sum>…</span>`;
      try {
        const list = await contractsOf(c.id);
        box.querySelector('[data-contracts-sum]').innerHTML = list.length
          ? list.slice(0, 3).map((r) => `<span class="cl-doc"><b>${esc(r.title)}</b> · ${esc(r.status)}</span>`).join('') + (list.length > 3 ? `<span>и ещё ${list.length - 3}</span>` : '')
          : 'Договоров нет. Агентский, аванс, задаток, ДКП — из шаблона с данными клиента.';
      } catch { box.querySelector('[data-contracts-sum]').textContent = 'Договоры доступны на тарифе «Про».'; }
    };
    $('[data-contracts]').addEventListener('click', (e) => { if (e.target.closest('[data-open-contracts]')) openContracts({ clientId: c.id, onChange: drawContracts }); });

    // Сделка: где она на маршруте; окно маршрута — шаги, документы, сроки
    const drawDeal = () => {
      const box = $('[data-deal]'), cur = byId(c.id);
      box.hidden = isNew || !cur?.deal;
      if (box.hidden) return;
      const r = routeLine(cur);
      box.innerHTML = `<div class="row-between"><span class="h2">Сделка</span><button class="btn ghost" type="button" data-open-route>${cur.deal.route ? 'Маршрут' : 'Начать маршрут'}</button></div>
        <span class="deal-route-bar" aria-hidden="true"><i style="width:${r.pct}%"></i></span><span class="${r.late ? 'cl-late' : 'label'}">${esc(r.text)}</span>`;
    };
    $('[data-deal]').addEventListener('click', (e) => { if (e.target.closest('[data-open-route]')) openRoute({ clientId: c.id, onChange: () => { drawDeal(); drawExtras(); } }); });

    const drawCard = () => {
      const v = editing ? draft : c;
      $('[data-ini]').innerHTML = faceSvg(v.name);
      $('[data-head]').innerHTML = head(v, editing, err);
      $('[data-fields]').innerHTML = fields(v, editing);
      $('[data-finance]').innerHTML = financeFields(v, editing);
      $('[data-edit-btns]').innerHTML = editing
        ? `<div style="display:flex;gap:6px">${isNew ? '' : '<button class="btn" data-cancel>Отмена</button>'}<button class="btn primary" data-save>Сохранить</button></div>`
        : `<button class="btn" data-edit>${icon('edit', 16)}Изменить</button>`;
      $('[data-call]').setAttribute('href', 'tel:+' + digits(c.phone));
      $('[data-calc]').setAttribute('href', '#/calc?client=' + encodeURIComponent(c.id));
      drawExtras();
    };

    // Всё, что связано с клиентом в других модулях: задачи, объекты, связи, лента
    const when = (at) => { const d = new Date(at); return Number.isNaN(+d) ? esc(at) : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
    const drawExtras = () => {
      if (isNew) { ['[data-next]', '[data-objects]', '[data-rel]', '[data-contracts]'].forEach((k) => { $(k).hidden = true; }); $('[data-feed]').innerHTML = '<span class="label">Лента появится после сохранения карточки</span>'; return; }
      ['[data-next]', '[data-objects]', '[data-rel]', '[data-contracts]'].forEach((k) => { $(k).hidden = false; });
      drawContracts();
      drawDeal();
      const st = clientState(c);
      const open = listTasksFor(c.id);
      $('[data-next]').innerHTML = `${c.outcome ? `<div class="cl-outcome"><span>${esc(outcomeLabel(c.outcome))}${c.outcome.note ? ` · ${esc(c.outcome.note)}` : ''}</span><button class="btn" data-reopen>Вернуть в работу</button></div>` : ''}<div class="row-between"><span class="h2">Следующий шаг</span><span class="cl-health"><span class="dot" style="background:${st.health.color}"></span>${st.health.label}</span></div>
        ${st.health.why.length ? `<span class="label">${esc(st.health.why.join(' · '))}</span>` : ''}
        ${open.length ? open.slice(0, 3).map((t) => `<a class="cl-task" href="#/day-plan"><span class="label">${when(t.date)}${t.time ? ', ' + esc(t.time) : ''}</span><span>${esc(t.title)}</span></a>`).join('') : '<span style="color:var(--y)">Следующий шаг не запланирован</span>'}
        <button class="btn ghost" data-new-task="${esc(c.id)}">${icon('checklist', 16)} Новая задача</button>`;
      const links = linksForClient(c.id);
      const sug = suggestions(c).slice(0, 3);
      const objRow = (l) => { const o = getObject(l.objectId); if (!o) return ''; return `<div class="cl-obj"><a href="#/object?id=${encodeURIComponent(o.id)}" class="cl-obj-t"><b>${o.data.price ? rub(o.data.price) : ''}</b><span>${esc(summary(o.data))}</span><span class="label">${esc([o.data.complex, o.data.address].filter(Boolean).join(' · '))}${l.role === 'seller' ? ' · продаёт' : ''}</span></a>
        ${l.role === 'seller' ? '' : `<div class="cl-react" role="group" aria-label="Реакция клиента">${REACTIONS.map(([k, n]) => `<button class="ts-chip-btn${l.status === k ? ' on' : ''}" aria-pressed="${l.status === k}" data-react="${k}" data-obj="${esc(o.id)}">${n}</button>`).join('')}</div>`}
        <button class="ts-x" data-unlink-obj="${esc(o.id)}" data-role="${l.role}" aria-label="Убрать объект из карточки">×</button></div>`; };
      $('[data-objects]').innerHTML = `<div class="row-between"><span class="h2">Объекты</span><span class="label">${links.length} в подборке</span></div>
        ${links.map(objRow).join('') || '<span class="label">Пока ни одного объекта. Добавьте из подходящих или из карточки объекта.</span>'}
        ${sug.length ? `<span class="label" style="margin-top:8px">Подходят по запросу</span>${sug.map((m) => `<div class="cl-obj"><a href="#/object?id=${encodeURIComponent(m.object.id)}" class="cl-obj-t"><b>${rub(m.object.data.price)}</b><span>${esc(summary(m.object.data))}</span><span class="label">${esc(m.why.join(' · '))}</span></a><button class="btn" data-add-obj="${esc(m.object.id)}">В подборку</button></div>`).join('')}` : ''}`;
      const rel = relationsFor(c.id);
      $('[data-rel]').innerHTML = `<span class="h2">Связи</span>
        ${rel.map((r) => { const o = byId(r.other); return o ? `<div class="cl-rel"><span class="avatar face" style="width:32px;height:32px" data-peek="${esc(o.id)}">${faceSvg(o.name)}</span><button class="peek-name" data-peek="${esc(o.id)}">${esc(o.name)}</button><span class="label" style="flex:1">${esc(r.label)}</span><button class="ts-x" data-unrel="${esc(o.id)}" aria-label="Убрать связь с ${esc(o.name)}">×</button></div>` : ''; }).join('') || '<span class="label">Семья, созаёмщики, кто порекомендовал</span>'}
        <form class="cl-rel-add" data-rel-add novalidate><input class="input" name="name" list="rel-people" autocomplete="off" placeholder="Имя" aria-label="Имя"><datalist id="rel-people">${clients.filter((x) => x.id !== c.id).map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist><select class="input" name="kind" aria-label="Кем приходится">${RELATIONS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>${phoneFields()}<span class="err" data-rel-err aria-live="polite"></span><button class="btn">Связать</button></form>`;
      const feed = timeline(c.id);
      $('[data-feed]').innerHTML = feed.length ? feed.map((e) => `<div><i></i><span>${esc(e.text)}</span><span class="label" style="font-size:var(--fs-xs)">${when(e.at)}</span></div>`).join('') : '<span class="label">Событий пока нет: звонки, задачи, расчёты и объекты появятся здесь сами</span>';
    };

    // Этапы: нажатие на название или перетаскивание капли
    const track = $('[data-track]');
    const drop = $('[data-headdrop]'), tail = $('[data-tail]');
    // Точка этапа — центр своей колонки названий: капля, точки и подписи стоят на одной оси
    const n = STAGES.length;
    const stepX = (i) => (i + 0.5) * track.clientWidth / n;
    const placeDrop = (x) => { drop.style.left = Math.round(x - 9) + 'px'; tail.style.left = Math.round(x - 6) + 'px'; };
    const drawStages = () => {
      placeDrop(stepX(c.stage));
      $('[data-stage-names]').innerHTML = STAGES.map((s, i) => `<button data-stage="${i}" class="${i === c.stage ? 'on' : ''}" title="${esc(s)}" aria-label="${esc(s)}">${esc(s.split(' / ')[0])}</button>`).join('');
    };
    // Ширина меняется (поворот, боковое меню) — капля остаётся на своём этапе
    const sized = new ResizeObserver(() => placeDrop(stepX(c.stage)));
    sized.observe(track);
    // Этап меняется через общий setStage: дата перехода и запись в ленту, как в воронке
    const moveStage = (stage) => {
      if (isNew) c.stage = stage;
      else { try { c = setStage(c.id, stage) || c; } catch { c.stage = stage; } drawExtras(); }
      if (draft) draft.stage = c.stage;
    };
    const offDrag = dragX(track, {
      threshold: 0,
      onMove: (x) => { drop.style.transform = 'scale(1.25,.8)'; placeDrop(Math.max(stepX(0), Math.min(stepX(4), x))); },
      onEnd: (x) => { drop.style.transform = 'none'; moveStage(Math.max(0, Math.min(n - 1, Math.round(x * n / track.clientWidth - 0.5)))); haptic('light'); drawStages(); }
    });

    const overlay = $('[data-overlay]');
    let offPicker = () => {};
    const picker = (toast = '') => {
      offPicker();
      overlay.innerHTML = `<div class="backdrop" data-close></div>
<div class="sheet open" style="height:auto;animation:up var(--slow) var(--ease) both;padding:12px 16px 24px;display:flex;flex-direction:column;gap:12px">
  <span style="align-self:center;width:40px;height:4px;border-radius:var(--radius-sm);background:var(--ln)"></span>
  <b style="font-size:17px">Написать: ${esc(c.name)}</b>
  <button class="card" data-tg style="flex-direction:row;align-items:center;gap:12px;text-align:left;border:none;box-shadow:inset 0 0 0 1.5px var(--l2)">
    <span style="width:44px;height:44px;border-radius:var(--radius-lg);background:var(--ink);color:var(--onink);display:flex;align-items:center;justify-content:center">${icon('send')}</span>
    <span style="flex:1;display:flex;flex-direction:column;gap:2px"><b>Telegram</b><span class="label">Чат внутри cube CRM · переписка сохраняется в карточке</span></span>›
  </button>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
    <button class="card" data-max style="text-align:left;border:none;gap:8px"><span class="msg-ico">M</span><b>MAX</b><span class="label" style="font-size:var(--fs-xs)">Открыть чат в приложении</span></button>
    <a class="card" href="https://wa.me/${digits(c.phone)}" target="_blank" rel="noopener" style="gap:8px"><span class="msg-ico">W</span><b>WhatsApp</b><span class="label" style="font-size:var(--fs-xs)">Открыть чат в приложении</span></a>
  </div>
  ${toast ? `<span class="label pop" style="text-align:center">${toast}</span>` : ''}
  <button class="btn" data-close style="background:transparent;color:var(--mu)">Отмена</button>
</div>`;
      offPicker = dismissable(overlay.querySelector('.sheet'), () => { overlay.innerHTML = ''; offPicker = () => {}; });
    };
    const chat = (msgErr = false) => {
      overlay.innerHTML = `<div class="chat">
  <div class="chat-head"><button data-close aria-label="Назад к карточке" style="border:none;background:transparent;color:var(--mu)">${icon('back')}</button><span class="avatar face" style="width:38px;height:38px">${faceSvg(c.name)}</span><div style="flex:1"><b>${esc(c.name)}</b><div class="label" style="font-size:var(--fs-xs)">Telegram</div></div><a href="tel:+${digits(c.phone)}" aria-label="Позвонить">${icon('phone', 20)}</a></div>
  <div class="chat-body" data-body><span class="label" style="align-self:center;font-size:var(--fs-xs)">Переписка сохраняется в истории касаний</span>
    ${messages.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.text)}<span>${m.time}</span></div>`).join('')}</div>
  <div style="padding:8px 16px 0;display:flex;gap:6px;overflow-x:auto">${QUICK.map(([l], i) => `<button class="btn ghost" data-quick="${i}" style="flex:none;height:32px;font-size:12px">${l}</button>`).join('')}</div>
  ${msgErr ? '<span class="err" style="padding:6px 16px 0">Введите текст сообщения</span>' : ''}
  <form data-send style="padding:10px 16px 20px;display:flex;gap:8px"><input class="input" data-msg placeholder="Сообщение" aria-label="Сообщение" style="flex:1;border-radius:var(--radius-lg)"><button class="icon-btn" style="background:var(--ink);color:var(--onink)" aria-label="Отправить">${icon('send', 20)}</button></form>
</div>`;
      const body = overlay.querySelector('[data-body]');
      body.scrollTop = body.scrollHeight;
    };
    const send = (text) => {
      const t = String(text || '').trim();
      if (!t) { chat(true); return; }
      messages.push({ me: true, text: t, time: now() });
      addEvent(c.id, 'msg', `Сообщение в Telegram: ${t}`);
      haptic('light');
      chat();
    };

    root.addEventListener('input', (e) => {
      const input = e.target.closest('[data-money-input]');
      if (!input || e.isComposing) return;
      // Считаем цифры и десятичный знак слева от курсора, чтобы пробелы не сдвигали ввод.
      const before = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\s/g, '').length;
      const formatted = formatMoneyInput(input.value);
      if (formatted === input.value) return;
      input.value = formatted;
      let position = 0, characters = 0;
      while (position < formatted.length && characters < before) {
        if (!/\s/.test(formatted[position])) characters++;
        position++;
      }
      input.setSelectionRange(position, position);
    }, { signal: events.signal });

    root.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('[data-edit]')) { editing = true; draft = { ...c }; err = ''; drawCard(); return; }
      if (t.closest('[data-cancel]')) { editing = false; draft = null; err = ''; drawCard(); return; }
      if (t.closest('[data-save]')) {
        root.querySelectorAll('[data-f]').forEach((i) => { draft[i.dataset.f] = i.hasAttribute('data-money-input') ? parseMoneyInput(i.value) : i.value; });
        if (!draft.name.trim()) { err = 'Введите имя клиента'; drawCard(); return; }
        const phones = readPhones($('[data-head] [data-phones]'));
        [draft.phone = '', ...draft.phones] = phones;
        if (!phones.length || !phones.every(phoneOk)) { err = 'Проверьте номер: нужно 11 цифр, например +7 916 000-00-00'; drawCard(); return; }
        for (const key of ['commission', 'commissionReceived']) {
          if (draft[key] !== '' && draft[key] != null && (!Number.isFinite(Number(draft[key])) || Number(draft[key]) < 0)) { err = 'Введите сумму комиссии от 0, не более двух знаков после запятой'; drawCard(); return; }
        }
        if (Number(draft.commissionReceived) > 0 && !draft.commissionReceivedDate) { err = 'Укажите дату получения комиссии'; drawCard(); return; }
        if (isNew) draft.stageAt = new Date().toLocaleDateString('sv-SE');
        try { c = saveClient(draft); }
        catch (error) {
          if (error.code === 'client_limit') showPlans({ ...accessRequirement('client', { new: '1' }, clientCount()), refresh: false });
          else { err = 'Не удалось сохранить карточку в браузере. Проверьте доступ к локальному хранилищу.'; drawCard(); }
          return;
        }
        if (isNew) { isNew = false; history.replaceState(history.state, '', '#/client?id=' + encodeURIComponent(c.id)); }
        editing = false; draft = null; err = ''; drawCard(); haptic('medium'); return;
      }
      const st = t.closest('[data-stage]');
      if (st) { moveStage(+st.dataset.stage); drawStages(); return; }
      if (t.closest('[data-reopen]')) { c = reopenClient(c.id) || c; drawExtras(); return; }
      const re = t.closest('[data-react]');
      if (re) { setLink(c.id, re.dataset.obj, { role: 'buyer', status: re.dataset.react }); const o = getObject(re.dataset.obj); addEvent(c.id, 'object', `${REACTIONS.find(([k]) => k === re.dataset.react)[1]}: ${summary(o?.data || {})}`, re.dataset.obj); haptic('light'); drawExtras(); return; }
      const add = t.closest('[data-add-obj]');
      if (add) { setLink(c.id, add.dataset.addObj, { role: 'buyer', status: 'match' }); addEvent(c.id, 'object', `В подборку: ${summary(getObject(add.dataset.addObj)?.data || {})}`, add.dataset.addObj); haptic('light'); drawExtras(); return; }
      const un = t.closest('[data-unlink-obj]');
      if (un) { removeLink(c.id, un.dataset.unlinkObj, un.dataset.role); drawExtras(); return; }
      const ur = t.closest('[data-unrel]');
      if (ur) { removeRelation(c.id, ur.dataset.unrel); drawExtras(); return; }
      if (t.closest('[data-send-pick]')) {
        const objs = linksForClient(c.id).filter((l) => l.role === 'buyer' && l.status !== 'disliked').map((l) => getObject(l.objectId)).filter(Boolean);
        if (!objs.length) { $('[data-objects]').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
        const text = `${c.name.split(' ')[0]}, подобрал(а) для вас:\n` + objs.map((o, i) => `${i + 1}. ${summary(o.data)}, ${rub(o.data.price)} — ${[o.data.complex, o.data.address].filter(Boolean).join(', ')}`).join('\n');
        addEvent(c.id, 'pdf', `Отправлена подборка: ${objs.length} объект(а)`);
        window.open(`https://wa.me/${digits(c.phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        drawExtras();
        return;
      }
      if (t.closest('[data-write]')) { picker(); return; }
      if (t.closest('[data-close]')) { offPicker(); offPicker = () => {}; overlay.innerHTML = ''; return; }
      if (t.closest('[data-tg]')) { chat(); return; }
      if (t.closest('[data-max]')) { picker('Откроется чат с клиентом в MAX. Касание запишется в историю.'); return; }
      const q = t.closest('[data-quick]');
      if (q) send(QUICK[+q.dataset.quick][1]);
    }, { signal: events.signal });
    // Связь: телефон обязателен. Номер уже есть у клиента — связываем с ним, иначе заводим нового лида.
    const addRel = (f) => {
      const say = (t) => { f.querySelector('[data-rel-err]').textContent = t; };
      const name = f.elements.name.value.trim(), kind = f.elements.kind.value, phones = readPhones(f);
      if (!phones.length) { say('Укажите телефон'); f.querySelector('[data-phone]').focus(); return; }
      if (!phones.every(phoneOk)) { say('Проверьте номер: нужно 11 цифр, например +7 916 000-00-00'); return; }
      let other = findByPhones(clients, phones) || (name && clients.find((x) => x.name.toLowerCase() === name.toLowerCase()));
      if (other?.id === c.id) { say('Это номер самого клиента'); return; }
      if (!other && !name) { say('Введите имя'); f.elements.name.focus(); return; }
      try {
        if (other) {
          const add = phones.filter((p) => !findByPhones([other], [p]));
          if (add.length) other = saveClient({ ...other, phone: other.phone || add.shift(), phones: [...(other.phones || []), ...add] });
        } else {
          const [phone, ...rest] = phones;
          other = saveClient({ id: 'new', name, phone, phones: rest, note: `${relationLabel(kind, true)}: ${c.name}`, stage: 0, budget: '', fee: '', pay: '', type: '', loc: '' });
          addEvent(other.id, 'relation', `Карточка создана из связей клиента ${c.name}`);
        }
      } catch (error) { say(error.code === 'client_limit' ? 'Достигнут лимит клиентов на тарифе' : 'Не удалось сохранить в браузере'); return; }
      addRelation(c.id, other.id, kind);
      addEvent(c.id, 'relation', `Связь: ${other.name}`);
      haptic('light');
      drawExtras();
    };
    root.addEventListener('submit', (e) => {
      if (e.target.matches('[data-rel-add]')) { e.preventDefault(); addRel(e.target); return; }
      if (!e.target.matches('[data-send]')) return;
      e.preventDefault();
      send(overlay.querySelector('[data-msg]').value);
    }, { signal: events.signal });

    drawCard();
    drawStages();
    return () => { events.abort(); offDrag?.(); offPicker(); sized.disconnect(); };
  }
};
