// Единая матрица тарифов для интерфейса и серверного ядра.
export const PLANS = {
  starter: { title: 'Стартовая', price: 0, rank: 0, clientLimit: 10, description: 'До 10 клиентов и калькулятор ипотеки' },
  comfort: { title: 'Комфорт', price: 799, rank: 1, clientLimit: Infinity, description: 'Клиенты без лимита, новостройки и условия застройщиков' },
  pro: { title: 'Про', price: 2990, rank: 2, clientLimit: Infinity, description: 'Все инструменты и клиенты без лимита' }
};

export const TOOL_ACCESS = {
  calc: 'starter', offers: 'comfort', 'new-builds': 'comfort',
  contracts: 'pro', promo: 'pro', market: 'pro'
};
export const getPlan = (id) => Object.hasOwn(PLANS, id) ? PLANS[id] : PLANS.starter;
export const planAllows = (active, required) => getPlan(active).rank >= getPlan(required).rank;
export const canAddClient = (active, count) => count < getPlan(active).clientLimit;
