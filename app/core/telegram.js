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

// Поделиться текстом: копирование и отправка в Telegram (внутри Mini App — его окно выбора чата, снаружи — t.me)
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
export function shareTelegram(text) {
  const url = 'https://t.me/share/url?url=' + encodeURIComponent(text);
  if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank', 'noopener');
}
