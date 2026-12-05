// Окно уведомлений: непрочитанные сверху с точкой акцента; нажатие отмечает прочитанным и ведёт к источнику.
import { icon } from '../../core/icons.js';
import { backLink, esc } from '../../core/ui.js';
import { notifications, isRead, markRead, markAllRead, unreadCount } from '../../core/notify.js';

const KIND = {
  task: ['checklist', 'var(--r)'],
  deal: ['bell', 'var(--r)'],
  back: ['users', 'var(--l2)'],
  quiet: ['users', 'var(--y)']
};

const item = (n) => {
  const [ic, color] = KIND[n.kind] || ['bell', 'var(--mu)'];
  const unread = !isRead(n.id);
  return `<a class="card tap ntf${unread ? ' unread' : ''}" href="${n.href}" data-n="${n.id}">
  <span class="ntf-ic" style="color:${color}">${icon(ic, 20)}</span>
  <span class="ntf-body"><b>${esc(n.title)}</b><span class="label">${esc(n.text)}</span></span>
  <span class="ntf-meta"><span class="label">${esc(n.time)}</span>${unread ? '<span class="ntf-dot" aria-label="Не прочитано"></span>' : ''}</span>
</a>`;
};

const list = () => {
  const all = notifications();
  const unread = all.filter((n) => !isRead(n.id));
  const read = all.filter((n) => isRead(n.id));
  return `${unread.length ? `<div class="label">Новые · ${unread.length}</div>${unread.map(item).join('')}` : '<div class="card label" style="text-align:center">Новых уведомлений нет. Здесь появятся просроченные задачи, истекающие брони и клиенты без касания</div>'}
${read.length ? `<div class="label" style="margin-top:8px">Прочитанные</div>${read.map(item).join('')}` : ''}`;
};

export default {
  id: 'notifications', title: 'Уведомления', tab: 'home', layout: 'mobile',
  css: new URL('./style.css', import.meta.url).href,

  render() {
    return `<div class="screen">
<div class="row-between">${backLink('#/home')}<b style="font-weight:500">Уведомления</b><button data-all style="min-height:44px;padding:0 8px;font:inherit;font-size:13px;font-weight:500;color:var(--link);background:none;border:none;cursor:pointer"${unreadCount() ? '' : ' hidden'}>Прочитать все</button></div>
<div data-list style="display:flex;flex-direction:column;gap:8px">${list()}</div>
</div>`;
  },

  mount(root) {
    const onClick = (e) => {
      if (e.target.closest('[data-all]')) {
        markAllRead();
        root.querySelector('[data-list]').innerHTML = list();
        e.target.closest('[data-all]').hidden = true;
        return;
      }
      const a = e.target.closest('[data-n]');
      if (a) markRead(a.dataset.n); // переход по ссылке — сам браузер
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }
};
