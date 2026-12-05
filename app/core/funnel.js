// Своя воронка агента: названия, порядок и число этапов, вероятность сделки и норма дней на этапе.
// Применяется при загрузке приложения: STAGES, STAGE_P и STUCK_DAYS — общие массивы, их видят все экраны.
// shortcut: хранится в настройках этого браузера (как и клиенты); с бэкендом — в профиле агента.
import { getUi, setUi } from './store.js';
import { STAGES, clients, saveClient } from './data.js';
import { STAGE_P, STUCK_DAYS, normalizeFunnel, remapStages } from './funnel-logic.js';
import { FUNNEL, SEGMENTS } from './client-logic.js';
import { remapStageEvents } from './client-links.js';

// Базовая воронка. После «Сделки» клиент уходит в «Закрытые» (исход won),
// выпавшие — в «Отложено до», «Не выходит на связь» или «Срыв» (исходы клиента, не этапы).
export const DEFAULT_FUNNEL = [
  { id: 'lead', name: 'Лид', p: 10, stuck: 3 },
  { id: 'pick', name: 'Подбор / объект в работе', p: 25, stuck: 14 },
  { id: 'show', name: 'Показ / встреча', p: 45, stuck: 14 },
  { id: 'pin', name: 'Аванс / бронь', p: 80, stuck: 10 },
  { id: 'deal', name: 'Сделка', p: 95, stuck: 30 }
];
// Прежняя базовая воронка (до 06.12.2026): Лид, Подбор, Расчёт, Показ, Закрепление
const OLD_DEFAULT_IDS = ['lead', 'pick', 'calc', 'show', 'pin'];

const fill = (arr, items) => arr.splice(0, arr.length, ...items);
function apply(stages) {
  fill(STAGES, stages.map((s) => s.name));
  fill(STAGE_P, stages.map((s) => s.p / 100));
  fill(STUCK_DAYS, stages.map((s) => s.stuck));
  FUNNEL.last = stages.length - 1;
  SEGMENTS.find(([id]) => id === 'pin')[1] = stages[stages.length - 1].name;
}

export const funnel = () => normalizeFunnel(getUi().funnel).stages || DEFAULT_FUNNEL;

// Сколько клиентов сменят этап, если сохранить такую воронку
export function funnelMoves(next) {
  const map = remapStages(funnel().map((s) => s.id), next.map((s) => s.id));
  return clients.filter((c) => map[c.stage] !== c.stage).length;
}

export function saveFunnel(list) {
  const { stages, error } = normalizeFunnel(list);
  if (error) return { error };
  const map = remapStages(funnel().map((s) => s.id), stages.map((s) => s.id));
  // Клиенты и записи ленты переходят на новые номера этапов, иначе карточки «съедут»
  for (const c of [...clients]) if (map[c.stage] !== c.stage) saveClient({ ...c, stage: map[c.stage] ?? 0 });
  remapStageEvents(map);
  setUi({ funnel: stages });
  apply(stages);
  return { stages };
}

// Этап, на котором берут аванс или бронь: с него клиент виден в «Сделках», при переходе на него
// спрашиваем сумму и срок. Ищется по названию, иначе — предпоследний этап.
export function depositStage() {
  const i = STAGES.findIndex((n) => /аванс|бронь|задат|закреп/i.test(n));
  return i >= 0 ? i : Math.max(0, STAGES.length - 2);
}

// Переход на новую базовую воронку: клиенты прежней базовой переезжают по смыслу
// (Расчёт → Подбор, Показ → Показ / встреча, Закрепление → Аванс / бронь). Своя воронка не трогается.
if (!getUi().funnel && !getUi().funnelV2) {
  const map = remapStages(OLD_DEFAULT_IDS, DEFAULT_FUNNEL.map((s) => s.id));
  try {
    for (const c of [...clients]) if (map[c.stage] !== c.stage) saveClient({ ...c, stage: map[c.stage] ?? 0 });
    remapStageEvents(map);
    setUi({ funnelV2: true });
  } catch { /* без хранилища — до перезагрузки */ }
}
apply(funnel());
