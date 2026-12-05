import { backLink } from '../../core/ui.js';

export default {
  id: 'new-builds', title: 'Новостройки', tab: 'tools',
  render() {
    return `<div class="screen"><div>${backLink('#/tools')}<h1 class="h1">Новостройки</h1></div>
      <section class="card"><p class="label">Каталог новостроек появится здесь после его подключения.</p>
        <a class="link" href="#/offers">Посмотреть условия застройщиков ›</a></section></div>`;
  }
};
