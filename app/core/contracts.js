// Хранилище договоров: ядро (/api/contracts) или, в демо-режиме, этот браузер. Общее для реестра, карточки клиента и сделки.
import { api, apiMode } from './session.js';

const KEY = 'cube-contracts-v1';
export const STATUSES = ['Черновик', 'На подписании', 'Подписан'];
export const FIELDS = ['title', 'number', 'date', 'status', 'clientId', 'objectId', 'until', 'note', 'template', 'text'];
export const pick = (c) => Object.fromEntries(FIELDS.map((k) => [k, c[k] ?? '']));

// У старых записей демо-режима без id id появляется при чтении
const local = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').map((c, i) => ({ id: c.id || 'l' + i, ...c })); } catch { return []; } };
const save = (list) => localStorage.setItem(KEY, JSON.stringify(list));
const demo = () => apiMode() === 'demo';
const path = (id) => `/api/contracts/${encodeURIComponent(id)}`;

export const contracts = {
  list: async () => (demo() ? local() : api('/api/contracts')),
  async add(c) {
    if (!demo()) return api('/api/contracts', { method: 'POST', body: pick(c) });
    const id = 'c' + Date.now();
    save([{ ...pick(c), id }, ...local()]);
    return { id };
  },
  update: async (id, c) => (demo() ? save(local().map((x) => (x.id === id ? { ...pick(c), id } : x))) : api(path(id), { method: 'PUT', body: pick(c) })),
  remove: async (id) => (demo() ? save(local().filter((x) => x.id !== id)) : api(path(id), { method: 'DELETE', body: {} }))
};
export const contractsOf = async (clientId) => (await contracts.list()).filter((c) => c.clientId === clientId);
