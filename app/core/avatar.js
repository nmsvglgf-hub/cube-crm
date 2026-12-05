// Аватар клиента, нарисованный по имени: у одного имени всегда одна и та же картинка.
// Цвет, наклон, глаза и улыбка выбираются по хешу имени; цвета — пары токенов --av-N-bg / --av-N-fg.
// shortcut: пока нет загрузки фото; когда появится — показывать фото, а этот рисунок оставить запасным.

const COLORS = 6;

// FNV-1a: быстрый и стабильный хеш строки (один и тот же в браузере и в node)
export function hashName(name) {
  let h = 0x811c9dc5;
  for (const ch of String(name || '').trim().toLowerCase()) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// Черты лица из хеша — отдельно от разметки, чтобы проверить тестом
export function faceTraits(name) {
  const h = hashName(name);
  const bit = (shift, mod) => (h >>> shift) % mod;
  return {
    color: bit(0, COLORS) + 1,
    tilt: bit(3, 25) - 12, // −12…12°
    dx: bit(8, 7) - 3, dy: bit(11, 5) - 2,
    round: 6 + bit(14, 6), // скругление головы
    eyes: bit(17, 3), // точки, черточки, овалы
    mouth: bit(19, 4) // улыбка, ровно, «о», полуулыбка
  };
}

const EYES = [
  (x) => `<circle cx="${x}" cy="18" r="1.6"/>`,
  (x) => `<rect x="${x - 2}" y="17.2" width="4" height="1.6" rx=".8"/>`,
  (x) => `<ellipse cx="${x}" cy="18" rx="1.3" ry="2"/>`
];
const MOUTH = [
  '<path d="M16 23.5q4 3.5 8 0" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
  '<path d="M16.5 24h7" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
  '<circle cx="20" cy="24" r="1.7"/>',
  '<path d="M16.5 24q3.5 2 7-1" fill="none" stroke-width="1.6" stroke-linecap="round"/>'
];

export function faceSvg(name) {
  const t = faceTraits(name);
  const ink = 'var(--av-ink)';
  return `<svg class="av-svg" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
<rect width="40" height="40" fill="var(--av-${t.color}-bg)"/>
<g transform="translate(${t.dx} ${t.dy + 4}) rotate(${t.tilt} 20 20)">
<rect x="8" y="8" width="24" height="24" rx="${t.round}" fill="var(--av-${t.color}-fg)"/>
<g fill="${ink}" stroke="${ink}" stroke-width="0">${EYES[t.eyes](16)}${EYES[t.eyes](24)}</g>
<g fill="${ink}" stroke="${ink}">${MOUTH[t.mouth]}</g>
</g></svg>`;
}
