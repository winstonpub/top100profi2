export type BackdropId =
  | "classic"
  | "aurora"
  | "rays"
  | "ripple"
  | "dawn"
  | "waves"
  | "diamond"
  | "horizon";

export type Backdrop = {
  id: BackdropId;
  /** Название нужно для озвучки экрана и кода; на карточке показан только образец. */
  name: string;
};

const specs: Backdrop[] = [
  { id: "classic", name: "Классический" },
  { id: "aurora", name: "Северное сияние" },
  { id: "rays", name: "Лучи" },
  { id: "ripple", name: "Рябь" },
  { id: "dawn", name: "Рассвет" },
  { id: "waves", name: "Волны" },
  { id: "diamond", name: "Ромбы" },
  { id: "horizon", name: "Горизонт" },
];

export const backdrops: Backdrop[] = specs;
export const DEFAULT_BACKDROP: BackdropId = "classic";
const STORAGE_KEY = "top100profi:backdrop";

/** Класс сцены для выбранного фона; сами градиенты описаны в index.css. */
export function getBackdropClass(id: BackdropId) {
  return `stage-bg--${id}`;
}

export function loadBackdrop(): BackdropId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as BackdropId | null;
    return specs.some((backdrop) => backdrop.id === stored) ? stored! : DEFAULT_BACKDROP;
  } catch {
    return DEFAULT_BACKDROP;
  }
}

export function saveBackdrop(id: BackdropId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Приватный режим браузера: выбор остаётся до перезагрузки страницы.
  }
}
