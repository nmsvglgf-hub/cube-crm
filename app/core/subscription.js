import { PLANS, TOOL_ACCESS, getPlan, planAllows, canAddClient } from './plans.js';
import { api, apiMode, currentUser } from './session.js';
import { esc } from './ui.js';

const PLAN_KEY = 'cube-plan-v1';
let previewPlan = 'starter';
try {
  const saved = localStorage.getItem(PLAN_KEY);
  if (Object.hasOwn(PLANS, saved)) previewPlan = saved;
} catch { /* просмотр без хранилища */ }

export const activePlan = () => apiMode() === 'server' ? currentUser()?.plan || 'starter' : previewPlan;

export function accessRequirement(route, params, count) {
  if (route === 'client' && params.new === '1' && !canAddClient(activePlan(), count)) {
    return { plan: 'comfort', message: 'На тарифе «Стартовая» можно завести до 10 клиентов. Для новых карточек выберите тариф без лимита.' };
  }
  const plan = Object.hasOwn(TOOL_ACCESS, route) && TOOL_ACCESS[route];
  if (plan && !planAllows(activePlan(), plan)) {
    return { plan, message: `Этот раздел доступен с тарифа «${getPlan(plan).title}».` };
  }
  return null;
}

let dialog;
export function showPlans({ plan = 'starter', message = '', refresh = true, onSelect } = {}) {
  if (dialog?.open) dialog.close();
  dialog?.remove();
  const current = activePlan();
  const demo = apiMode() === 'demo';
  dialog = document.createElement('dialog');
  dialog.className = 'plans-dialog';
  dialog.setAttribute('aria-labelledby', 'plans-heading');
  dialog.innerHTML = `
    <header class="row-between"><h2 class="h2" id="plans-heading">Выбрать тариф</h2>
      <button class="icon-btn" type="button" data-close aria-label="Закрыть" autofocus>×</button></header>
    ${message ? `<p>${esc(message)}</p>` : ''}
    <div class="plans-grid">${Object.entries(PLANS).map(([id, tier]) => `
      <article class="plan-card ${id === plan && id !== current ? 'plan-recommended' : ''}">
        <h3>${tier.title}</h3>
        <strong>${tier.price ? tier.price.toLocaleString('ru-RU') + ' ₽' : 'Бесплатно'}</strong>
        <p class="label">${tier.description}</p>
        <button type="button" class="btn ${id === plan ? 'primary' : ''}" data-plan="${id}" ${id === current ? 'disabled' : ''}>
          ${id === current ? 'Ваш тариф' : 'Выбрать'}
        </button>
      </article>`).join('')}</div>
    <p class="label" role="status" data-plan-status>${demo ? 'Демо: переключение без списания.' : 'Оплата пока не подключена.'}</p>`;
  const panel = dialog;
  panel.addEventListener('click', async (event) => {
    if (event.target === panel || event.target.closest('[data-close]')) { panel.close(); return; }
    const selected = event.target.closest('[data-plan]')?.dataset.plan;
    if (!selected) return;
    if (!demo) {
      const status = panel.querySelector('[data-plan-status]');
      const buttons = [...panel.querySelectorAll('[data-plan]:not(:disabled)')];
      buttons.forEach((button) => { button.disabled = true; });
      try {
        await api('/api/subscription', { method: 'PUT', body: { plan: selected } });
        status.textContent = `Выбор «${getPlan(selected).title}» сохранён. Активный тариф изменится после подключения оплаты.`;
      } catch {
        status.textContent = 'Не удалось сохранить выбор тарифа.';
      } finally {
        buttons.forEach((button) => { button.disabled = false; });
      }
      return;
    }
    previewPlan = selected;
    try { localStorage.setItem(PLAN_KEY, selected); } catch { /* тариф действует до обновления */ }
    panel.close();
    if (refresh) dispatchEvent(new Event('cube:refresh'));
    onSelect?.();
  });
  document.body.append(panel);
  panel.showModal();
}
