// Навигация CRM в одном месте: боковое меню десктопа и нижняя панель телефона с меню по долгому нажатию.
// Каждый раздел бокового меню обязан быть на телефоне: вкладкой, пунктом меню вкладки или каплей
// центральной кнопки (проверяет nav.test.js). Каждый пункт — ровно в одном месте.

// Боковое меню планшета и десктопа. match — какие модули подсвечивают пункт.
export const SIDE = [
  { label: 'Главная', icon: 'home', href: '#/home', match: ['home', 'web-dash'] },
  { label: 'План дня', icon: 'checklist', href: '#/day-plan', match: ['day-plan'] },
  { label: 'Клиенты', icon: 'users', href: '#/clients', match: ['clients', 'client'] },
  { label: 'Воронка', icon: 'kanban', href: '#/kanban', match: ['kanban'] },
  { label: 'Сделки', icon: 'deal', href: '#/deals', match: ['deals'] },
  { label: 'Таблица', icon: 'table', href: '#/table', match: ['table'] },
  { label: 'Объекты', icon: 'flat', href: '#/objects', match: ['objects', 'object', 'object-new'] },
  { label: 'Условия', icon: 'building', href: '#/offers', match: ['offers'] },
  { label: 'Расчёт', icon: 'calc', href: '#/calc', match: ['calc'] },
  { label: 'Инструменты', icon: 'tools', href: '#/tools', match: ['tools'] }
];

// Нижняя панель телефона; null — место центральной кнопки
export const TABS = [
  { id: 'home', label: 'Главная', icon: 'home', href: '#/home' },
  { id: 'clients', label: 'Клиенты', icon: 'users', href: '#/clients' },
  null,
  { id: 'offers', label: 'Условия', icon: 'building', href: '#/offers' },
  { id: 'tools', label: 'Сервисы', icon: 'tools', href: '#/tools' }
];

// Меню по долгому нажатию (и по правой кнопке / клавише меню): [иконка, название, пояснение, адрес, новая задача?]
// Названия — как в боковом меню. Страница самой вкладки открывается обычным нажатием, поэтому в её меню её нет.
export const MENUS = {
  home: { title: 'Главная', items: [['checklist', 'План дня', 'Задачи на сегодня', '#/day-plan'], ['bell', 'Уведомления', 'Новые события', '#/notifications']] },
  clients: { title: 'Клиенты', items: [['kanban', 'Воронка', 'Клиенты по этапам', '#/kanban'], ['deal', 'Сделки', 'Авансы, брони и сделки', '#/deals'], ['table', 'Таблица', 'Все клиенты списком', '#/table']] },
  offers: { title: 'Условия', items: [['flat', 'Объекты', 'Объекты в работе', '#/objects'], ['building', 'Новостройки', 'Предложения застройщиков', '#/new-builds'], ['edit', 'Новый объект', 'Добавить квартиру или дом', '#/object-new']] },
  tools: { title: 'Инструменты', items: [['calc', 'Расчёт', 'Калькулятор ипотеки', '#/calc'], ['file', 'Договорная база', 'Реестр договоров', '#/contracts'], ['tag', 'Промо-материалы', 'Шаблоны объявлений', '#/promo'], ['table', 'Аналитика рынка', 'Цены за метр по районам', '#/market'], ['plug', 'Интеграции', 'Площадки и сервисы', '#/integrations']] },
  quick: { title: 'Ещё', items: [['users', 'Мой профиль', 'Данные агента и тариф', '#/profile'], ['gear', 'Настройки', 'Тема, правила задач', '#/settings'], ['kanban', 'Своя воронка', 'Этапы под ваш способ работы', '#/funnel-setup']] }
};

// Капли центральной кнопки (короткое нажатие): создать
export const DROPS = [
  { icon: 'userPlus', label: 'Новый клиент', href: '#/client?new=1', x: -78, y: -70 },
  { icon: 'checklist', label: 'Новая задача', href: '#/day-plan', task: true, x: 0, y: -110 },
  { icon: 'calc', label: 'Новый расчёт', href: '#/calc', x: 78, y: -70 }
];

// Адреса, куда можно попасть с телефона без бокового меню (капли «создать» не считаются переходом в раздел)
export const mobileRoutes = () => [
  ...TABS.filter(Boolean).map((t) => t.href),
  ...Object.values(MENUS).flatMap((m) => m.items.map((i) => i[3]))
];
