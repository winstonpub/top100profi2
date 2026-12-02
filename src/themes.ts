export type ThemeId =
  | "default"
  | "winter"
  | "retro"
  | "cyberpunk"
  | "ocean"
  | "space"
  | "sunset"
  | "forest";

export type Theme = {
  id: ThemeId;
  name: string;
  /** Три цвета для превью карточки стиля. */
  preview: [string, string, string];
  /** CSS-переменные сцены: фон, акценты, панели и график. */
  vars: Record<string, string>;
};

type Spec = {
  id: ThemeId;
  name: string;
  deep: string;
  accent: string;
  accent2: string;
  leader: string;
  risk: string;
  before: string;
  after: string;
};

/** "#5BF6A3" -> "91 246 163" — формат для rgb(var(--leader) / .5). */
function triplet(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16)).join(" ");
}

function build(spec: Spec): Theme {
  return {
    id: spec.id,
    name: spec.name,
    preview: [spec.accent, spec.leader, spec.risk],
    vars: {
      "--bg-deep": spec.deep,
      "--accent": spec.accent,
      "--accent-2": spec.accent2,
      "--leader": triplet(spec.leader),
      "--risk": triplet(spec.risk),
      "--chart-before": spec.before,
      "--chart-after": spec.after,
    },
  };
}

const specs: Spec[] = [
  { id: "default", name: "Стандартный", deep: "#070B19", accent: "#72DBFF", accent2: "#C7EEFF", leader: "#5BF6A3", risk: "#FF6A5C", before: "#48CCFF", after: "#68FDAA" },
  { id: "winter", name: "Зима", deep: "#0A1526", accent: "#9FD8FF", accent2: "#EAF6FF", leader: "#6FE0E8", risk: "#FF9AB8", before: "#6FA8FF", after: "#8FF0E4" },
  { id: "retro", name: "Ретро", deep: "#241C14", accent: "#E4C07A", accent2: "#F6E7C1", leader: "#9ED6A5", risk: "#D97B5A", before: "#E6C589", after: "#A8D6A0" },
  { id: "cyberpunk", name: "Киберпанк", deep: "#0D0620", accent: "#29F0FF", accent2: "#B9F7FF", leader: "#29F0FF", risk: "#FF2FA0", before: "#B14CFF", after: "#29F0FF" },
  { id: "ocean", name: "Океан", deep: "#041522", accent: "#2FD4D8", accent2: "#B7F3F2", leader: "#2FE0C8", risk: "#FF8F5E", before: "#2E9BD8", after: "#35E0D0" },
  { id: "space", name: "Космос", deep: "#0B0A24", accent: "#7C8CFF", accent2: "#D5D8FF", leader: "#66E0FF", risk: "#FF6BC6", before: "#8F7CFF", after: "#66E0FF" },
  { id: "sunset", name: "Закат", deep: "#1C0B22", accent: "#FF9A5B", accent2: "#FFD3A0", leader: "#FFC857", risk: "#FF5E7D", before: "#FF7FA8", after: "#FFB347" },
  { id: "forest", name: "Лес", deep: "#0A1A12", accent: "#7FD98B", accent2: "#D6F2B8", leader: "#9BE15D", risk: "#FF8B5C", before: "#6FBF8E", after: "#A8E063" },
];

export const themes: Theme[] = specs.map(build);
export const DEFAULT_THEME: ThemeId = "default";
const STORAGE_KEY = "top100profi:theme";

export function getTheme(id: ThemeId): Theme {
  return themes.find((theme) => theme.id === id) ?? themes[0];
}

export function loadTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    return themes.some((theme) => theme.id === stored) ? stored! : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveTheme(id: ThemeId) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Приватный режим браузера: стиль остаётся выбранным до перезагрузки.
  }
}
