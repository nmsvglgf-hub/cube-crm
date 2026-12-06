// Профиль агента: кто вы (фото, имя, контакты-визитка), тариф с лимитом, ваши цифры, подключения и аккаунт.
// Разделы CRM здесь не повторяются — они в меню. Настройки — только шестерёнка вверху.
import { icon } from '../../core/icons.js';
import { backLink, esc, dismissable } from '../../core/ui.js';
import { clients, offers } from '../../core/data.js';
import { activePlan, showPlans } from '../../core/subscription.js';
import { getPlan } from '../../core/plans.js';
import { haptic } from '../../core/telegram.js';
import { depositStage } from '../../core/funnel.js';
import { allEvents } from '../../core/client-links.js';
import { listTasks } from '../../core/tasks.js';
import { GROUPS, INTEGRATIONS, isConnected } from '../../core/integrations.js';
import { apiMode, currentUser, api } from '../../core/session.js';
import { getUi, setUi } from '../../core/store.js';
import { myPhoto, setMyPhoto, photoFromFile, meAvatar, myProfile, saveProfile, contactLinks, cardText, touches } from '../../core/me.js';

const FIELDS = [
  ['name', 'Имя и фамилия', 'text', 'name', 'Анна Смирнова'],
  ['phone', 'Телефон', 'tel', 'tel', '+7 900 000-00-00'],
  ['email', 'Почта для клиентов', 'email', 'email', 'name@mail.ru'],
  ['agency', 'Агентство · необязательно', 'text', 'organization', 'Название агентства'],
  ['tg', 'Ник в Telegram', 'text', 'off', 'anna_realty'],
  ['wa', 'WhatsApp, если номер другой', 'tel', 'off', 'как телефон'],
  ['max', 'Номер в MAX', 'tel', 'off', '+7 900 000-00-00']
];

const inWork = () => clients.filter((c) => !c.outcome);
const stats = () => [
  [inWork().length, 'в работе'],
  [clients.filter((c) => c.stage >= depositStage() && !c.outcome).length, 'в сделках'],
  [touches(allEvents(), listTasks()), 'касаний за 30 дней']
];

// Тариф: сколько клиентов из лимита уже занято
function planBlock() {
  const plan = getPlan(activePlan()), n = clients.length, lim = plan.clientLimit;
  const pct = Number.isFinite(lim) ? Math.min(100, Math.round(n / lim * 100)) : 0;
  return `<section class="card pf-plan" aria-label="Тариф">
  <div class="row-between"><div><span class="label">Тариф</span><b class="pf-plan-name">${esc(plan.title)}</b></div><button type="button" class="btn ghost pf-small" data-plan>Сменить</button></div>
  ${Number.isFinite(lim)
    ? `<div class="pf-bar" role="progressbar" aria-label="Клиентов из лимита" aria-valuemin="0" aria-valuemax="${lim}" aria-valuenow="${n}"><i class="grow-x${n >= lim ? ' full' : pct >= 80 ? ' warn' : ''}" style="width:${pct}%"></i></div><span class="label">${n} из ${lim} клиентов${n >= lim ? ' — лимит исчерпан, новых добавить нельзя' : ''}</span>`
    : `<span class="label">Клиенты без лимита · ${n} в базе</span>`}
</section>`;
}

// Визитка: как вас видят клиенты, ссылки «написать» и «Поделиться»
function cardBlock(p) {
  const links = contactLinks(p);
  return `<section class="card pf-card" aria-labelledby="pf-card-h">
  <div class="row-between"><b id="pf-card-h" class="h2">Визитка</b><button type="button" class="btn ghost pf-small" data-edit>${p.name ? 'Изменить' : 'Заполнить'}</button></div>
  ${p.name || links.length ? `<dl class="pf-dl">
    ${p.phone ? `<div><dt>Телефон</dt><dd>${esc(p.phone)}</dd></div>` : ''}
    ${p.email ? `<div><dt>Почта</dt><dd>${esc(p.email)}</dd></div>` : ''}
    ${p.agency ? `<div><dt>Агентство</dt><dd>${esc(p.agency)}</dd></div>` : ''}
    ${p.tg ? `<div><dt>Telegram</dt><dd>@${esc(p.tg)}</dd></div>` : ''}
    ${p.max ? `<div><dt>MAX</dt><dd>${esc(p.max)}</dd></div>` : ''}
  </dl>
  ${links.length ? `<div class="pf-links">${links.map(([l, h]) => `<a class="ts-chip-btn" href="${esc(h)}" target="_blank" rel="noopener">${l}</a>`).join('')}</div>` : ''}
  <button type="button" class="btn primary" data-share${p.name ? '' : ' disabled'}>${icon('send', 18)}Поделиться визиткой</button>
  <span class="label" data-share-ok role="status"></span>`
    : '<span class="label">Имя, телефон и мессенджеры — клиент получит их одной ссылкой, а не будет искать в переписке.</span>'}
</section>`;
}

// Подключения по группам: «Площадки 1 из 4», значки с зелёной точкой у работающих
function linksBlock() {
  const all = GROUPS.flatMap(([, ids]) => ids), on = all.filter(isConnected).length;
  const mark = (id) => `<span class="pf-mark${isConnected(id) ? ' on' : ''}" title="${esc(INTEGRATIONS[id].name)}: ${isConnected(id) ? 'подключено' : 'не подключено'}">${INTEGRATIONS[id].mark}</span>`;
  return `<a class="card tap pf-int" href="#/integrations" aria-label="Подключения: ${on} из ${all.length}. Открыть интеграции">
  <div class="row-between"><b class="h2">Подключения</b><span class="label">${on} из ${all.length} ›</span></div>
  ${GROUPS.map(([g, ids]) => `<div class="pf-group"><span class="label">${g} · ${ids.filter(isConnected).length}/${ids.length}</span><div class="pf-marks">${ids.map(mark).join('')}</div></div>`).join('')}
  ${on ? '' : '<span class="label">Подключите площадку, мессенджер или телефонию — заявки и звонки сами попадут в воронку.</span>'}
</a>`;
}

// Условия застройщиков: перенесены из нижней панели в кабинет (решение владельца 06.12.2026)
const offersBlock = () => `<a class="card tap pf-int" href="#/offers" aria-label="Условия застройщиков: ${offers.length}. Открыть">
  <div class="row-between"><b class="h2">Условия застройщиков</b><span class="label">${offers.length} ›</span></div>
  ${offers.slice(0, 2).map((o) => `<span class="label">${esc(o.title)} · ${esc(o.meta.split(' · ')[0])}</span>`).join('')}
</a>`;

// Аккаунт: вход, Telegram, пароль, календарь, выход
function accountBlock() {
  const server = apiMode() === 'server', u = currentUser() || {};
  const cal = !!getUi().calendarAuto;
  const row = (l, v, extra = '') => `<div class="pf-row"><span>${l}</span>${extra || `<span class="label">${v}</span>`}</div>`;
  return `<section class="card pf-acc" aria-label="Аккаунт">
  <b class="h2">Аккаунт</b>
  ${server ? row('Вход', esc(u.email || u.phone || '—')) : row('Вход', 'Демо-версия, без входа')}
  ${server ? row('Telegram', u.telegramLinked ? 'Привязан' : 'Не привязан', u.telegramLinked ? '' : '<a class="link" href="#/integrations">Привязать</a>') : ''}
  ${server ? row('Пароль', '', '<button type="button" class="btn ghost pf-small" data-pass>Сменить</button>') : ''}
  ${row('Задачи в календарь телефона', '', `<button type="button" class="switch${cal ? ' on' : ''}" data-cal aria-pressed="${cal}" aria-label="Задачи в календарь телефона"><i></i></button>`)}
  ${server ? '<button type="button" class="pf-exit" data-logout>Выйти</button>' : ''}
</section>`;
}

const dialogHtml = (p) => `<form method="dialog" novalidate>
  <div class="row-between"><b class="h2">Визитка</b><button type="button" class="ts-x" data-close aria-label="Закрыть">×</button></div>
  ${FIELDS.map(([k, l, type, ac, ph]) => `<label class="ts-f"><span class="label">${l}</span><input class="input" name="${k}" type="${type}" autocomplete="${ac}" placeholder="${ph}" value="${esc(p[k])}"${k === 'tg' ? ' autocapitalize="off" spellcheck="false"' : ''}><span class="err" data-err-for="${k}"></span></label>`).join('')}
  <span class="label">Хранится на этом устройстве. Клиенты видят только то, что вы отправите им визиткой.</span>
  <div class="ts-row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Отмена</button><button class="btn primary">Сохранить</button></div>
</form>`;

const passHtml = `<form method="dialog" novalidate>
  <div class="row-between"><b class="h2">Смена пароля</b><button type="button" class="ts-x" data-close aria-label="Закрыть">×</button></div>
  <label class="ts-f"><span class="label">Текущий пароль</span><input class="input" name="old" type="password" autocomplete="current-password" required></label>
  <label class="ts-f"><span class="label">Новый пароль · не короче 8 символов</span><input class="input" name="new" type="password" autocomplete="new-password" minlength="8" required></label>
  <div class="ts-err" data-err role="alert"></div>
  <div class="ts-row" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Отмена</button><button class="btn primary">Сменить</button></div>
</form>`;

// Окно .ts: появление и уход по токенам, закрытие крестиком, затемнением и Esc
function openDialog(html, onSubmit) {
  const dlg = document.createElement('dialog');
  dlg.className = 'ts';
  dlg.innerHTML = html;
  document.body.appendChild(dlg);
  const close = () => { dlg.classList.remove('in'); setTimeout(() => { dlg.close(); dlg.remove(); }, 200); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) close(); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.querySelector('form').addEventListener('submit', async (e) => { e.preventDefault(); if (await onSubmit(dlg.querySelector('form'))) close(); });
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('in'));
  if (!matchMedia('(pointer: coarse)').matches) dlg.querySelector('input')?.focus();
  return dlg;
}

export default {
  id: 'profile', title: 'Профиль', tab: 'profile', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,
  render() {
    const p = myProfile(), u = currentUser() || {};
    return `<div class="screen pf">
<div class="row-between">${backLink('#/home')}<b class="pf-title">Профиль</b><a class="icon-btn pf-gear" href="#/settings" aria-label="Настройки">${icon('gear')}</a></div>
<section class="pf-head">
  <div class="pf-photo">
    <span class="avatar" data-av style="width:104px;height:104px;font-size:32px">${meAvatar(104)}</span>
    <button type="button" class="pf-cam" data-cam aria-haspopup="true" aria-label="${myPhoto() ? 'Фото: сменить или удалить' : 'Добавить фото'}">${icon('camera', 18)}</button>
    <input type="file" accept="image/*" data-photo class="sr-only" tabindex="-1" aria-hidden="true">
    <div class="pf-cam-menu" data-cam-menu role="menu" hidden><button type="button" role="menuitem" data-pick>Сменить фото</button><button type="button" role="menuitem" data-del>Удалить фото</button></div>
  </div>
  <span class="err" data-photo-err role="alert"></span>
  ${p.name ? `<h1 class="pf-name">${esc(p.name)}</h1>` : `<button type="button" class="pf-name pf-name-empty" data-edit>Как вас зовут?</button>`}
  ${p.agency || p.phone || u.email ? `<span class="label">${esc([p.agency, p.phone || u.email].filter(Boolean).join(' · '))}</span>` : ''}
</section>
<div class="pf-stats">${stats().map(([v, l]) => `<div class="card"><b>${v}</b><span class="label">${l}</span></div>`).join('')}</div>
${planBlock()}
${cardBlock(p)}
${linksBlock()}
${offersBlock()}
${accountBlock()}
</div>`;
  },
  mount(root) {
    const $ = (q) => root.querySelector(q);
    const refresh = () => dispatchEvent(new Event('cube:refresh'));

    // Фото: без фото камера сразу открывает выбор, с фото — маленькое меню «сменить / удалить»
    const input = $('[data-photo]'), err = $('[data-photo-err]'), menu = $('[data-cam-menu]'), cam = $('[data-cam]');
    let offMenu = () => {};
    const hideMenu = () => { offMenu(); offMenu = () => {}; menu.hidden = true; cam.setAttribute('aria-expanded', 'false'); };
    cam.addEventListener('click', () => {
      if (!myPhoto()) return input.click();
      if (!menu.hidden) return hideMenu();
      menu.hidden = false; cam.setAttribute('aria-expanded', 'true');
      offMenu = dismissable(menu.parentElement, hideMenu);
      menu.querySelector('button').focus();
    });
    menu.addEventListener('click', (e) => {
      if (e.target.closest('[data-pick]')) { hideMenu(); input.click(); }
      if (e.target.closest('[data-del]')) { hideMenu(); setMyPhoto(''); haptic('light'); refresh(); }
    });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      input.value = ''; // тот же файл можно выбрать снова
      if (!file) return;
      err.textContent = '';
      $('[data-av]').classList.add('pf-busy');
      try {
        if (!setMyPhoto(await photoFromFile(file))) throw new Error('Не хватило места в браузере для фото');
        haptic('medium');
        refresh();
      } catch (x) { err.textContent = x.message; $('[data-av]').classList.remove('pf-busy'); }
    });

    root.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-plan]')) return showPlans();
      if (t.closest('[data-edit]')) return openDialog(dialogHtml(myProfile()), (form) => {
        const data = Object.fromEntries(new FormData(form));
        const res = saveProfile(data);
        form.querySelectorAll('[data-err-for]').forEach((s) => { s.textContent = res.errors?.[s.dataset.errFor] || ''; });
        if (res.errors) { form.querySelector(`[name="${Object.keys(res.errors)[0]}"]`)?.focus(); return false; }
        haptic('medium'); refresh(); return true;
      });
      if (t.closest('[data-share]')) {
        const text = cardText(myProfile()), ok = $('[data-share-ok]');
        try {
          if (navigator.share) await navigator.share({ title: myProfile().name, text });
          else { await navigator.clipboard.writeText(text); ok.textContent = 'Визитка скопирована — вставьте её в чат с клиентом'; }
        } catch (x) { if (x?.name !== 'AbortError') ok.textContent = 'Не удалось поделиться. Скопируйте контакты вручную'; }
        return;
      }
      const cal = t.closest('[data-cal]');
      if (cal) { const on = !getUi().calendarAuto; setUi({ calendarAuto: on }); cal.classList.toggle('on', on); cal.setAttribute('aria-pressed', String(on)); haptic('light'); return; }
      if (t.closest('[data-pass]')) return openDialog(passHtml, async (form) => {
        const f = Object.fromEntries(new FormData(form)), out = form.querySelector('[data-err]');
        if (String(f.new).length < 8) { out.textContent = 'Новый пароль — не короче 8 символов'; return false; }
        try { await api('/api/auth/password', { method: 'POST', body: { oldPassword: f.old, newPassword: f.new } }); haptic('medium'); return true; }
        catch (x) { out.textContent = x.status === 401 || x.status === 403 ? 'Текущий пароль не подходит' : 'Не удалось сменить пароль, попробуйте ещё раз'; return false; }
      });
    });
    return hideMenu;
  }
};
