// Вход и регистрация: почта или телефон + пароль. Пароль при регистрации генерирует система.
// Вход через Telegram — только внутри Telegram и только если Telegram привязан в «Интеграциях».
import { logoSvg } from '../../core/ui.js';
import { api, apiMode, refreshUser } from '../../core/session.js';
import { cloudPull } from '../../core/cloud.js';
import { haptic } from '../../core/telegram.js';

const ERR = {
  bad_credentials: 'Неверный логин или пароль',
  locked: 'Слишком много попыток. Вход заблокирован на 15 минут',
  exists: 'Аккаунт с такой почтой или телефоном уже есть — войдите',
  bad_email: 'Проверьте почту', bad_phone: 'Нужен российский номер: +7 и 10 цифр',
  bad_code: 'Неверный или просроченный код', weak_password: 'Пароль — не короче 8 символов',
  telegram_not_linked: 'Telegram не привязан к аккаунту. Войдите по паролю и привяжите его в «Интеграциях»'
};
const msg = (e) => ERR[e.code] || 'Не получилось. Проверьте соединение и попробуйте ещё раз';

const pass = (name, label, auto) => `<label class="ts-f"><span class="label">${label}</span><span class="lg-pass"><input class="input" name="${name}" type="password" autocomplete="${auto}" required minlength="8"><button type="button" class="lg-eye" data-eye aria-label="Показать пароль">Показать</button></span></label>`;
const loginField = `<label class="ts-f"><span class="label">Почта или телефон</span><input class="input" name="login" autocomplete="username" inputmode="email" required placeholder="agent@mail.ru или +7 900 000-00-00"></label>`;

const VIEWS = {
  login: () => `${loginField}${pass('password', 'Пароль', 'current-password')}
    <button class="btn primary">Войти</button>
    <button type="button" class="lg-link" data-view="reset">Забыли пароль?</button>`,
  register: () => `<div class="ts-chips" role="radiogroup" aria-label="Чем регистрироваться">
      <label class="ts-chip"><input type="radio" name="by" value="email" checked><span>Почта</span></label>
      <label class="ts-chip"><input type="radio" name="by" value="phone"><span>Телефон</span></label></div>
    <label class="ts-f"><span class="label" data-by-label>Почта</span><input class="input" name="id" required autocomplete="email" inputmode="email"></label>
    <label class="lg-consent"><input type="checkbox" name="consent" required><span>Согласен на обработку персональных данных по 152-ФЗ. Данные хранятся в России.</span></label>
    <button class="btn primary">Получить пароль</button>
    <span class="label">Пароль придёт на почту или в SMS. Его можно сменить после входа.</span>`,
  reset: () => `${loginField}
    <button class="btn primary" data-send-code>Прислать код</button>
    <div data-code-step hidden style="display:flex;flex-direction:column;gap:14px">
      <label class="ts-f"><span class="label">Код из письма или SMS</span><input class="input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      ${pass('newPassword', 'Новый пароль — от 8 символов', 'new-password')}
    </div>
    <button type="button" class="lg-link" data-view="login">Вспомнил пароль</button>`
};

export default {
  id: 'login', title: 'Вход', layout: 'mobile', chrome: false, bare: true, public: true,
  css: new URL('./style.css', import.meta.url).href,

  render() {
    const inTg = !!window.Telegram?.WebApp?.initData;
    return `<div class="screen lg">
<div class="lg-box">
  <div class="lg-logo">${logoSvg()}</div>
  ${apiMode() === 'demo' ? '<div class="lg-demo">Демо-режим: сервер не подключён, вход не проверяется. <a href="#/home">Открыть приложение ›</a></div>' : ''}
  <div class="lg-tabs" role="tablist"><button type="button" role="tab" data-view="login" class="on">Вход</button><button type="button" role="tab" data-view="register">Регистрация</button></div>
  <form data-form novalidate class="lg-form"></form>
  <div class="ts-err" data-err role="alert"></div>
  <div class="lg-ok" data-ok role="status"></div>
  ${inTg ? '<div class="lg-or"><span>или</span></div><button type="button" class="btn ghost" data-tg>Войти через Telegram</button><span class="label" style="text-align:center">Работает, если Telegram привязан к аккаунту в «Интеграциях»</span>' : ''}
</div>
</div>`;
  },

  mount(root) {
    const form = root.querySelector('[data-form]');
    const err = root.querySelector('[data-err]');
    const ok = root.querySelector('[data-ok]');
    let view = 'login';
    const show = (v) => {
      view = v;
      form.innerHTML = VIEWS[v]();
      err.textContent = ok.textContent = '';
      root.querySelectorAll('.lg-tabs [data-view]').forEach((b) => { b.classList.toggle('on', b.dataset.view === v); b.setAttribute('aria-selected', b.dataset.view === v); });
    };
    const enter = async () => { await refreshUser(); const changed = await cloudPull().catch(() => false); haptic('medium'); location.hash = '#/home'; if (changed) location.reload(); };
    const run = async (fn) => {
      err.textContent = '';
      const btn = form.querySelector('.btn.primary');
      btn?.setAttribute('disabled', '');
      try { await fn(); } catch (e) { err.textContent = msg(e); haptic('heavy'); } finally { btn?.removeAttribute('disabled'); }
    };
    const demo = () => apiMode() === 'demo';

    root.addEventListener('click', (e) => {
      const v = e.target.closest('[data-view]');
      if (v) { show(v.dataset.view); return; }
      const eye = e.target.closest('[data-eye]');
      if (eye) { const i = eye.previousElementSibling; const open = i.type === 'password'; i.type = open ? 'text' : 'password'; eye.textContent = open ? 'Скрыть' : 'Показать'; eye.setAttribute('aria-label', open ? 'Скрыть пароль' : 'Показать пароль'); return; }
      if (e.target.closest('[data-tg]')) run(async () => { await api('/api/auth/telegram/login', { method: 'POST', body: { initData: window.Telegram.WebApp.initData } }); await enter(); });
      if (e.target.closest('[data-send-code]')) {
        e.preventDefault();
        const login = form.elements.login.value.trim();
        if (!login) { err.textContent = 'Укажите почту или телефон'; return; }
        run(async () => {
          if (!demo()) await api('/api/auth/reset/request', { method: 'POST', body: { login } });
          ok.textContent = 'Если такой аккаунт есть, код уже отправлен. Он действует 10 минут.';
          form.querySelector('[data-code-step]').hidden = false;
          const b = form.querySelector('[data-send-code]');
          b.textContent = 'Сменить пароль'; b.removeAttribute('data-send-code');
        });
      }
    });
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'by') return;
      const phone = e.target.value === 'phone';
      const i = form.elements.id;
      form.querySelector('[data-by-label]').textContent = phone ? 'Телефон' : 'Почта';
      Object.assign(i, { value: '', inputMode: phone ? 'tel' : 'email', autocomplete: phone ? 'tel' : 'email', placeholder: phone ? '+7 900 000-00-00' : 'agent@mail.ru' });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = form.elements;
      if (view === 'login') {
        if (!f.login.value.trim() || !f.password.value) { err.textContent = 'Введите логин и пароль'; return; }
        run(async () => { if (!demo()) await api('/api/auth/login', { method: 'POST', body: { login: f.login.value.trim(), password: f.password.value } }); await enter(); });
      } else if (view === 'register') {
        if (!f.id.value.trim()) { err.textContent = 'Укажите почту или телефон'; f.id.focus(); return; }
        if (!f.consent.checked) { err.textContent = 'Нужно согласие на обработку персональных данных'; return; }
        const by = f.by.value, id = f.id.value.trim();
        run(async () => {
          if (!demo()) await api('/api/auth/register', { method: 'POST', body: { [by]: id } });
          show('login');
          form.elements.login.value = id;
          ok.textContent = `Пароль отправлен ${by === 'email' ? 'на почту' : 'в SMS на номер'} ${id}. Введите его ниже.`;
          form.elements.password.focus();
        });
      } else if (!form.querySelector('[data-code-step]').hidden) {
        run(async () => {
          if (String(f.newPassword.value).length < 8) throw { code: 'weak_password' };
          if (!demo()) await api('/api/auth/reset/confirm', { method: 'POST', body: { login: f.login.value.trim(), code: f.code.value.trim(), newPassword: f.newPassword.value } });
          await enter();
        });
      }
    });
    show('login');
  }
};
