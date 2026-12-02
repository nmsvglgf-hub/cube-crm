// Фоновый рисунок системы: изометрический квартал из кубов — продолжение знака cube.
// Рисуется один раз в SVG, цвета — классы .bd-* из base.css (следуют теме и акценту).
// Одна башня выделена акцентом — «закреплённый» объект. Без анимации: фон по брендбуку статичный.

const U = 22;                 // длина ребра куба, px
const CX = 0.866 * U, CY = 0.5 * U;
const pt = (x, y, z) => `${((x - y) * CX).toFixed(1)},${((x + y) * CY - z * U).toFixed(1)}`;
const poly = (pts) => `M${pts.map((p) => pt(...p)).join('L')}Z`;

// Детерминированный случайный ряд: рисунок одинаковый при каждом входе
function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const N = 6, BLOCK = 5;        // кварталов по стороне и шаг квартала (участок 4 + улица 1)
const KEY = [3, 3];            // квартал с выделенной башней

function buildings() {
  const r = rng(7), list = [];
  for (let bx = 0; bx < N; bx++) for (let by = 0; by < N; by++) {
    if (r() < 0.12) continue;  // пустой участок — двор
    const key = bx === KEY[0] && by === KEY[1];
    // ближе к центру квартала выше — силуэт растёт к середине
    const c = 1 - Math.hypot(bx - 2.8, by - 2.8) / 4.2;
    const split = !key && r() < 0.4;
    const parts = split ? [[0, 0, 4, 2], [0, 2, 4, 2]] : [[0, 0, 4, 4]];
    parts.forEach(([ox, oy, w, d]) => {
      const h = key ? 15 : Math.max(1, Math.round(2 + c * 8 + r() * 4 - (split ? 1 : 0)));
      const inset = key ? 0.5 : r() < 0.5 ? 0.5 : 0;
      list.push({ x: bx * BLOCK + ox + inset, y: by * BLOCK + oy + inset, w: w - inset * 2, d: d - inset * 2, h, key });
    });
  }
  // Сзади вперёд: дальние здания закрываются ближними
  return list.sort((a, b) => (a.x + a.y) - (b.x + b.y));
}

function box(b, r) {
  const { x, y, w, d, h } = b, X = x + w, Y = y + d;
  let win = '', lit = '';
  // Окна: по сетке граней, этаж = ребро куба
  for (let z = 0; z < h; z++) {
    for (let i = 0; i < d; i++) {          // грань, смотрящая на +x
      const q = poly([[X, y + i + 0.28, z + 0.3], [X, y + i + 0.72, z + 0.3], [X, y + i + 0.72, z + 0.72], [X, y + i + 0.28, z + 0.72]]);
      r() < 0.05 ? (lit += q) : (win += q);
    }
    for (let i = 0; i < w; i++) {          // грань, смотрящая на +y
      const q = poly([[x + i + 0.28, Y, z + 0.3], [x + i + 0.72, Y, z + 0.3], [x + i + 0.72, Y, z + 0.72], [x + i + 0.28, Y, z + 0.72]]);
      r() < 0.05 ? (lit += q) : (win += q);
    }
  }
  return `<g${b.key ? ' class="bd-key"' : ''}>
<path class="bd-a" d="${poly([[X, y, 0], [X, Y, 0], [X, Y, h], [X, y, h]])}"/>
<path class="bd-b" d="${poly([[x, Y, 0], [X, Y, 0], [X, Y, h], [x, Y, h]])}"/>
<path class="bd-top" d="${poly([[x, y, h], [X, y, h], [X, Y, h], [x, Y, h]])}"/>
${win ? `<path class="bd-win" d="${win}"/>` : ''}${lit ? `<path class="bd-lit" d="${lit}"/>` : ''}</g>`;
}

export function drawBackdrop() {
  const S = N * BLOCK;
  // Земля: сетка улиц по краям кварталов
  let grid = '';
  for (let i = 0; i <= N; i++) grid += `M${pt(i * BLOCK, 0, 0)}L${pt(i * BLOCK, S, 0)}M${pt(0, i * BLOCK, 0)}L${pt(S, i * BLOCK, 0)}`;
  const r = rng(11);
  const city = buildings().map((b) => box(b, r)).join('');
  // Рамка рисунка: ромб земли плюс высота самой высокой башни
  const minX = -S * CX, maxX = S * CX, minY = -16 * U, maxY = 2 * S * CY;
  const el = document.createElement('div');
  el.className = 'city-art';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg viewBox="${minX.toFixed(0)} ${minY.toFixed(0)} ${(maxX - minX).toFixed(0)} ${(maxY - minY).toFixed(0)}" preserveAspectRatio="xMaxYMax meet"><path class="bd-grid" d="${grid}"/>${city}</svg>`;
  document.body.prepend(el);
}
