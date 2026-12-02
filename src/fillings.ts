export type FillingId =
  | "confetti"
  | "stars"
  | "snow"
  | "bubbles"
  | "snowflakes"
  | "leaves"
  | "fireworks"
  | "rain";

export type Filling = {
  id: FillingId;
  /** Название нужно для озвучки экрана и кода; на карточке показан только образец. */
  name: string;
};

const specs: Filling[] = [
  { id: "confetti", name: "Конфетти" },
  { id: "stars", name: "Звёзды" },
  { id: "snow", name: "Снег" },
  { id: "bubbles", name: "Пузыри" },
  { id: "snowflakes", name: "Снежинки" },
  { id: "leaves", name: "Падающие листья" },
  { id: "fireworks", name: "Фейерверки" },
  { id: "rain", name: "Дождь" },
];

export const fillings: Filling[] = specs;
export const DEFAULT_FILLING: FillingId = "confetti";
const STORAGE_KEY = "top100profi:filling";

export function loadFilling(): FillingId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as FillingId | null;
    return specs.some((filling) => filling.id === stored) ? stored! : DEFAULT_FILLING;
  } catch {
    return DEFAULT_FILLING;
  }
}

export function saveFilling(id: FillingId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Приватный режим браузера: выбор остаётся до перезагрузки страницы.
  }
}
