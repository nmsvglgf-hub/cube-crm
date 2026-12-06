// Объекты агента: демо-объекты + созданные в приложении (localStorage) + черновик мастера.
// shortcut: хранение в браузере; когда фронт подключится к ядру (server/) — читать и писать через /api/objects.

import { isConnected } from './integrations.js';
import { cloudSave } from './cloud.js';

const KEY = 'cube-objects', DRAFT = 'cube-object-draft';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); cloudSave(k); return true; } catch { return false; } };

// Статистика за 14 дней по площадке: просмотры по дням + итоги
const series = (base, seed) => Array.from({ length: 14 }, (_, i) => Math.max(0, Math.round(base * (0.6 + ((i * 7 + seed * 13) % 10) / 12) + i * base * 0.03)));
const pub = (status, base, seed, extra = {}) => {
  const views = status === 'published' ? series(base, seed) : Array(14).fill(0);
  const total = views.reduce((a, b) => a + b, 0);
  return { status, views, contacts: Math.round(total * 0.04), favorites: Math.round(total * 0.09), calls: Math.round(total * 0.015), url: '', ...extra };
};

const DEMO = [
  { id: 'o1', status: 'active', createdAt: '2026-11-18', data: { deal: 'sale', market: 'new', kind: 'flat', city: 'Москва', address: 'Новая Москва, Коммунарка', complex: 'ЖК на юго-западе', building: 'корпус 3', deadline: 'IV квартал 2027', rooms: '2', area: 58, kitchen: 12, floor: 7, floors: 17, repair: 'white', bath: 'sep', price: 14500000, mortgage: true, photos: [], description: 'Двухкомнатная квартира с предчистовой отделкой в строящемся корпусе. Окна на две стороны, кухня-гостиная 12 м², рядом школа и метро.' },
    pubs: { avito: pub('published', 46, 1), cian: pub('published', 31, 2), yandex: pub('moderation', 0, 3) },
    priceHistory: [['18 ноя', 14900000], ['26 ноя', 14500000]] },
  { id: 'o2', status: 'active', createdAt: '2026-11-25', data: { deal: 'sale', market: 'resale', kind: 'flat', city: 'Мытищи', address: 'ул. Мира, 12', rooms: '1', area: 38, kitchen: 9, floor: 4, floors: 9, repair: 'finish', bath: 'comb', price: 7900000, mortgage: true, bargain: true, photos: [], description: 'Однокомнатная квартира с ремонтом, 10 минут пешком до станции. Чистая продажа, один собственник, документы готовы к сделке.' },
    pubs: { avito: pub('published', 62, 4), cian: pub('rejected', 0, 5, { reason: 'Нужно фото планировки' }), yandex: pub('published', 18, 6) },
    priceHistory: [['25 ноя', 7900000]] },
  { id: 'o3', status: 'draft', createdAt: '2026-12-01', data: { deal: 'sale', market: 'new', kind: 'flat', city: 'Москва', address: 'Химки, ул. Победы', complex: 'ЖК в Химках', rooms: '3', area: 84, floors: 24, price: 18200000, photos: [] },
    pubs: {}, priceHistory: [] }
];

export const listObjects = () => [...read(KEY, []), ...DEMO];
export const getObject = (id) => listObjects().find((o) => o.id === id);
// Демо-объекты не должны искажать аналитику агента; копия демо после правки тоже считается демо
export const isDemoObject = (id) => DEMO.some((o) => o.id === id);

// Сохранить объект; platforms — куда отправить на публикацию (статус «на модерации»)
export function saveObject({ id, data, status, platforms = [] }) {
  const own = read(KEY, []);
  const prev = own.find((o) => o.id === id) || DEMO.find((o) => o.id === id);
  const o = {
    id: id || 'u' + Date.now(),
    createdAt: prev?.createdAt || new Date().toLocaleDateString('sv-SE'),
    status,
    data,
    pubs: { ...(prev?.pubs || {}), ...Object.fromEntries(platforms.map((p) => [p, prev?.pubs?.[p]?.status === 'published' ? prev.pubs[p] : pub('moderation', 0, 0)])) },
    priceHistory: prev?.priceHistory?.at(-1)?.[1] === data.price ? prev.priceHistory : [...(prev?.priceHistory || []), [new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }), data.price]]
  };
  write(KEY, [o, ...own.filter((x) => x.id !== o.id)]);
  return o;
}

// Снять с публикации на всех площадках (объект уходит в архив)
export function archiveObject(id) {
  const o = getObject(id);
  if (!o) return;
  saveObject({ id, data: o.data, status: 'archived' });
  const own = read(KEY, []);
  own[0].pubs = Object.fromEntries(Object.entries(own[0].pubs).map(([p, v]) => [p, { ...v, status: 'removed' }]));
  write(KEY, own);
}

export const getDraft = () => read(DRAFT, null);
export const setDraft = (d) => write(DRAFT, d);
export const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch {} };

// Итоги по объекту: только площадки, подключённые в «Интеграциях» — без подключения статистике неоткуда прийти.
// shortcut: цифры просмотров смоделированы (series); когда площадки начнут присылать статистику через ядро — брать её.
export function totals(o, connected = isConnected) {
  const ps = Object.entries(o.pubs || {}).filter(([p]) => connected(p)).map(([, v]) => v);
  const sum = (k) => ps.reduce((a, p) => a + (p[k] || 0), 0);
  const views = ps.reduce((a, p) => a + p.views.reduce((x, y) => x + y, 0), 0);
  const byDay = Array.from({ length: 14 }, (_, i) => ps.reduce((a, p) => a + (p.views[i] || 0), 0));
  return { views, contacts: sum('contacts'), favorites: sum('favorites'), calls: sum('calls'), byDay, conv: views ? (sum('contacts') / views * 100).toFixed(1) : '0' };
}

export const STATUS = {
  published: ['Опубликовано', 'var(--g)'],
  moderation: ['На модерации', 'var(--y)'],
  rejected: ['Отклонено', 'var(--r)'],
  removed: ['Снято', 'var(--mu)'],
  queued: ['В очереди', 'var(--mu)']
};
export const rub = (n) => Number(n || 0).toLocaleString('ru-RU') + ' ₽';
