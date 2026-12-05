import { backLink, esc } from '../../core/ui.js';
import { api, apiMode } from '../../core/session.js';

const KEY = 'cube-contracts-v1';
const STATUSES = ['Черновик', 'На подписании', 'Подписан'];
const localContracts = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};

export default {
  id: 'contracts', title: 'Договорная база', tab: 'tools',
  render() {
    return `<div class="screen tool-detail"><div>${backLink('#/tools')}<h1 class="h1">Договорная база</h1></div>
      <form class="card tool-detail-form">
        <h2 class="h2">Добавить договор</h2>
        <label>Название <input class="input" name="title" maxlength="160" required></label>
        <div class="tool-detail-grid">
          <label>Номер <input class="input" name="number" maxlength="64"></label>
          <label>Дата <input class="input" name="date" type="date"></label>
          <label>Статус <select class="input" name="status">${STATUSES.map((status) => `<option>${status}</option>`).join('')}</select></label>
        </div><button class="btn primary">Добавить</button>
        <div class="label" role="status" data-contract-status></div>
      </form><section class="card"><h2 class="h2">Реестр договоров</h2><div data-contracts></div></section>
    </div>`;
  },
  mount(outlet) {
    const root = outlet.querySelector('.tool-detail');
    const form = root.querySelector('form');
    const list = root.querySelector('[data-contracts]');
    const status = root.querySelector('[data-contract-status]');
    const button = form.querySelector('button');
    const demo = apiMode() === 'demo';
    const draw = (records) => {
      list.innerHTML = records.length ? records.map((record) => `<div class="tool-detail-line"><b>${esc(record.title)}</b>
        <span class="label">${[record.number, record.date, record.status].filter(Boolean).map(esc).join(' · ')}</span></div>`).join('')
        : '<p class="label">Договоров пока нет.</p>';
    };
    const load = async () => {
      try { draw(demo ? localContracts() : await api('/api/contracts')); }
      catch { list.textContent = 'Не удалось загрузить реестр.'; }
    };
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const contract = Object.fromEntries(new FormData(form));
      contract.title = contract.title.trim();
      if (!contract.title) { status.textContent = 'Введите название договора.'; return; }
      button.disabled = true;
      try {
        if (demo) localStorage.setItem(KEY, JSON.stringify([contract, ...localContracts()]));
        else await api('/api/contracts', { method: 'POST', body: contract });
        form.reset();
        status.textContent = 'Договор добавлен.';
        await load();
      } catch {
        status.textContent = 'Не удалось сохранить договор.';
      } finally {
        button.disabled = false;
      }
    });
    load();
  }
};
