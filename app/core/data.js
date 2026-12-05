// Демо-данные для разработки интерфейса.
// Карточки демо-режима сохраняются локально в браузере. Серверный адаптер — следующий этап.

import { canAddClient } from './plans.js';
import { activePlan } from './subscription.js';

export const STAGES = ['Лид', 'Подбор', 'Расчёт', 'Показ', 'Закрепление'];

export const clients = [
  { id: 'a', name: 'Анна Ковалёва', phone: '+7 916 482-17-35', note: 'Семья, 2 детей · из Telegram-канала', stage: 2, budget: 'до 14,5 млн', fee: '', pay: 'до 85 тыс.', type: '2-к, 55–65 м²', loc: 'Новая Москва, МО юго-запад', next: 'Звонок · вчера', status: 'r', lastTouchDays: 4 },
  { id: 'i', name: 'Игорь Петров', phone: '+7 925 301-44-90', note: 'Инвестиция · рекомендация', stage: 4, budget: '9,8 млн', fee: '2 млн', pay: '', type: '1-к', loc: 'Химки', next: 'Договор 10:00', status: 'g', lastTouchDays: 1,
    deal: { kind: 'Бронь', object: 'ЖК в Химках · 1-к, 38 м², 9 этаж', price: '9,8 млн', sum: '50 тыс.', until: '5 дек', daysLeft: 3, step: 1 } },
  { id: 'v', name: 'Виктория Лебедева', phone: '+7 916 205-90-14', note: 'Вторичка · своя квартира в продаже', stage: 4, budget: '15,2 млн', fee: '4 млн', pay: '', type: '2-к', loc: 'Сокол', next: 'Сделка в МФЦ 12 дек', status: '', lastTouchDays: 2,
    deal: { kind: 'Аванс', object: 'Сокол · 2-к, 54 м², 5 этаж, вторичка', price: '15,2 млн', sum: '200 тыс.', until: '12 дек', daysLeft: 10, step: 2 } },
  { id: 'm', name: 'Мария Соколова', phone: '+7 903 777-12-08', note: 'Переезд из региона', stage: 1, budget: '21 млн', fee: '5 млн', pay: '', type: '3-к', loc: 'ЗАО', next: '15 дн. без касания', status: 'r', lastTouchDays: 15 },
  { id: 'd', name: 'Дмитрий В.', phone: '+7 977 220-31-56', note: 'Ждёт сдачу корпуса', stage: 1, budget: '11 млн', fee: '3 млн', pay: '', type: '2-к', loc: 'Новая Москва', next: 'Ждёт сдачу корпуса', status: 'y', lastTouchDays: 21 },
  { id: 's', name: 'Сергей Н.', phone: '+7 915 640-08-77', note: 'Голосовой ввод', stage: 1, budget: '12 млн', fee: '', pay: '', type: '2-к', loc: 'Мытищи', next: 'Позвонить завтра 11:00', status: '', lastTouchDays: 0 },
  { id: 'o', name: 'Олег Ли', phone: '+7 926 115-73-02', note: 'Первичка, отделка', stage: 3, budget: '12 млн', fee: '3 млн', pay: '', type: '2-к', loc: 'Мытищи', next: 'Показ 3 дек, 12:30', status: '', lastTouchDays: 2 },
  { id: 'k', name: 'Ксения Р.', phone: '+7 985 404-66-19', note: 'Второй показ', stage: 3, budget: '17 млн', fee: '6 млн', pay: '', type: '3-к', loc: 'Красногорск', next: 'Второй показ', status: 'y', lastTouchDays: 9 },
  { id: 'e', name: 'Елена Ш.', phone: '+7 999 318-27-41', note: 'Новый лид', stage: 0, budget: '8 млн', fee: '', pay: '', type: 'студия', loc: 'Люберцы', next: 'Первый звонок', status: '', lastTouchDays: 0 }
];

const CLIENTS_KEY = 'cube-local-clients-v1';
function readClients() {
  try {
    const saved = JSON.parse(localStorage.getItem(CLIENTS_KEY) || 'null');
    if (Array.isArray(saved) && saved.every((c) => c && typeof c.id === 'string' && typeof c.name === 'string')) return saved;
  } catch { /* первое открытие или недоступное хранилище */ }
  return clients;
}
const storedClients = readClients();
if (storedClients !== clients) clients.splice(0, clients.length, ...storedClients);
export const clientCount = () => readClients().length;

export function saveClient(client) {
  const records = readClients();
  const record = { ...client };
  if (record.id === 'new') {
    if (!canAddClient(activePlan(), records.length)) throw Object.assign(new Error('client_limit'), { code: 'client_limit' });
    record.id = crypto.randomUUID();
  }
  const next = records.filter((c) => c.id !== record.id).concat(record);
  // При ошибке записи карточка остаётся в режиме редактирования.
  localStorage.setItem(CLIENTS_KEY, JSON.stringify(next));
  clients.splice(0, clients.length, ...next);
  return record;
}

export const tasks = [
  { id: 't1', time: 'вчера', title: 'Позвонить Анне К. — обсудить взнос', overdue: true, clientId: 'a' },
  { id: 't2', time: '09:30', title: 'Ответить Игорю П.', clientId: 'i' },
  { id: 't3', time: '10:00', title: 'Договор Игорю П.', clientId: 'i' },
  { id: 't4', time: '12:30', title: 'Показ ЖК с Олегом Л.', clientId: 'o' },
  { id: 't5', time: '16:00', title: 'PDF подборки Елене Ш.', clientId: 'e' },
  { id: 't6', time: '', title: 'Мария С. — появилась рассрочка 0%', silence: true, clientId: 'm' }
];

export const offers = [
  { title: 'Рассрочка 0% на 24 мес.', meta: 'ЖК на юго-западе · до 31 декабря · проверено вчера', clients: 'Мария С., Дмитрий В.' },
  { title: 'Семейная ипотека от застройщика 4%', meta: 'ЖК в Мытищах · до 15 января · проверено сегодня', clients: 'Сергей Н.' }
];

export const news = [
  { tag: 'Условия', date: 'сегодня', title: 'ЖК на юго-западе продлил рассрочку 0% на 24 месяца до 31 января', match: 'Подходит: Мария С., Дмитрий В.' },
  { tag: 'Комиссия', date: 'вчера', title: 'ЖК в Новой Москве поднял комиссию агентам с 3,5% до 4%', match: 'Подходит: Анна К.' },
  { tag: 'Старт продаж', date: '1 дек', title: 'Новый корпус в Мытищах: старт продаж 9 декабря', match: 'Подходит: Сергей Н., Олег Л.' },
  { tag: 'Брокер-тур', date: '30 ноя', title: 'Брокер-тур по ЖК в Химках 5 декабря в 11:00', match: '' }
];

export const money = [
  ['Сен', 0.30, true], ['Окт', 0.55, true], ['Ноя', 0.48, true],
  ['Дек', 0.42, false], ['Янв', 0.38, false], ['Фев', 0.25, false]
];

export const pipelineTrend = [0.62, 0.7, 0.66, 0.8, 0.9, 0.86, 1.05, 1.2];

export const funnelSums = ['0,9 млн', '3,1 млн', '1,4 млн', '1,2 млн', '0,3 млн'];

export const deadlines = [
  { day: 1, date: '3 дек', text: 'Показ ЖК · Олег Л.', color: 'var(--l2)' },
  { day: 3, date: '5 дек', text: 'Истекает бронь Игоря П.', color: 'var(--r)' },
  { day: 8, date: '10 дек', text: 'Конец акции в Мытищах · Сергей Н.', color: 'var(--y)' },
  { day: 13, date: '15 дек', text: 'Сдача корпуса · Дмитрий В.', color: 'var(--l1)' }
];

// Уведомления. shortcut: демо-данные; позже их будет присылать бот и сервер.
export const notifications = [
  { id: 'n1', kind: 'task', time: 'вчера', title: 'Просрочено: позвонить Анне К.', text: 'Обсудить первоначальный взнос', href: '#/client?id=a' },
  { id: 'n2', kind: 'client', time: '09:12', title: 'Игорь П. написал в Telegram', text: '«Можно договор сегодня до обеда?»', href: '#/client?id=i' },
  { id: 'n3', kind: 'offer', time: '08:40', title: 'Рассрочка 0% продлена до 31 января', text: 'Подходит: Мария С., Дмитрий В.', href: '#/offers' },
  { id: 'n4', kind: 'deadline', time: '08:00', title: 'Через 3 дня истекает бронь Игоря П.', text: '5 декабря', href: '#/client?id=i' },
  { id: 'n5', kind: 'client', time: '1 дек', title: 'Мария С. без касания 16 дней', text: 'Бот предлагает написать про рассрочку', href: '#/client?id=m' },
  { id: 'n6', kind: 'offer', time: '30 ноя', title: 'Брокер-тур по ЖК в Химках 5 декабря', text: 'Начало в 11:00', href: '#/offers' }
];

// Этапы сделки после закрепления клиента (экран «Сделки»)
export const DEAL_STEPS = ['Закреплён', 'Договор', 'Регистрация', 'Комиссия'];

export const byId = (id) => clients.find((c) => c.id === id);
export const initials = (name) => (name || '?').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export const statusColor = (s) => (s ? `var(--${s})` : 'var(--mu)');
