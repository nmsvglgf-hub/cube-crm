import { icon } from '../../core/icons.js';
import { backLink } from '../../core/ui.js';
import { getPlan, planAllows, TOOL_ACCESS } from '../../core/plans.js';
import { meAvatar } from '../../core/me.js';
import { activePlan } from '../../core/subscription.js';

const LAST = 'cube-last-tool';
const TOOLS = [
  { id: 'calc', icon: 'calc', title: 'Калькулятор ипотеки', description: 'Платёж, график и сравнение способов покупки: 100%, ипотека, семейная, рассрочка.', action: 'Открыть калькулятор' },
  { id: 'new-builds', icon: 'building', title: 'Новостройки', description: 'Первичка из вашей базы и условия застройщиков.', action: 'Открыть раздел' },
  { id: 'contracts', icon: 'file', title: 'Договорная база', description: 'Договоры с клиентами и объектами, сроки с напоминанием, статусы.', action: 'Открыть реестр' },
  { id: 'promo', icon: 'tag', title: 'Промо-материалы', description: 'Объявление, пост и сообщение клиенту — данные объекта подставятся сами.', action: 'Открыть шаблоны' },
  { id: 'market', icon: 'table', title: 'Аналитика рынка', description: 'Медиана и разброс цены за м² по городам и комнатности.', action: 'Посмотреть аналитику' }
];
const lastTool = () => { try { return localStorage.getItem(LAST); } catch { return null; } };

export default {
  id: 'tools', title: 'Инструменты', tab: 'tools', layout: 'web',
  css: new URL('./style.css', import.meta.url).href,
  render() {
    const current = activePlan();
    const recent = TOOLS.find((t) => t.id === lastTool() && planAllows(current, TOOL_ACCESS[t.id]));
    return `<div class="screen web tools-screen">
      <header class="row-between">${backLink('#/home')}<a class="avatar" href="#/profile" aria-label="Личный профиль">${meAvatar(44)}</a></header>
      <div class="tools-heading"><span class="tools-heading-icon">${icon('tools', 28)}</span><div><h1 class="h1">Инструменты</h1><p class="label">Всё для работы с запросом клиента.</p></div></div>
      ${recent ? `<a class="card tap tools-recent" href="#/${recent.id}" data-tool="${recent.id}"><span class="tools-item-icon">${icon(recent.icon, 22)}</span><span class="tools-recent-copy"><span class="label">Продолжить</span><b>${recent.title}</b></span>${icon('next', 18)}</a>` : ''}
      <div class="cols">${TOOLS.map((tool) => {
        const required = TOOL_ACCESS[tool.id];
        const allowed = planAllows(current, required);
        const plan = getPlan(required);
        return `<a class="card tap tools-item ${required === 'pro' ? 'tools-pro' : ''}" href="#/${tool.id}" data-tool="${tool.id}">
          <div class="row-between tools-item-top"><span class="tools-item-icon">${icon(tool.icon, 26)}</span>
            ${required === 'starter' ? '' : `<span class="tools-plan">${plan.title}</span>`}</div>
          <h2 class="h2">${tool.title}</h2><p class="label">${tool.description}</p>
          <span class="tools-item-action">${allowed ? tool.action : `Откроет тариф «${plan.title}» · ${plan.price.toLocaleString('ru-RU')} ₽/мес`}${icon('next', 18)}</span>
        </a>`;
      }).join('')}</div>
    </div>`;
  },
  mount(outlet) {
    outlet.querySelector('.tools-screen').addEventListener('click', (e) => {
      const id = e.target.closest('[data-tool]')?.dataset.tool;
      if (id && planAllows(activePlan(), TOOL_ACCESS[id])) try { localStorage.setItem(LAST, id); } catch { /* без хранилища — без «Продолжить» */ }
    });
  }
};
