// Маршрут сделки: шаги по типу сделки — кто отвечает, какие документы, сколько дней обычно занимает.
// Состояние хранится в карточке клиента: client.deal.route = { type, start, done: { шаг: дата }, docs: { 'шаг:номер': true }, due: { шаг: дата } }.
// Сроки — ориентир для планирования, не норматив: банки, застройщики и Росреестр работают по-разному.
import { iso } from './task-logic.js';

const S = {
  advance: { title: 'Аванс или задаток внесён', who: 'Покупатель', days: 0, docs: ['Договор аванса или задатка', 'Расписка в получении денег'] },
  approval: { title: 'Ипотека одобрена покупателю', who: 'Покупатель и банк', days: 3, docs: ['Паспорт и СНИЛС', 'Справка о доходах (2-НДФЛ или по форме банка)', 'Копия трудовой книжки или выписка СФР', 'Документы созаёмщиков'] },
  check: { title: 'Проверка объекта и продавца', who: 'Агент', days: 5, hint: 'Риски: собственность меньше 3–5 лет, наследство, дарение между чужими, маткапитал, доверенность, банкротство продавца.', docs: ['Свежая выписка ЕГРН', 'Правоустанавливающие документы продавца', 'Сведения о зарегистрированных в квартире', 'Справка об отсутствии долгов за ЖКУ', 'Справки ПНД и НД продавца', 'Нотариальное согласие супруга продавца', 'Разрешение опеки, если среди собственников есть дети'] },
  appraisal: { title: 'Оценка объекта', who: 'Оценщик', days: 3, docs: ['Отчёт об оценке'] },
  bankObject: { title: 'Объект одобрен банком', who: 'Банк', days: 5, docs: ['Отчёт об оценке в банке', 'Документы на объект в банке'] },
  insurance: { title: 'Страховка оформлена', who: 'Покупатель', days: 1, docs: ['Полис страхования жизни', 'Полис страхования объекта'] },
  signing: { title: 'Подписание ДКП', who: 'Продавец и покупатель', days: 2, docs: ['Договор купли-продажи', 'Кредитный договор, если ипотека', 'Паспорта сторон на сделке'] },
  payment: { title: 'Расчёты: аккредитив, СБР или ячейка', who: 'Банк', days: 0, docs: ['Договор аккредитива, СБР или аренды ячейки', 'Платёжное поручение'] },
  filing: { title: 'Документы поданы на регистрацию', who: 'Банк или МФЦ', days: 0, docs: ['Заявление на регистрацию', 'Оплаченная госпошлина', 'Опись принятых документов'] },
  registration: { title: 'Переход права зарегистрирован', who: 'Росреестр', days: 7, docs: ['Выписка ЕГРН на покупателя'] },
  release: { title: 'Деньги раскрыты продавцу', who: 'Банк', days: 1, docs: ['Подтверждение раскрытия аккредитива или СБР'] },
  handover: { title: 'Передача квартиры и ключей', who: 'Продавец и покупатель', days: 3, docs: ['Акт приёма-передачи', 'Показания счётчиков', 'Выписка продавца из квартиры (если по договору)'] },
  fee: { title: 'Комиссия получена', who: 'Агент', days: 1, docs: ['Акт оказанных услуг', 'Чек самозанятого или счёт'] },
  // Новостройка
  booking: { title: 'Квартира забронирована у застройщика', who: 'Покупатель', days: 0, docs: ['Заявление или договор бронирования'] },
  developer: { title: 'Проверка застройщика и дома', who: 'Агент', days: 1, docs: ['Разрешение на строительство', 'Проектная декларация (наш.дом.рф)', 'Банк эскроу по дому'] },
  ddu: { title: 'Подписание ДДУ', who: 'Покупатель и застройщик', days: 3, docs: ['Договор участия в долевом строительстве', 'Кредитный договор, если ипотека'] },
  dduReg: { title: 'ДДУ зарегистрирован', who: 'Росреестр', days: 7, docs: ['ДДУ с отметкой о регистрации'] },
  escrow: { title: 'Деньги на эскроу-счёте', who: 'Покупатель и банк', days: 1, docs: ['Договор эскроу-счёта', 'Подтверждение оплаты'] },
  acceptance: { title: 'Приёмка квартиры после сдачи дома', who: 'Покупатель', days: 30, docs: ['Акт приёма-передачи', 'Акт осмотра с замечаниями, если есть'] },
  ownership: { title: 'Собственность зарегистрирована', who: 'Покупатель', days: 10, docs: ['Выписка ЕГРН на покупателя'] },
  devFee: { title: 'Вознаграждение от застройщика получено', who: 'Агент', days: 30, docs: ['Акт по агентскому договору с застройщиком', 'Счёт или чек'] },
  // Альтернатива
  sellAdvance: { title: 'Аванс за свою квартиру получен', who: 'Покупатель своей квартиры', days: 0, docs: ['Договор аванса по своей квартире', 'Расписка'] },
  buyAdvance: { title: 'Аванс за новую квартиру внесён', who: 'Клиент', days: 2, docs: ['Договор аванса по новой квартире', 'Расписка'] },
  sync: { title: 'Даты обеих сделок согласованы', who: 'Агент', days: 2, hint: 'Обе сделки — в один день и через одни расчёты: если одно звено сорвётся, остановятся все.', docs: ['График сделки для всех сторон'] },
  double: { title: 'Подписание обоих ДКП', who: 'Все стороны', days: 1, docs: ['ДКП своей квартиры', 'ДКП новой квартиры'] },
  moveOut: { title: 'Своя квартира освобождена', who: 'Клиент', days: 14, docs: ['Выписка из своей квартиры', 'Акт приёма-передачи своей квартиры'] },
  // Аренда
  ownerCheck: { title: 'Проверка собственника', who: 'Агент', days: 1, docs: ['Выписка ЕГРН', 'Паспорт собственника', 'Согласие других собственников'] },
  lease: { title: 'Договор найма подписан', who: 'Наниматель и наймодатель', days: 1, docs: ['Договор найма', 'Акт с описью имущества и показаниями счётчиков'] },
  deposit: { title: 'Оплата и залог переданы', who: 'Наниматель', days: 0, docs: ['Расписка о получении оплаты и залога'] },
  keys: { title: 'Ключи переданы', who: 'Наймодатель', days: 0, docs: ['Акт передачи ключей'] }
};

export const ROUTES = [
  { id: 'resale-mortgage', title: 'Вторичка с ипотекой', steps: ['advance', 'approval', 'check', 'appraisal', 'bankObject', 'insurance', 'signing', 'payment', 'filing', 'registration', 'release', 'handover', 'fee'] },
  { id: 'resale-cash', title: 'Вторичка за свои деньги', steps: ['advance', 'check', 'signing', 'payment', 'filing', 'registration', 'release', 'handover', 'fee'] },
  { id: 'new', title: 'Новостройка (ДДУ, эскроу)', steps: ['booking', 'approval', 'developer', 'ddu', 'escrow', 'dduReg', 'devFee', 'acceptance', 'ownership'] },
  { id: 'alt', title: 'Альтернатива: продажа и покупка', steps: ['sellAdvance', 'buyAdvance', 'check', 'approval', 'sync', 'double', 'payment', 'filing', 'registration', 'release', 'moveOut', 'handover', 'fee'] },
  { id: 'rent', title: 'Аренда', steps: ['ownerCheck', 'lease', 'deposit', 'keys', 'fee'] }
];

export const routeById = (id) => ROUTES.find((r) => r.id === id) || ROUTES[0];
// Шаги маршрута с описаниями
export const stepsOf = (type) => routeById(type).steps.map((id) => ({ id, ...S[id] }));

// Тип по умолчанию — по тому, что известно о сделке
export function guessType(client) {
  const t = `${client?.deal?.object || ''} ${client?.note || ''}`.toLowerCase();
  if (/аренд|сдать|снять/.test(t)) return 'rent';
  if (/своя квартира в продаже|альтернатив/.test(t)) return 'alt';
  if (/(^|\s)жк(\s|$)|новострой|первичк|застройщик/.test(t)) return 'new';
  return client?.fee || /ипотек/.test(t) ? 'resale-mortgage' : 'resale-cash';
}

// Плановые даты: от даты старта, накопительно по типичной длительности шагов
export function planDates(type, start) {
  const d = new Date(start + 'T00:00'), out = {};
  for (const s of stepsOf(type)) { d.setDate(d.getDate() + s.days); out[s.id] = iso(d); }
  return out;
}

// Новый маршрут: тип, старт сегодня, плановые даты
export const newRoute = (type, today = new Date()) => ({ type, start: iso(today), done: {}, docs: {}, due: planDates(type, iso(today)) });

// Где сделка сейчас: сколько сделано, текущий шаг, просроченные
export function routeStatus(route, today = new Date()) {
  const steps = stepsOf(route.type), t = iso(today);
  const done = steps.filter((s) => route.done?.[s.id]);
  const current = steps.find((s) => !route.done?.[s.id]) || null;
  const overdue = steps.filter((s) => !route.done?.[s.id] && route.due?.[s.id] && route.due[s.id] < t);
  const docsTotal = steps.reduce((n, s) => n + s.docs.length, 0);
  const docsDone = steps.reduce((n, s) => n + s.docs.filter((_, i) => route.docs?.[`${s.id}:${i}`]).length, 0);
  return { total: steps.length, done: done.length, current, overdue, docsTotal, docsDone, finished: !current };
}

// Отметить шаг (дата выполнения) или снять отметку
export const markStep = (route, id, on, today = new Date()) => {
  const done = { ...route.done };
  if (on) done[id] = iso(today); else delete done[id];
  return { ...route, done };
};
export const markDoc = (route, key, on) => {
  const docs = { ...route.docs };
  if (on) docs[key] = true; else delete docs[key];
  return { ...route, docs };
};
// Смена типа: отметки общих шагов сохраняются, даты пересчитываются от старта
export const changeType = (route, type) => {
  const ids = new Set(routeById(type).steps);
  const keep = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.has(k.split(':')[0])));
  return { ...route, type, done: keep(route.done), docs: keep(route.docs), due: { ...planDates(type, route.start), ...keep(route.due) } };
};
