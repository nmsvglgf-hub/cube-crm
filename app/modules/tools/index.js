import { icon } from '../../core/icons.js';
import { backLink } from '../../core/ui.js';
import { getPlan, planAllows, TOOL_ACCESS } from '../../core/plans.js';
import { meAvatar } from '../../core/me.js';
import { activePlan } from '../../core/subscription.js';

const TOOLS = [
  { id: 'calc', icon: 'calc', title: 'Калькулятор ипотеки', description: 'Платёж, переплата и график на весь срок.', action: 'Открыть калькулятор' },
  { id: 'new-builds', icon: 'building', title: 'Новостройки', description: 'Условия покупки и предложения застройщиков.', action: 'Открыть раздел' },
  { id: 'contracts', icon: 'file', title: 'Договорная база', description: 'Реестр договоров с номерами, датами и статусами.', action: 'Открыть реестр' },
  { id: 'promo', icon: 'tag', title: 'Промо-материалы', description: 'Шаблоны для объявления, поста и сообщения клиенту.', action: 'Открыть шаблоны' },
  { id: 'market', icon: 'table', title: 'Аналитика рынка', description: 'Цены за квадратный метр по объектам вашей базы.', action: 'Посмотреть аналитику' }
];

export default {
  id: 'tools', title: 'Инструменты', tab: 'tools', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,
  render() {
    const current = activePlan();
    return `<div class="screen web tools-screen">
      <header class="row-between">${backLink('#/home')}<a class="avatar" href="#/profile" aria-label="Личный профиль">${meAvatar(44)}</a></header>
      <div class="tools-heading"><span class="tools-heading-icon">${icon('tools', 28)}</span><div><h1 class="h1">Инструменты</h1><p class="label">Всё для работы с запросом клиента.</p></div></div>
      <div class="cols">${TOOLS.map((tool) => {
        const required = TOOL_ACCESS[tool.id];
        const allowed = planAllows(current, required);
        return `<a class="card tap tools-item ${required === 'pro' ? 'tools-pro' : ''}" href="#/${tool.id}">
          <div class="row-between tools-item-top"><span class="tools-item-icon">${icon(tool.icon, 26)}</span>
            ${required === 'starter' ? '' : `<span class="tools-plan">${getPlan(required).title}</span>`}</div>
          <h2 class="h2">${tool.title}</h2><p class="label">${tool.description}</p>
          <span class="tools-item-action">${allowed ? tool.action : 'Посмотреть тарифы'}${icon('next', 18)}</span>
        </a>`;
      }).join('')}</div>
    </div>`;
  }
};
