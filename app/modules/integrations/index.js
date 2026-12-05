// Интеграции: площадки (Авито, Циан, Яндекс Недвижимость), мессенджеры (Telegram, WhatsApp, MAX), заявки с почты.
// Окно подключения — та же шторка/окно, что «Новая задача» (стили .ts в core/base.css).
import { backLink, esc } from '../../core/ui.js';
import { haptic } from '../../core/telegram.js';
import { GROUPS, INTEGRATIONS, isConnected, setConnected, connectedAt, feedUrl, inboxAddress, hookUrl } from '../../core/integrations.js';
import { api, apiMode } from '../../core/session.js';

const card = (id) => {
  const it = INTEGRATIONS[id];
  const on = isConnected(id);
  return `<div class="card ig-card">
  <div style="display:flex;gap:12px;align-items:flex-start">
    <span class="ig-mark">${it.mark}</span>
    <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px">
      <b style="font-weight:500">${it.name}</b>
      <span class="label">${it.does}</span>
    </div>
  </div>
  <div class="row-between">
    <span class="ig-status" style="color:${on ? 'var(--g)' : 'var(--mu)'}"><i style="background:${on ? 'var(--g)' : 'var(--ln)'}"></i>${on ? `Подключено ${connectedAt(id)}` : 'Не подключено'}</span>
    <button class="btn ${on ? 'ghost' : 'primary'}" data-open="${id}">${on ? 'Настроить' : 'Подключить'}</button>
  </div>
</div>`;
};

function sheet(id) {
  const it = INTEGRATIONS[id];
  const on = isConnected(id);
  const tgApp = !!window.Telegram?.WebApp?.initData;
  const copy = (v) => `<div class="ig-copy"><input class="input" readonly value="${esc(v)}" aria-label="Адрес для копирования"><button type="button" class="btn" data-copy="${esc(v)}">Копировать</button></div>`;
  const fields = it.fields.map(([k, l, type, optional, opts]) => type === 'select'
    ? `<label class="ts-f"><span class="label">${l}</span><select class="input" name="${k}">${opts.map((o) => `<option>${o}</option>`).join('')}</select></label>`
    : `<label class="ts-f"><span class="label">${l}${optional ? ' · необязательно' : ''}</span><input class="input" name="${k}" type="${type || 'text'}" autocomplete="off" ${optional ? '' : 'required'}></label>`).join('');
  return `<form method="dialog" novalidate>
  <div class="row-between"><b class="h2">${it.name}</b><button type="button" class="ts-x" data-close aria-label="Закрыть">×</button></div>
  <span class="label" style="font-size:13px">${it.how}</span>
  ${it.warn ? `<div class="ig-warn">${it.warn}</div>` : ''}
  ${it.feed ? `<div class="ts-f"><span class="label">Ссылка на фид ваших объектов</span>${copy(feedUrl(it.feed))}</div>` : ''}
  ${it.inbox ? `<div class="ts-f"><span class="label">Адрес для пересылки писем о заявках</span>${copy(inboxAddress())}</div>` : ''}
  ${it.hook ? `<div class="ts-f"><span class="label">Адрес для уведомлений о звонках</span>${copy(hookUrl(it.hook))}</div>` : ''}
  ${it.telegram ? (tgApp
    ? `<label class="ts-f"><span class="label">Пароль от аккаунта cube CRM — подтверждает, что Telegram ваш</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>`
    : '<div class="ig-warn" style="color:var(--tx)">Откройте cube CRM внутри Telegram и привяжите аккаунт там: Telegram передаст, кто вы, а вы подтвердите привязку паролем.</div>') : ''}
  ${fields}
  ${apiMode() === 'demo' && (fields || it.telegram) ? '<span class="label">Демо-режим без сервера: ключи никуда не отправляются, сохраняется только отметка о подключении.</span>' : ''}
  <div class="ts-err" data-err role="alert"></div>
  <div class="ts-row" style="justify-content:flex-end">
    ${on ? '<button type="button" class="btn ghost" data-off>Отключить</button>' : ''}
    ${!it.telegram || tgApp ? `<button class="btn primary">${on ? 'Сохранить' : 'Подключить'}</button>` : ''}
  </div>
</form>`;
}

export default {
  id: 'integrations', title: 'Интеграции', tab: 'profile', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen" style="gap:16px">
<div class="row-between">${backLink('#/profile')}<b style="font-weight:500">Интеграции</b><span style="width:44px"></span></div>
<span class="label" style="font-size:13px">Подключите площадки и мессенджеры — объекты будут выгружаться, а заявки и сообщения сами попадут в воронку. Ключи доступа хранятся только на сервере в зашифрованном виде.</span>
${GROUPS.map(([g, ids]) => `<span class="label">${g}</span><div class="ig-grid">${ids.map(card).join('')}</div>`).join('')}
</div>`;
  },

  mount(root) {
    let dlg = null;
    const close = () => { dlg?.classList.remove('in'); const d = dlg; dlg = null; setTimeout(() => { d?.close(); d?.remove(); }, 200); };

    const open = (id) => {
      dlg = document.createElement('dialog');
      dlg.className = 'ts';
      dlg.setAttribute('aria-label', INTEGRATIONS[id].name);
      dlg.innerHTML = sheet(id);
      document.body.appendChild(dlg);
      dlg.showModal();
      requestAnimationFrame(() => dlg.classList.add('in'));
      const f = dlg.querySelector('form');
      const err = dlg.querySelector('[data-err]');
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
      dlg.addEventListener('click', async (e) => {
        if (e.target === dlg || e.target.closest('[data-close]')) return close();
        const c = e.target.closest('[data-copy]');
        if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Скопировано'; } catch { c.previousElementSibling.select(); } return; }
        if (e.target.closest('[data-off]')) {
          if (apiMode() === 'server') await api(`/api/integrations/${id}`, { method: 'PUT', body: { creds: null } }).catch(() => {});
          setConnected(id, false); close(); dispatchEvent(new Event('cube:refresh'));
        }
      });
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const missing = [...f.querySelectorAll('[required]')].find((el) => !el.value.trim());
        if (missing) { err.textContent = 'Заполните обязательные поля'; missing.focus(); return; }
        const creds = Object.fromEntries([...f.querySelectorAll('input[name]:not([readonly]), select[name]')].map((el) => [el.name, el.value.trim()]));
        try {
          if (apiMode() === 'server') {
            if (id === 'telegram') await api('/api/auth/telegram/link', { method: 'POST', body: { password: creds.password, initData: window.Telegram.WebApp.initData } });
            else await api(`/api/integrations/${id}`, { method: 'PUT', body: { creds: Object.keys(creds).length ? creds : { enabled: '1' } } });
          }
        } catch (ex) {
          err.textContent = ex.code === 'bad_credentials' ? 'Неверный пароль' : ex.code === 'telegram_taken' ? 'Этот Telegram уже привязан к другому аккаунту' : 'Не удалось подключить, попробуйте ещё раз';
          return;
        }
        setConnected(id, true);
        haptic('medium');
        close();
        dispatchEvent(new Event('cube:refresh'));
      });
    };

    const onClick = (e) => { const b = e.target.closest('[data-open]'); if (b) open(b.dataset.open); };
    root.addEventListener('click', onClick);
    return () => { root.removeEventListener('click', onClick); if (dlg) { dlg.close(); dlg.remove(); } };
  }
};
