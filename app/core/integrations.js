// Подключения площадок и мессенджеров: описание для экрана «Интеграции» и статус подключения.
// Ключи доступа браузер не хранит: в рабочей версии они уходят на сервер (server/, PUT /api/integrations/:platform)
// и лежат там зашифрованными. shortcut: без сервера (демо) сохраняется только отметка «подключено».

const KEY = 'cube-integrations';

export const GROUPS = [
  ['Площадки', ['avito', 'cian', 'yandex']],
  ['Мессенджеры', ['telegram', 'whatsapp', 'max']],
  ['Заявки', ['email']]
];

export const INTEGRATIONS = {
  avito: {
    name: 'Авито', mark: 'А',
    does: 'Выгрузка объектов, статистика просмотров и контактов, чаты с покупателями — в воронку',
    how: 'Ключи — в личном кабинете Авито, раздел API для профессионалов. Часть возможностей доступна только на платных тарифах Авито.',
    fields: [['clientId', 'Client ID'], ['clientSecret', 'Client Secret', 'password']]
  },
  cian: {
    name: 'Циан', mark: 'Ц',
    does: 'Выгрузка объектов фидом; заявки — из писем-уведомлений Циан',
    how: 'Скопируйте ссылку на фид и вставьте её в кабинете Циан в разделе загрузки объявлений.',
    feed: 'cian',
    fields: [['apiKey', 'Ключ доступа Циан (если выдан)', 'password', true]]
  },
  yandex: {
    name: 'Яндекс Недвижимость', mark: 'Я',
    does: 'Выгрузка объектов фидом; заявки — из писем-уведомлений',
    how: 'Скопируйте ссылку на фид и добавьте её в кабинете Яндекс Недвижимости в разделе фидов.',
    feed: 'yandex',
    fields: []
  },
  telegram: {
    name: 'Telegram', mark: 'T',
    does: 'Вход через Telegram, напоминания бота, переписка с клиентами в карточке',
    how: 'Привязка подтверждается паролем от аккаунта cube CRM. Без привязки вход через Telegram не работает.',
    telegram: true,
    fields: []
  },
  whatsapp: {
    name: 'WhatsApp', mark: 'W',
    does: 'Переписка с клиентами в карточке клиента',
    how: 'Подключение через сервис-посредник. Официальный API WhatsApp в России практически недоступен.',
    warn: 'Неофициальное подключение может привести к блокировке номера в WhatsApp. Лучше использовать отдельный рабочий номер.',
    fields: [['provider', 'Сервис', 'select', false, ['Wazzup', 'Chat2Desk', 'Green API']], ['apiKey', 'API-ключ сервиса', 'password']]
  },
  max: {
    name: 'MAX', mark: 'M',
    does: 'Бот MAX: напоминания и переписка с клиентами',
    how: 'Токен бота выдаётся на платформе для разработчиков MAX. Для бота нужна организация или ИП.',
    fields: [['token', 'Токен бота MAX', 'password']]
  },
  email: {
    name: 'Заявки на почту', mark: '@',
    does: 'Письма о заявках с Циан, Яндекс Недвижимости и сайтов превращаются в клиентов воронки',
    how: 'Настройте пересылку писем-уведомлений с вашей почты на этот адрес.',
    inbox: true,
    fields: []
  }
};

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const isConnected = (id) => !!read()[id];
export function setConnected(id, on) {
  const s = read();
  if (on) s[id] = new Date().toLocaleDateString('ru-RU'); else delete s[id];
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
export const connectedAt = (id) => read()[id] || null;

// shortcut: адреса фида и почты для заявок — образец; реальные выдаёт сервер для каждого агента
export const feedUrl = (kind) => `https://feed.cube-crm.ru/demo-agent/${kind}.xml`;
export const inboxAddress = () => 'leads-demo-agent@in.cube-crm.ru';
