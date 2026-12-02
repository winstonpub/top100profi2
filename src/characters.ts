import manLaggard from "./assets/images/laggard.webp";
import manLeader from "./assets/images/leader.webp";

export type CharacterId = "man" | "woman" | "cat" | "dog";

/** Новые файлы читаются относительно корня сайта: их можно добавить после сборки. */
const imageUrl = (file: string) => `${import.meta.env.BASE_URL}src/assets/images/${file}`;

export type Character = {
  id: CharacterId;
  name: string;
  /** Размеры исходников нужны, чтобы новый персонаж не деформировался при подмене. */
  width: number;
  height: number;
  leader: string;
  laggard: string;
};

export const characters: Character[] = [
  { id: "man", name: "Мужчина", width: 579, height: 1050, leader: manLeader, laggard: manLaggard },
  { id: "woman", name: "Девушка", width: 579, height: 1050, leader: imageUrl("leader-woman.webp"), laggard: imageUrl("laggard-woman.webp") },
  { id: "cat", name: "Кот", width: 579, height: 1050, leader: imageUrl("leader-cat.webp"), laggard: imageUrl("laggard-cat.webp") },
  { id: "dog", name: "Собака", width: 579, height: 1050, leader: imageUrl("leader-dog.webp"), laggard: imageUrl("laggard-dog.webp") },
];

export const DEFAULT_CHARACTER: CharacterId = "man";
const STORAGE_KEY = "top100profi:character";

export function getCharacter(id: CharacterId): Character {
  return characters.find((character) => character.id === id) ?? characters[0];
}

export function loadCharacter(): CharacterId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as CharacterId | null;
    return characters.some((character) => character.id === stored) ? stored! : DEFAULT_CHARACTER;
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
