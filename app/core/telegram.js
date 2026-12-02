// Тонкая обёртка над Telegram WebApp API. Вне Telegram все вызовы безопасно ничего не делают.
const tg = window.Telegram?.WebApp;

export function initTelegram() {
  if (!tg) return;
  tg.ready();
  tg.expand();
}

export function haptic(kind = 'light') {
  try { tg?.HapticFeedback?.impactOccurred(kind); } catch {}
}
