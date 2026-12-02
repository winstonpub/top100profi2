import laggardImage from "./assets/images/laggard.webp";
import leaderImage from "./assets/images/leader.webp";

export type CharacterId = "man" | "woman" | "cat" | "dog";

export type Character = {
  id: CharacterId;
  name: string;
  /** Картинка для панели «Лидеры». */
  leader: string;
  /** Картинка для панели «Отстающие». */
  laggard: string;
};

/**
 * Файлы персонажей подхватываются из папки автоматически, сразу после загрузки —
 * перечислять их в коде не нужно. Пока файла нет, используется картинка мужчины,
 * поэтому сборка работает и до загрузки картинок.
 */
const variants = import.meta.glob(
  ["./assets/images/leader-*.webp", "./assets/images/laggard-*.webp"],
  { eager: true, import: "default" },
) as Record<string, string>;

function variant(fileName: string, fallback: string) {
  return variants[`./assets/images/${fileName}`] ?? fallback;
}

const specs: Character[] = [
  { id: "man", name: "Мужчина", leader: leaderImage, laggard: laggardImage },
  {
    id: "woman",
    name: "Девушка",
    leader: variant("leader-woman.webp", leaderImage),
    laggard: variant("laggard-woman.webp", laggardImage),
  },
  {
    id: "cat",
    name: "Кот",
    leader: variant("leader-cat.webp", leaderImage),
    laggard: variant("laggard-cat.webp", laggardImage),
  },
  {
    id: "dog",
    name: "Собака",
    leader: variant("leader-dog.webp", leaderImage),
    laggard: variant("laggard-dog.webp", laggardImage),
  },
];

export const characters: Character[] = specs;
export const DEFAULT_CHARACTER: CharacterId = "man";
const STORAGE_KEY = "top100profi:character";

export function getCharacter(id: CharacterId): Character {
  return specs.find((character) => character.id === id) ?? specs[0];
}

export function loadCharacter(): CharacterId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as CharacterId | null;
    return specs.some((character) => character.id === stored) ? stored! : DEFAULT_CHARACTER;
  } catch {
    return DEFAULT_CHARACTER;
  }
}

export function saveCharacter(id: CharacterId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Приватный режим браузера: выбор остаётся до перезагрузки страницы.
  }
}
