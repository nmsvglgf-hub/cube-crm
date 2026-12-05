import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDE, MENUS, mobileRoutes } from './nav.js';

test('телефон: каждый раздел бокового меню есть на нижней панели или в её меню', () => {
  const routes = mobileRoutes();
  for (const s of SIDE) assert.ok(routes.includes(s.href), `нет на телефоне: ${s.label}`);
});

test('телефон: в меню по долгому нажатию нет повторов', () => {
  const hrefs = mobileRoutes();
  assert.equal(new Set(hrefs).size, hrefs.length, `повторы: ${hrefs.filter((h, i) => hrefs.indexOf(h) !== i)}`);
  // названия пунктов совпадают с боковым меню
  for (const m of Object.values(MENUS)) for (const [, label, , href] of m.items) {
    const side = SIDE.find((s) => s.href === href);
    if (side) assert.equal(label, side.label);
  }
});
