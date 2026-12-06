// Шаблоны договоров агента: свои рыбы и правки стандартных. Ядро (/api/contract-templates) или, в демо-режиме, этот браузер.
// Список читается синхронно из кэша; syncTemplates() подтягивает его с сервера (на другом устройстве — те же шаблоны).
import { api, apiMode } from './session.js';
import { mergeTemplates, hiddenTemplates, TEMPLATES } from './contract-templates.js';

const KEY = 'cube-contract-templates-v2', OLD = 'cube-contract-templates-v1';
const demo = () => apiMode() === 'demo';
const path = (id) => `/api/contract-templates/${encodeURIComponent(id)}`;
function readCache() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && typeof v === 'object') return v;
    // Перенос загруженных раньше (массив v1)
    const old = JSON.parse(localStorage.getItem(OLD) || '[]');
    return Object.fromEntries((Array.isArray(old) ? old : []).map((t) => [t.id, { title: t.title, text: t.text, role: t.role, hidden: false }]));
  } catch { return {}; }
}
let records = readCache();
const writeCache = () => { try { localStorage.setItem(KEY, JSON.stringify(records)); return true; } catch { return false; } };

export const listTemplates = () => mergeTemplates(records);
export const getTemplate = (id) => listTemplates().find((t) => t.id === id);
export const hiddenList = () => hiddenTemplates(records);
export const isBuiltIn = (id) => TEMPLATES.some((t) => t.id === id);

export async function syncTemplates() {
  if (demo()) return;
  try { records = await api('/api/contract-templates'); writeCache(); } catch { /* офлайн: остаётся кэш */ }
}
// Сохранить свой (id не задан — новый) или правку стандартного
export async function saveTemplate(id, { title, text, role, hidden = false }) {
  id ||= 'own' + Date.now();
  const r = { title: String(title).trim().slice(0, 120) || 'Мой шаблон', text: String(text).slice(0, 40000), role, hidden };
  if (!demo()) await api(path(id), { method: 'PUT', body: r });
  records = { ...records, [id]: r };
  if (!writeCache() && demo()) throw new Error('storage_full');
  return { id, ...r };
}
// Свой — удаляется; стандартный — прячется (вернуть: resetTemplate)
export async function removeTemplate(id) {
  if (isBuiltIn(id)) { const t = TEMPLATES.find((x) => x.id === id); return saveTemplate(id, { title: t.title, text: '', role: t.role, hidden: true }); }
  return resetTemplate(id);
}
// Стандартный — к исходному тексту (и из скрытых)
export async function resetTemplate(id) {
  if (!demo()) await api(path(id), { method: 'DELETE', body: {} });
  const { [id]: _, ...rest } = records;
  records = rest;
  writeCache();
}
