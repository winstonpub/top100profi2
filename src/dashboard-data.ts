export type Department = {
  id: number;
  before: number;
  after: number;
};

export type UnitMode = "percent" | "pieces";
export type RankMode = "standard" | "dynamics";

export type ReportTitle = {
  line1: string;
  line2: string;
};

export const DEFAULT_REPORT_TITLE: ReportTitle = {
  line1: "ДОСТУПНОСТЬ ТОВАРА",
  line2: "ТОП-100 ПРОФИ",
};

export type RankKind = "leader" | "laggard";

export type RankSignatures = {
  leader: [string, string, string, string];
  laggard: [string, string, string, string];
};

export type RankPlace = {
  kind: RankKind;
  place: number;
};

export type Series = "before" | "after";

export type PeriodDates = {
  before: string;
  after: string;
};

export const DEFAULT_DATES: PeriodDates = { before: "2026-11-01", after: "2026-11-30" };
export const DEFAULT_CRITICAL_THRESHOLD = 3;

export const defaultDepartments: Department[] = [
  { id: 1, before: 98, after: 94.8 },
  { id: 2, before: 95.3, after: 96.4 },
  { id: 3, before: 93.9, after: 98 },
  { id: 4, before: 98.4, after: 99.8 },
  { id: 5, before: 91.1, after: 92.3 },
  { id: 6, before: 97.4, after: 84.9 },
  { id: 7, before: 95.6, after: 98.1 },
  { id: 8, before: 97, after: 97.3 },
  { id: 9, before: 95.1, after: 95.7 },
  { id: 10, before: 95.9, after: 99.2 },
  { id: 11, before: 96.5, after: 97.1 },
  { id: 12, before: 96.4, after: 97.4 },
  { id: 13, before: 97.6, after: 97.8 },
  { id: 14, before: 95, after: 92.5 },
  { id: 15, before: 96.8, after: 97.2 },
];

export const DEFAULT_SIGNATURES: RankSignatures = {
  leader: ["Абсолютный чемпион!", "Отличный рост!", "Эталон доступности", "Уверенный результат"],
  laggard: ["Самое сильное падение", "Низкий показатель", "Нужно исправить", "Обратить внимание"],
};

export const REMOVED_SIGNATURES = new Set([
  "Сильная позиция",
  "Достойный финиш",
  "Выше планки команды",
  "Нужен разбор причин",
  "Точка роста",
  "Можно наверстать",
  "Стоит усилить работу",
  "Есть запас для улучшения",
  "Пора закрыть разрыв",
]);

export const signatureGroups = [
  {
    title: "Похвальные",
    phrases: [
      "Абсолютный чемпион!",
      "Отличный рост!",
      "Эталон доступности",
      "Уверенный результат",
      "Образцовый показатель",
      "Лучший результат!",
      "Блестящая работа!",
      "Пример для команды",
      "Стабильно высоко",
      "Так держать!",
    ],
  },
  {
    title: "Мотивационные",
    phrases: [
      "Самое сильное падение",
      "Низкий показатель",
      "Нужно исправить",
      "Обратить внимание",
      "Требует внимания",
      "Нужен план действий",
      "Есть куда расти",
      "Пора подтянуть",
      "Ждём улучшений",
      "Зона риска",
    ],
  },
] as const;

export const percent = (number: number, digits = 2) => `${number.toFixed(digits)}%`;

export function formatValue(value: number, unitMode: UnitMode = "percent", digits = 2) {
  if (unitMode === "pieces") {
    // В штуках целые числа без лишней точки (например, 12 шт., 14.5 шт.)
    const formatted = Number.isInteger(value) ? String(value) : value.toFixed(digits);
    return `${formatted} шт.`;
  }
  return percent(value, digits);
}

export const difference = ({ before, after }: Department) => Number((after - before).toFixed(2));

export type ChartSignal = "up" | "down" | "crown" | null;

export function getChartSignal(department: Department, criticalThreshold: number, unitMode: UnitMode = "percent"): ChartSignal {
  if (unitMode === "percent") {
    if (department.before === 100 && department.after === 100) return "crown";
    const change = difference(department);
    if (change > 0 && change >= criticalThreshold) return "up";
    if (change < 0 && -change >= criticalThreshold) return "down";
    return null;
  }

  // В штуках: снижение показателя — это улучшение (меньше дефицита/списаний/ошибок),
  // рост — ухудшение (риск).
  const change = difference(department);
  if (change < 0 && -change >= criticalThreshold) return "up";
  if (change > 0 && change >= criticalThreshold) return "down";
  return null;
}

export const average = (list: Department[], series: Series) =>
  list.reduce((sum, department) => sum + department[series], 0) / (list.length || 1);

/**
 * Оценка улучшения показателя между срезами: чем выше число, тем сильнее улучшение;
 * чем ниже (отрицательнее), тем сильнее ухудшение.
 * В процентах улучшение — рост (+diff), в штуках — снижение (-diff).
 */
export function improvementScore(item: Department, unitMode: UnitMode = "percent"): number {
  const diff = difference(item);
  return unitMode === "pieces" ? -diff : diff;
}

export const getLeaders = (
  list: Department[],
  unitMode: UnitMode = "percent",
  rankMode: RankMode = "standard",
) => {
  if (rankMode === "dynamics") {
    return [...list]
      .sort((a, b) => {
        const byDynamics = improvementScore(b, unitMode) - improvementScore(a, unitMode);
        if (byDynamics !== 0) return byDynamics;
        const byCurrent = unitMode === "pieces" ? a.after - b.after : b.after - a.after;
        return byCurrent || a.id - b.id;
      })
      .slice(0, 4);
  }
  if (unitMode === "pieces") {
    // Штуки: у кого ниже показатель, те лидеры (от меньшего к большему)
    return [...list].sort((a, b) => a.after - b.after || a.id - b.id).slice(0, 4);
  }
  // Проценты: у кого выше показатель, те лидеры (от большего к меньшему)
  return [...list].sort((a, b) => b.after - a.after || a.id - b.id).slice(0, 4);
};

export const getLaggards = (
  list: Department[],
  unitMode: UnitMode = "percent",
  rankMode: RankMode = "standard",
) => {
  const leaderIds = new Set(getLeaders(list, unitMode, rankMode).map(({ id }) => id));
  const candidates = [...list].filter(({ id }) => !leaderIds.has(id));
  if (rankMode === "dynamics") {
    return candidates
      .sort((a, b) => {
        const byDynamics = improvementScore(a, unitMode) - improvementScore(b, unitMode);
        if (byDynamics !== 0) return byDynamics;
        const byCurrent = unitMode === "pieces" ? b.after - a.after : a.after - b.after;
        return byCurrent || a.id - b.id;
      })
      .slice(0, 4);
  }
  if (unitMode === "pieces") {
    // Штуки: отстающие — у кого самые высокие показатели (от большего к меньшему)
    return candidates.sort((a, b) => b.after - a.after || a.id - b.id).slice(0, 4);
  }
  // Проценты: отстающие — у кого самые низкие показатели (от меньшего к большему)
  return candidates.sort((a, b) => a.after - b.after || a.id - b.id).slice(0, 4);
};

export function rankPlaces(
  list: Department[],
  unitMode: UnitMode = "percent",
  rankMode: RankMode = "standard",
) {
  const places = new Map<number, RankPlace>();
  getLeaders(list, unitMode, rankMode).forEach((item, index) => places.set(item.id, { kind: "leader", place: index + 1 }));
  getLaggards(list, unitMode, rankMode).forEach((item, index) => places.set(item.id, { kind: "laggard", place: index + 1 }));
  return places;
}

export function placeLabel({ kind, place }: RankPlace) {
  return `${kind === "leader" ? "Лидер" : "Отстающий"} ${place}`;
}

export function signatureFor(signatures: RankSignatures, place: RankPlace | undefined) {
  return place ? signatures[place.kind][place.place - 1].trim() : "";
}

export function signedChange(number: number, digits = 2, unitMode: UnitMode = "percent") {
  const value = Number(number.toFixed(digits));
  const sign = value > 0 ? "+" : "";
  const unit = unitMode === "pieces" ? " шт." : " п.п.";
  const displayValue = unitMode === "pieces" && Number.isInteger(value) ? String(value) : value.toFixed(digits);
  return `${sign}${displayValue}${unit}`;
}

export function formatDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : iso;
}

export function formatDateCompact(iso: string) {
  return formatDate(iso).slice(0, 5);
}
