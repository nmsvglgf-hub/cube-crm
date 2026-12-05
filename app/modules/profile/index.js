// Личный профиль: только основное. Все настройки — за шестерёнкой (модуль settings).
import { icon } from '../../core/icons.js';
import { backLink } from '../../core/ui.js';
import { clients } from '../../core/data.js';
import { activePlan, showPlans } from '../../core/subscription.js';
import { getPlan } from '../../core/plans.js';

export default {
  id: 'profile', title: 'Профиль', tab: 'profile', layout: 'mobile',
  render() {
    return `<div class="screen" style="gap:24px">
<div class="row-between">${backLink('#/home')}<b style="font-weight:500">Профиль</b><a class="icon-btn gear" href="#/settings" aria-label="Настройки">${icon('gear')}</a></div>
<div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:16px">
  <span class="avatar" style="width:96px;height:96px;font-size:30px">Я</span>
  <span style="font-size:24px;font-weight:600;margin-top:8px">Имя агента</span>
  <span class="label" style="font-size:13px">Частный агент · Москва и МО</span>
  <button type="button" class="btn" data-profile-plan>Тариф «${getPlan(activePlan()).title}» · изменить</button>
</div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
  ${[[clients.length, 'клиентов'], [clients.filter((c) => c.stage === 4).length, 'на закреплении'], [48, 'касаний за месяц']].map(([v, l]) => `<div class="card" style="align-items:center;gap:4px;padding:16px 8px"><b style="font-size:22px;font-weight:600">${v}</b><span class="label" style="font-size:var(--fs-xs)">${l}</span></div>`).join('')}
</div>
<nav class="card" aria-label="Разделы" style="padding:0;gap:0;overflow:hidden">
  ${[['flat', 'Объекты', '#/objects', 'выгрузка и статистика'], ['deal', 'Сделки', '#/deals', 'бронь и аванс'], ['kanban', 'Воронка', '#/kanban', ''], ['table', 'Таблица клиентов', '#/table', ''], ['plug', 'Интеграции', '#/integrations', 'Авито, Циан, Яндекс, мессенджеры'], ['gear', 'Настройки', '#/settings', '']].map(([ic, l, h, n], i) => `<a href="${h}" style="display:flex;align-items:center;gap:12px;min-height:56px;padding:0 16px;${i ? 'border-top:1px solid var(--ln)' : ''}"><span style="color:var(--link)">${icon(ic, 20)}</span><span style="flex:1;display:flex;flex-direction:column"><span>${l}</span>${n ? `<span class="label">${n}</span>` : ''}</span><span class="label">›</span></a>`).join('')}
</nav>
</div>
<style>.gear svg{transition:transform var(--slow) var(--spring)}.gear:hover svg{transform:rotate(60deg)}.gear:active svg{transform:rotate(120deg) scale(.92)}</style>`;
  },
  mount(root) { root.querySelector('[data-profile-plan]').onclick = () => showPlans(); }
};
