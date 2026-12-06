// Фото агента: одно на всё приложение (профиль, боковое меню, шапки экранов).
// Хранится на этом устройстве уменьшенным квадратом JPEG — фото с телефона весит мегабайты, а здесь ~30 КБ.
// shortcut: фото только в localStorage этого браузера; при работе с сервером — загрузить в /api/me, когда появится профиль на ядре.
import { touchList, touchesSince } from './metrics.js';
import { cloudSave } from './cloud.js';

const KEY = 'cube-profile-photo';
export const PHOTO_SIZE = 320;
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024;

export function myPhoto() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}
export function setMyPhoto(dataUrl) {
  try { if (dataUrl) localStorage.setItem(KEY, dataUrl); else localStorage.removeItem(KEY); cloudSave(KEY); }
  catch { return false; } // место в хранилище кончилось
  dispatchEvent(new Event('cube:me'));
  return true;
}

// Квадрат из середины кадра: портрет теряет верх и низ поровну, пейзаж — края
export function squareCrop(w, h) {
  const s = Math.min(w, h);
  return { sx: Math.round((w - s) / 2), sy: Math.round((h - s) / 2), s };
}

// Проверка файла до чтения: понятная причина вместо молчаливой ошибки
export function photoProblem(file) {
  if (!file) return 'Файл не выбран';
  if (!/^image\//.test(file.type)) return 'Нужна картинка: JPG, PNG, HEIC или WebP';
  if (file.size > PHOTO_MAX_BYTES) return 'Фото больше 15 МБ — выберите поменьше';
  return '';
}

// Файл → квадрат 320×320 JPEG (data:-адрес). Поворот по EXIF браузер учитывает сам.
export async function photoFromFile(file) {
  const err = photoProblem(file);
  if (err) throw new Error(err);
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error('Не удалось открыть фото. Попробуйте другой файл или формат JPG'); }
  const { sx, sy, s } = squareCrop(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = Math.min(PHOTO_SIZE, s);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, sx, sy, s, s, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', 0.85);
}

// Аватар агента: фото, если есть, иначе «Я». Внутри ссылки — без своей подписи (alt пустой).
export const meAvatar = (size = 44, label = 'Я') => {
  const p = myPhoto();
  return p
    ? `<img class="me-photo" src="${p}" alt="" width="${size}" height="${size}">`
    : label;
};

// ── Данные агента: имя и контакты для визитки (хранятся на этом устройстве, как фото) ──
const PKEY = 'cube-profile';
export const PROFILE_FIELDS = ['name', 'phone', 'email', 'agency', 'tg', 'wa', 'max'];
export function myProfile() {
  try { return { ...Object.fromEntries(PROFILE_FIELDS.map((k) => [k, ''])), ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; }
  catch { return Object.fromEntries(PROFILE_FIELDS.map((k) => [k, ''])); }
}

// Приводит ввод к виду для хранения: пробелы по краям, ник Telegram без @ и ссылки
export function normProfile(p) {
  const out = Object.fromEntries(PROFILE_FIELDS.map((k) => [k, String(p?.[k] ?? '').trim()]));
  out.tg = out.tg.replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)/i, '').replace(/^@/, '');
  out.email = out.email.toLowerCase();
  return out;
}
const digits = (s) => String(s || '').replace(/\D/g, '');
// Ошибки по полям; пустые необязательные поля не проверяются. Имя обязательно — без него визитка ничья.
export function profileErrors(p) {
  const e = {};
  if (!p.name) e.name = 'Укажите имя — его увидят клиенты';
  else if (p.name.length > 60) e.name = 'Не длиннее 60 символов';
  for (const k of ['phone', 'wa', 'max']) if (p[k] && digits(p[k]).length !== 11) e[k] = 'Номер из 11 цифр, например +7 900 000-00-00';
  if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) e.email = 'Проверьте адрес почты';
  if (p.tg && !/^[a-zA-Z0-9_]{5,32}$/.test(p.tg)) e.tg = 'Ник Telegram: 5–32 латинские буквы, цифры или _';
  return e;
}
export function saveProfile(p) {
  const n = normProfile(p), e = profileErrors(n);
  if (Object.keys(e).length) return { errors: e };
  try { localStorage.setItem(PKEY, JSON.stringify(n)); cloudSave(PKEY); } catch { return { errors: { name: 'Не удалось сохранить: браузер не даёт места' } }; }
  dispatchEvent(new Event('cube:me'));
  return { profile: n };
}

// Номер для ссылок мессенджеров: 8… → 7…
const intl = (s) => { const d = digits(s); return d.length === 11 && d[0] === '8' ? '7' + d.slice(1) : d; };
// Ссылки «написать» для визитки
export function contactLinks(p) {
  const wa = p.wa || p.phone;
  return [
    p.phone && ['Позвонить', `tel:+${intl(p.phone)}`],
    p.tg && ['Telegram', `https://t.me/${p.tg}`],
    wa && ['WhatsApp', `https://wa.me/${intl(wa)}`],
    p.email && ['Почта', `mailto:${p.email}`]
  ].filter(Boolean);
}
// Текст визитки для «Поделиться» / копирования
export function cardText(p) {
  const wa = p.wa || p.phone;
  return [
    p.name, p.agency,
    p.phone && `Телефон: +${intl(p.phone)}`,
    p.tg && `Telegram: https://t.me/${p.tg}`,
    wa && `WhatsApp: https://wa.me/${intl(wa)}`,
    p.max && `MAX: +${intl(p.max)}`,
    p.email && `Почта: ${p.email}`
  ].filter(Boolean).join('\n');
}

// Касания за 30 дней — общий счёт из core/metrics.js (лента без служебных записей + выполненные задачи с клиентом)
export const touches = (events, tasks, today = new Date(), days = 30) => touchesSince(touchList(events, tasks), today, days);
