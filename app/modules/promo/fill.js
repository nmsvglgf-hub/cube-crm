// Подстановка в шаблон: [ключ] → значение; неизвестное или пустое остаётся в скобках, чтобы агент заметил и дописал.
export const fill = (template, values) =>
  String(template).replace(/\[([^\]]+)\]/g, (whole, key) => {
    const v = values[key.trim().toLowerCase()];
    return v == null || v === '' ? whole : String(v);
  });

// Что ещё осталось заполнить руками
export const gaps = (text) => [...new Set([...String(text).matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]))];
