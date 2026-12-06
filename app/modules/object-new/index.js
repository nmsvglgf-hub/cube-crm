// Пошаговое создание и редактирование объекта. Обязательные поля и проверки — core/object-rules.js.
// Новый объект сохраняется черновиком после каждого изменения: можно закрыть и вернуться.
import { icon } from '../../core/icons.js';
import { backLink, esc } from '../../core/ui.js';
import { haptic } from '../../core/telegram.js';
import { STEPS, PLATFORMS, visibleFields, validateStep, summary } from '../../core/object-rules.js';
import { getObject, saveObject, getDraft, setDraft, clearDraft, rub } from '../../core/objects.js';
import { isConnected } from '../../core/integrations.js';

const req = (f, d) => (typeof f.req === 'function' ? f.req(d) : !!f.req);

function field(f, d) {
  const v = d[f.k] ?? '';
  const star = req(f, d) ? ' <span class="wz-req" aria-hidden="true">*</span>' : '';
  const err = `<span class="wz-err" data-err="${f.k}" role="alert"></span>`;
  if (f.type === 'choice') return `<fieldset class="ts-f wz-set"><legend class="label">${f.label}${star}</legend><div class="ts-chips">${f.options.map(([o, l]) =>
    `<label class="ts-chip"><input type="radio" name="${f.k}" value="${o}"${String(v) === o ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>${err}</fieldset>`;
  if (f.type === 'toggle') return `<label class="ts-f ts-switch"><input type="checkbox" name="${f.k}"${v ? ' checked' : ''}><span class="ts-knob" aria-hidden="true"></span><span>${f.label}</span></label>`;
  if (f.type === 'textarea') return `<label class="ts-f"><span class="label">${f.label}${star}</span><textarea class="input wz-text" name="${f.k}" rows="7" maxlength="${f.maxLength}" placeholder="Планировка, вид из окон, инфраструктура, условия сделки">${esc(v)}</textarea><span class="label" data-count>${String(v).length} / от ${f.minLength} символов</span>${err}</label>`;
  if (f.type === 'photos') return `<div class="ts-f"><span class="label">${f.label}${star} · первое фото станет обложкой, до ${f.max} шт.</span>
    <div class="wz-photos">${(v || []).map((src, i) => `<div class="wz-ph"><img src="${src}" alt="Фото ${i + 1}"><button type="button" class="ts-x" data-rm-photo="${i}" aria-label="Удалить фото ${i + 1}">×</button></div>`).join('')}
    ${(v || []).length < f.max ? `<label class="wz-add">${icon('building', 22)}<span>Добавить фото</span><input type="file" accept="image/*" multiple data-photos hidden></label>` : ''}</div>${err}</div>`;
  const num = f.type === 'number';
  return `<label class="ts-f"><span class="label">${f.label}${star}</span><input class="input" name="${f.k}" ${num ? 'inputmode="decimal"' : ''} value="${esc(v)}" placeholder="${esc(f.placeholder || '')}" autocomplete="off">${err}</label>`;
}

function publishStep(d, chosen) {
  const checks = STEPS.slice(0, -1).map((s, i) => [s, i, Object.keys(validateStep(s, d)).length]);
  return `<div class="card" style="gap:6px"><b style="font-size:18px">${d.price ? rub(d.price) : 'Цена не указана'}</b><span>${esc(summary(d))}</span><span class="label">${esc([d.complex, d.city, d.address].filter(Boolean).join(' · '))}</span></div>
  <div class="card" style="gap:0;padding:4px 16px">${checks.map(([s, i, n]) => `<div class="wz-check"><span class="wz-ok" style="color:${n ? 'var(--r)' : 'var(--g)'}">${n ? '!' : '✓'}</span><span style="flex:1">${s.title}</span>${n ? `<button type="button" class="wz-link" data-go="${i}">Заполнить · ${n}</button>` : '<span class="label">готово</span>'}</div>`).join('')}</div>
  <fieldset class="ts-f wz-set"><legend class="label">Куда выгрузить</legend>
  ${PLATFORMS.map(([p, n]) => isConnected(p)
    ? `<label class="card wz-plat"><input type="checkbox" name="platform" value="${p}"${chosen.includes(p) ? ' checked' : ''}><span style="flex:1"><b style="font-weight:500">${n}</b><br><span class="label">Подключена</span></span></label>`
    : `<div class="card wz-plat" style="opacity:.75"><span style="flex:1"><b style="font-weight:500">${n}</b><br><span class="label">Не подключена</span></span><a href="#/integrations" class="wz-link">Подключить ›</a></div>`).join('')}
  </fieldset>`;
}

// Фото уменьшаем до 1280 px по длинной стороне, чтобы черновик помещался в хранилище
const shrink = (file) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    resolve(c.toDataURL('image/jpeg', 0.72));
  };
  img.onerror = () => resolve(null);
  img.src = URL.createObjectURL(file);
});

export default {
  id: 'object-new', title: 'Новый объект', tab: 'objects', layout: 'mobile', chrome: false,
  css: new URL('./style.css', import.meta.url).href,

  render({ id }) {
    return `<div class="screen wz">
<div class="row-between">${backLink(id ? `#/object?id=${id}` : '#/objects')}<b style="font-weight:500">${id ? 'Редактирование объекта' : 'Новый объект'}</b><span class="label" data-saved style="min-width:44px;text-align:right"></span></div>
<ol class="wz-steps" data-steps></ol>
<form data-form novalidate style="display:flex;flex-direction:column;gap:16px"></form>
<div class="bottom-bar wz-bar"><button type="button" class="btn" data-prev>Назад</button><button type="button" class="btn primary" data-next>Далее</button></div>
</div>`;
  },

  mount(root, { id }) {
    const editing = id && getObject(id);
    const draft = !editing && getDraft();
    const d = editing ? structuredClone(editing.data) : draft?.data || {};
    let step = editing ? 0 : Math.min(draft?.step || 0, STEPS.length - 1);
    let seen = editing ? STEPS.length - 1 : Math.max(step, draft?.seen || 0);
    let chosen = editing ? Object.keys(editing.pubs || {}) : PLATFORMS.map(([p]) => p).filter(isConnected);
    const form = root.querySelector('[data-form]');
    const saved = root.querySelector('[data-saved]');
    const last = STEPS.length - 1;

    const persist = () => { if (!editing && setDraft({ data: d, step, seen })) saved.textContent = 'Сохранено'; };
    const showErrors = (err) => {
      form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = err[el.dataset.err] || ''; });
      const first = Object.keys(err)[0];
      if (first) form.querySelector(`[name="${first}"], [data-err="${first}"]`)?.focus?.();
    };
    const draw = () => {
      root.querySelector('[data-steps]').innerHTML = STEPS.map((s, i) => {
        const bad = i < last && i <= seen && Object.keys(validateStep(s, d)).length;
        return `<li><button type="button" data-go="${i}" class="${i === step ? 'on' : ''}${bad ? ' bad' : ''}" ${i > seen ? 'disabled' : ''} aria-current="${i === step ? 'step' : 'false'}"><i>${i + 1}</i><span>${s.title}</span></button></li>`;
      }).join('');
      const s = STEPS[step];
      form.innerHTML = `<div class="h2">${step + 1}. ${s.title}</div>` + (step === last ? publishStep(d, chosen) : visibleFields(s, d).map((f) => field(f, d)).join(''));
      root.querySelector('[data-prev]').textContent = step ? 'Назад' : 'Отмена';
      const next = root.querySelector('[data-next]');
      const ready = STEPS.slice(0, -1).every((x) => !Object.keys(validateStep(x, d)).length);
      next.textContent = step < last ? 'Далее' : ready && chosen.length ? 'Опубликовать' : 'Сохранить черновик';
      window.scrollTo(0, 0);
    };
    const go = (i) => { step = i; seen = Math.max(seen, i); persist(); draw(); };

    const read = (el) => {
      if (el.name === 'platform') { chosen = [...form.querySelectorAll('[name=platform]:checked')].map((x) => x.value); draw(); return; }
      if (!el.name) return;
      if (el.type === 'checkbox') d[el.name] = el.checked;
      else if (el.type === 'radio') { d[el.name] = el.value; draw(); }
      else d[el.name] = el.inputMode === 'decimal' ? el.value.replace(',', '.') : el.value; // 58,5 → 58.5 только в числах
      if (el.name === 'description') el.parentNode.querySelector('[data-count]').textContent = `${el.value.length} / от 100 символов`;
      persist();
    };
    form.addEventListener('input', (e) => { if (e.target.type !== 'radio' && e.target.type !== 'file') read(e.target); });
    form.addEventListener('change', async (e) => {
      if (e.target.matches('[data-photos]')) {
        const max = 20 - (d.photos || []).length;
        const add = (await Promise.all([...e.target.files].slice(0, max).map(shrink))).filter(Boolean);
        d.photos = [...(d.photos || []), ...add];
        if (!editing && !setDraft({ data: d, step, seen })) saved.textContent = 'Нет места для черновика';
        draw();
        return;
      }
      if (e.target.type === 'radio' || e.target.type === 'checkbox') read(e.target);
    });

    const finish = () => {
      const ready = STEPS.slice(0, -1).every((x) => !Object.keys(validateStep(x, d)).length);
      const publish = ready && chosen.length;
      const o = saveObject({ id: editing?.id, data: d, status: publish ? 'active' : editing?.status === 'active' ? 'active' : 'draft', platforms: publish ? chosen : [] });
      clearDraft();
      haptic('medium');
      location.hash = `#/object?id=${o.id}`;
    };

    root.addEventListener('click', (e) => {
      const g = e.target.closest('[data-go]');
      if (g) { go(+g.dataset.go); return; }
      const rm = e.target.closest('[data-rm-photo]');
      if (rm) { d.photos.splice(+rm.dataset.rmPhoto, 1); persist(); draw(); return; }
      if (e.target.closest('[data-prev]')) { if (step) go(step - 1); else location.hash = editing ? `#/object?id=${id}` : '#/objects'; return; }
      if (e.target.closest('[data-next]')) {
        if (step === last) return finish();
        const err = validateStep(STEPS[step], d);
        if (Object.keys(err).length) { haptic('heavy'); showErrors(err); return; }
        go(step + 1);
      }
    });

    draw();
    if (draft && !editing) saved.textContent = 'Черновик';
  }
};
