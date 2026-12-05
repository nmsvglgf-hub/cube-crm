import test from 'node:test';
import assert from 'node:assert/strict';
import { hashName, faceTraits, faceSvg } from './avatar.js';

test('одно имя — одна картинка, регистр и пробелы по краям не важны', () => {
  assert.equal(faceSvg('Анна Ковалёва'), faceSvg('  анна ковалёва '));
  assert.notEqual(hashName('Анна Ковалёва'), hashName('Анна Ковалева'));
});

test('черты лица в допустимых пределах для разных имён, в том числе пустого', () => {
  const names = ['', 'Игорь Петров', 'Мария Соколова', 'Дмитрий В.', 'Елена Ш.', 'X', '李雷'];
  const colors = new Set();
  for (const n of names) {
    const t = faceTraits(n);
    colors.add(t.color);
    assert.ok(t.color >= 1 && t.color <= 6);
    assert.ok(t.tilt >= -12 && t.tilt <= 12);
    assert.ok(t.eyes >= 0 && t.eyes <= 2 && t.mouth >= 0 && t.mouth <= 3);
    assert.match(faceSvg(n), /^<svg[^>]+aria-hidden="true"/);
  }
  assert.ok(colors.size > 1, 'разные имена получают разные цвета');
});
