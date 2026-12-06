// Уведомления из живых данных (задачи, карточки, лента) и отметка прочитанного (в localStorage).
import { icon } from './icons.js';
import { clients } from './data.js';
import { listTasks } from './tasks.js';
import { allTouches } from './client-links.js';
import { buildNotifications } from './metrics.js';
import { cloudSave } from './cloud.js';

const KEY = 'cube-read';
const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { return new Set(); } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify([...s])); cloudSave(KEY); } catch { /* без хранилища — до перезагрузки */ } };

export const notifications = () => buildNotifications(clients, listTasks(), allTouches());
export const isRead = (id) => load().has(id);
export const unreadCount = () => { const r = load(); return notifications().filter((n) => !r.has(n.id)).length; };
export const markRead = (id) => { const r = load(); r.add(id); save(r); };
export const markAllRead = () => { const r = load(); notifications().forEach((n) => r.add(n.id)); save(r); };

// Колокольчик для шапок экранов: ведёт в модуль уведомлений, сверху — красный счётчик.
export function bellButton() {
  const n = unreadCount();
  return `<a class="icon-btn bell" href="#/notifications" aria-label="Уведомления${n ? `, непрочитанных: ${n}` : ''}">${icon('bell', 20)}${n ? `<span class="badge" aria-hidden="true">${n > 9 ? '9+' : n}</span>` : ''}</a>`;
}
