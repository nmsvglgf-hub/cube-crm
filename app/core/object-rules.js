// Объект недвижимости: шаги создания, поля и обязательность. Без DOM — этими же правилами
// будет проверять сервер перед выгрузкой фида.
// shortcut: обязательные поля — общий минимум для Авито, Циан и Яндекс Недвижимости;
// точные требования каждой площадки сверить с их документацией фидов при подключении тестовых аккаунтов.

export const PLATFORMS = [
  ['avito', 'Авито'],
  ['cian', 'Циан'],
  ['yandex', 'Яндекс Недвижимость']
];

const isNew = (d) => d.market === 'new';
const notHouse = (d) => d.kind !== 'house';

export const STEPS = [
  { id: 'type', title: 'Тип', fields: [
    { k: 'deal', label: 'Сделка', type: 'choice', req: true, options: [['sale', 'Продажа'], ['rent', 'Аренда']] },
    { k: 'market', label: 'Рынок', type: 'choice', req: true, options: [['new', 'Новостройка'], ['resale', 'Вторичка']] },
    { k: 'kind', label: 'Тип объекта', type: 'choice', req: true, options: [['flat', 'Квартира'], ['room', 'Комната'], ['house', 'Дом'], ['commercial', 'Коммерция']] }
  ] },
  { id: 'address', title: 'Адрес', fields: [
    { k: 'city', label: 'Город', type: 'text', req: true, placeholder: 'Москва' },
    { k: 'address', label: 'Улица и дом', type: 'text', req: true, placeholder: 'ул. Тестовская, 10' },
    { k: 'complex', label: 'Жилой комплекс', type: 'text', req: isNew, show: isNew },
    { k: 'building', label: 'Корпус или секция', type: 'text', show: isNew },
    { k: 'deadline', label: 'Срок сдачи', type: 'text', req: isNew, show: isNew, placeholder: 'IV квартал 2027' }
  ] },
  { id: 'params', title: 'Параметры', fields: [
    { k: 'rooms', label: 'Комнат', type: 'choice', req: (d) => d.kind === 'flat', show: (d) => d.kind === 'flat', options: [['0', 'Студия'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4+']] },
    { k: 'area', label: 'Общая площадь, м²', type: 'number', req: true, min: 5, max: 5000 },
    { k: 'kitchen', label: 'Кухня, м²', type: 'number', min: 1, max: 300, show: notHouse },
    { k: 'floor', label: 'Этаж', type: 'number', req: notHouse, show: notHouse, min: -3, max: 150 },
    { k: 'floors', label: 'Этажей в доме', type: 'number', req: true, min: 1, max: 150 },
    { k: 'repair', label: 'Отделка', type: 'choice', req: true, options: [['none', 'Без отделки'], ['white', 'Предчистовая'], ['finish', 'Чистовая'], ['design', 'Дизайнерская']] },
    { k: 'bath', label: 'Санузел', type: 'choice', options: [['sep', 'Раздельный'], ['comb', 'Совмещённый'], ['many', 'Два и больше']] }
  ] },
  { id: 'price', title: 'Цена', fields: [
    { k: 'price', label: 'Цена, ₽', type: 'number', req: true, min: 1 },
    { k: 'mortgage', label: 'Подходит под ипотеку', type: 'toggle' },
    { k: 'bargain', label: 'Возможен торг', type: 'toggle' }
  ] },
  { id: 'media', title: 'Фото и описание', fields: [
    { k: 'photos', label: 'Фотографии', type: 'photos', req: true, min: 1, max: 20 },
    { k: 'description', label: 'Описание', type: 'textarea', req: true, minLength: 100, maxLength: 3000 }
  ] },
  { id: 'publish', title: 'Публикация', fields: [] }
];

const on = (rule, d) => (typeof rule === 'function' ? rule(d) : !!rule);
export const visibleFields = (step, d) => step.fields.filter((f) => f.show === undefined || f.show(d));

// Ошибки шага: { поле: текст }. Пустой объект — шаг заполнен.
export function validateStep(step, d) {
  const err = {};
  for (const f of visibleFields(step, d)) {
    const v = d[f.k];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
    if (empty) { if (on(f.req, d)) err[f.k] = 'Обязательное поле'; continue; }
    if (f.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n)) err[f.k] = 'Нужно число';
      else if (f.min !== undefined && n < f.min) err[f.k] = `Не меньше ${f.min}`;
      else if (f.max !== undefined && n > f.max) err[f.k] = `Не больше ${f.max}`;
    }
    if (f.minLength && String(v).trim().length < f.minLength) err[f.k] = `Минимум ${f.minLength} символов, сейчас ${String(v).trim().length}`;
    if (f.type === 'photos' && f.min && v.length < f.min) err[f.k] = `Нужно хотя бы ${f.min} фото`;
  }
  if (step.id === 'params' && notHouse(d) && Number(d.floor) > Number(d.floors)) err.floor = 'Этаж выше, чем этажей в доме';
  if (step.id === 'params' && d.kitchen && Number(d.kitchen) >= Number(d.area)) err.kitchen = 'Кухня больше общей площади';
  return err;
}

// Номер первого незаполненного шага (или STEPS.length - 1, если всё готово к публикации)
export function firstInvalidStep(d) {
  const i = STEPS.findIndex((s) => Object.keys(validateStep(s, d)).length);
  return i === -1 ? STEPS.length - 1 : i;
}

export const label = (k, v) => {
  for (const s of STEPS) for (const f of s.fields) if (f.k === k && f.options) return (f.options.find(([o]) => o === String(v)) || [, v])[1];
  return v;
};

// Короткая строка «2-к, 58 м², 7/17 эт.»
export function summary(d) {
  const rooms = d.kind === 'flat' ? (d.rooms === '0' ? 'Студия' : `${d.rooms === '4' ? '4+' : d.rooms}-к`) : label('kind', d.kind);
  return [rooms, d.area && `${d.area} м²`, d.kind !== 'house' && d.floor && `${d.floor}/${d.floors} эт.`].filter(Boolean).join(', ');
}
