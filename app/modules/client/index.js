// Карточка клиента: телефон, редактирование, этапы с каплей, звонок, выбор мессенджера, чат Telegram.
import { icon } from '../../core/icons.js';
import { backLink, dragX, esc } from '../../core/ui.js';
import { byId, clients, STAGES, initials, saveClient, clientCount } from '../../core/data.js';
import { formatMoneyInput, parseMoneyInput } from '../../core/finance.js';
import { haptic } from '../../core/telegram.js';
import { showPlans, accessRequirement } from '../../core/subscription.js';

const FIELDS = [['budget', 'Бюджет'], ['fee', 'Взнос'], ['pay', 'Платёж в месяц'], ['type', 'Тип'], ['loc', 'Локация', true]];
const HISTORY = [['Отправлен PDF: 3 ЖК, семейная ипотека', '28 ноября'], ['Расчёт: рассрочка против ипотеки', '27 ноября'], ['Первая встреча, запрос записан голосом', '25 ноября']];
const QUICK = [
  ['Отправить расчёт', 'Отправляю сравнение: рассрочка 0% и семейная ипотека для выбранного ЖК'],
  ['PDF подборки', 'Прикрепила PDF с подборкой из трёх ЖК под ваш бюджет'],
  ['Созвонимся?', 'Удобно созвониться сегодня, чтобы обсудить взнос?']
];
const digits = (s) => String(s || '').replace(/\D/g, '');
const now = () => { const d = new Date(); return `сегодня, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function head(c, editing, err) {
  if (!editing) {
    return `<span style="font-size:22px;font-weight:600">${esc(c.name)}</span>
      <a href="tel:${digits(c.phone) ? '+' + digits(c.phone) : ''}" style="display:flex;align-items:center;gap:6px;min-height:44px"><span style="color:var(--link)">${icon('phone', 14)}</span>${esc(c.phone)}</a>
      <span class="label">${esc(c.note)}</span>`;
  }
  return `<input class="input" data-f="name" value="${esc(c.name)}" aria-label="Имя клиента" style="font-size:16px;font-weight:600;height:38px">
    <input class="input" data-f="phone" type="tel" value="${esc(c.phone)}" aria-label="Телефон" placeholder="+7 900 000-00-00" style="height:36px;${err ? 'box-shadow:inset 0 0 0 1.5px var(--r)' : ''}">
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
    return `<div class="screen" style="padding-bottom:calc(110px + env(safe-area-inset-bottom))">
<div class="row-between">${backLink('#/clients')}<div data-edit-btns></div></div>
<div style="display:flex;align-items:center;gap:14px"><span class="avatar" data-ini style="width:56px;height:56px;font-size:17px"></span><div data-head style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"></div></div>
<div class="stage-names" data-stage-names></div>
<div class="stage-track" data-track>
  <span class="st-line"></span>${STAGES.map((_, i) => `<span class="st-dot" style="left:${i * 25}%"></span>`).join('')}
  <div class="goo-sm" style="position:absolute;inset:0"><span class="blob2 st-tail" data-tail></span><span class="blob st-head" data-headdrop></span></div>
</div>
<div data-fields style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"></div>
<div class="card" style="flex-direction:row;align-items:center;gap:10px;padding:10px 12px;background:color-mix(in srgb,var(--r) 12%,var(--s1));box-shadow:none"><span style="color:var(--r)">${icon('bell', 18)}</span><span style="flex:1;font-size:13px">Позвонить: обсудить взнос</span><span style="color:var(--r);font-size:12px">вчера</span></div>
<section class="card" data-finance></section>
<span class="label">История касаний</span>
<div class="hist">${HISTORY.map(([t, d]) => `<div><i></i><span>${t}</span><span class="label" style="font-size:var(--fs-xs)">${d}</span></div>`).join('')}</div>
<div class="actions bottom-bar">
  <a data-call class="act">${icon('phone', 20)}Звонок</a>
  <button data-write class="act">${icon('send', 20)}Написать</button>
  <a href="#/calc" class="act">${icon('calc', 20)}Расчёт</a>
  <button class="act primary">${icon('file', 20)}PDF</button>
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

    const drawCard = () => {
      const v = editing ? draft : c;
      $('[data-ini]').textContent = initials(v.name);
      $('[data-head]').innerHTML = head(v, editing, err);
      $('[data-fields]').innerHTML = fields(v, editing);
      $('[data-finance]').innerHTML = financeFields(v, editing);
      $('[data-edit-btns]').innerHTML = editing
        ? `<div style="display:flex;gap:6px">${isNew ? '' : '<button class="btn" data-cancel>Отмена</button>'}<button class="btn primary" data-save>Сохранить</button></div>`
        : `<button class="btn" data-edit style="display:flex;align-items:center;gap:6px">${icon('edit', 16)}Изменить</button>`;
      $('[data-call]').setAttribute('href', 'tel:+' + digits(c.phone));
    };

    // Этапы: нажатие на название или перетаскивание капли
    const track = $('[data-track]');
    const drop = $('[data-headdrop]'), tail = $('[data-tail]');
    const stepX = (i) => i * (track.clientWidth - 12) / 4 + 6;
    const placeDrop = (x) => { drop.style.left = Math.round(x - 9) + 'px'; tail.style.left = Math.round(x - 6) + 'px'; };
    const drawStages = () => {
      placeDrop(stepX(c.stage));
      $('[data-stage-names]').innerHTML = STAGES.map((s, i) => `<button data-stage="${i}" class="${i === c.stage ? 'on' : ''}">${s}</button>`).join('');
    };
    const offDrag = dragX(track, {
      threshold: 0,
      onMove: (x) => { drop.style.transform = 'scale(1.25,.8)'; placeDrop(Math.max(9, Math.min(track.clientWidth - 9, x))); },
      onEnd: (x) => { drop.style.transform = 'none'; c.stage = Math.max(0, Math.min(4, Math.round((x - 6) / ((track.clientWidth - 12) / 4)))); if (!isNew) { try { c = saveClient(c); } catch {} } if (draft) draft.stage = c.stage; haptic('light'); drawStages(); }
    });

    const overlay = $('[data-overlay]');
    const picker = (toast = '') => {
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
    };
    const chat = (msgErr = false) => {
      overlay.innerHTML = `<div class="chat">
  <div class="chat-head"><button data-close aria-label="Назад к карточке" style="border:none;background:transparent;color:var(--mu)">${icon('back')}</button><span class="avatar" style="width:38px;height:38px;font-size:13px">${initials(c.name)}</span><div style="flex:1"><b>${esc(c.name)}</b><div class="label" style="font-size:var(--fs-xs)">Telegram</div></div><a href="tel:+${digits(c.phone)}" aria-label="Позвонить">${icon('phone', 20)}</a></div>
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
        if (digits(draft.phone).length !== 11) { err = 'Проверьте номер: нужно 11 цифр, например +7 916 000-00-00'; drawCard(); return; }
        for (const key of ['commission', 'commissionReceived']) {
          if (draft[key] !== '' && draft[key] != null && (!Number.isFinite(Number(draft[key])) || Number(draft[key]) < 0)) { err = 'Введите сумму комиссии от 0, не более двух знаков после запятой'; drawCard(); return; }
        }
        if (Number(draft.commissionReceived) > 0 && !draft.commissionReceivedDate) { err = 'Укажите дату получения комиссии'; drawCard(); return; }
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
      if (st) { c.stage = +st.dataset.stage; if (draft) draft.stage = c.stage; if (!isNew) { try { c = saveClient(c); } catch {} } drawStages(); return; }
      if (t.closest('[data-write]')) { picker(); return; }
      if (t.closest('[data-close]')) { overlay.innerHTML = ''; return; }
      if (t.closest('[data-tg]')) { chat(); return; }
      if (t.closest('[data-max]')) { picker('Откроется чат с клиентом в MAX. Касание запишется в историю.'); return; }
      const q = t.closest('[data-quick]');
      if (q) send(QUICK[+q.dataset.quick][1]);
    }, { signal: events.signal });
    root.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-send]')) return;
      e.preventDefault();
      send(overlay.querySelector('[data-msg]').value);
    }, { signal: events.signal });

    drawCard();
    drawStages();
    return () => { events.abort(); offDrag?.(); };
  }
};
