// Задачи → файл календаря (.ics, RFC 5545). Его открывают календари iPhone и Android:
// событие встаёт в календарь, напоминание (VALARM) приходит от самого телефона.
// shortcut: выгрузка файлом, без подписки; автосинхронизация — когда задачи появятся на сервере (лента /calendar.ics).

const pad = (n) => String(n).padStart(2, '0');
const ymd = (s) => s.replaceAll('-', '');
const stamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Строка длиннее 75 байт переносится; кириллица — 2 байта, поэтому считаем байты, а не символы.
function fold(line) {
  const enc = new TextEncoder();
  let out = '', cur = '', bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (out ? 74 : 75)) { out += (out ? '\r\n ' : '') + cur; cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  return out + (out ? '\r\n ' : '') + cur;
}

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const isTime = (s) => /^\d{2}:\d{2}$/.test(s || '');
const nextDay = (s) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + 1)); return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`; };

// Задача без даты в календарь не попадает. Без времени — событие на весь день.
// Время «плавающее» (без часового пояса): событие встаёт на то же время по часам телефона.
export function tasksToIcs(tasks, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//cube CRM//Задачи//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:cube CRM'];
  for (const t of tasks) {
    if (!isDate(t.date) || !t.title) continue;
    lines.push('BEGIN:VEVENT', `UID:${t.id}@cube-crm`, `DTSTAMP:${stamp(now)}`);
    if (isTime(t.time)) {
      const [h, m] = t.time.split(':').map(Number);
      const end = h * 60 + m + 30;
      const endTime = end < 1440 ? `${pad(Math.floor(end / 60))}${pad(end % 60)}00` : '235900';
      lines.push(`DTSTART:${ymd(t.date)}T${pad(h)}${pad(m)}00`, `DTEND:${ymd(t.date)}T${endTime}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${ymd(t.date)}`, `DTEND;VALUE=DATE:${nextDay(t.date)}`);
    }
    lines.push(`SUMMARY:${esc(t.title)}`);
    if (t.note) lines.push(`DESCRIPTION:${esc(t.note)}`);
    const mins = Number(t.remind);
    if (mins > 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, `TRIGGER:-PT${mins}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// Отдаёт файл телефону: iPhone предлагает «Добавить все», Android открывает его в календаре.
export function downloadIcs(tasks, name = 'cube-crm-задачи.ics') {
  const url = URL.createObjectURL(new Blob([tasksToIcs(tasks)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
