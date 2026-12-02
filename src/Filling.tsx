import type { CSSProperties } from "react";
import type { FillingId } from "./fillings";

/** Цвета элементов берутся из стиля: --spark-a … --spark-d. */
const colors = ["a", "b", "c", "d"];

/** Конфетти — исходная раскладка сайта: [x %, y px, размер, угол, цвет]. Она сохранена как есть. */
const confettiDots: [number, number, number, number, number][] = [
  [3, 21, 12, -29, 0], [9, 56, 6, 38, 1], [15, 18, 23, -36, 2],
  [22, 44, 8, 52, 3], [31, 14, 6, 31, 0], [42, 27, 4, -38, 1],
  [56, 16, 9, -36, 1], [67, 40, 5, 22, 2], [78, 21, 12, -32, 0],
  [88, 41, 21, 23, 3], [94, 22, 6, -36, 1], [98, 76, 13, 42, 2],
  [4, 121, 8, -38, 2], [7, 180, 16, 23, 3], [1, 218, 8, -30, 0],
  [12, 204, 5, 16, 1], [22, 208, 8, -34, 0], [35, 236, 5, 42, 2],
  [48.1, 244, 14, 48, 3], [51.8, 294, 9, -32, 1], [72, 216, 11, 32, 1],
  [85, 212, 8, -33, 0], [94, 195, 11, 45, 0], [98, 226, 13, -31, 1],
  [2, 296, 8, 35, 3], [49.8, 375, 10, -27, 2], [97.5, 326, 7, 54, 3],
  [1.4, 444, 9, -28, 1], [98.2, 490, 12, -22, 0], [50.4, 500, 6, 36, 3],
  [2.8, 573, 16, 34, 0], [10, 601, 6, -37, 1], [35, 580, 8, -39, 2],
  [45, 625, 7, -31, 3], [52, 581, 16, 40, 2], [68, 612, 7, 36, 1],
  [86, 599, 11, -28, 0], [95.3, 581, 16, 31, 3],
];

/** y — отметка по высоте сцены с единицей измерения: её занимает элемент, когда движение выключено. */
type Piece = { x: number; y: string; size: number; angle: number; color: number; duration: number; delay: number; alpha: number };

/**
 * Плотность и размеры наполнения: min — мелкие элементы, max — крупные. Мелких больше,
 * чем крупных, а крупные чуть прозрачнее — так получается глубина без перегруза сцены.
 * duration — темп движения в секундах. У летящих наполнений (drift) это время пути через
 * всю сцену, причём крупные элементы летят быстрее мелких; у остальных — такт мерцания или вспышки.
 */
type Spec = { count: number; min: number; max: number; seed: number; duration: [number, number]; drift: boolean };

const specs: Record<FillingId, Spec> = {
  confetti: { count: 110, min: 7, max: 32, seed: 7, duration: [9, 18], drift: true },
  stars: { count: 90, min: 8, max: 44, seed: 11, duration: [2.4, 6], drift: false },
  snow: { count: 200, min: 4, max: 22, seed: 23, duration: [12, 30], drift: true },
  bubbles: { count: 50, min: 12, max: 76, seed: 37, duration: [14, 30], drift: true },
  snowflakes: { count: 90, min: 12, max: 56, seed: 41, duration: [14, 34], drift: true },
  leaves: { count: 100, min: 10, max: 46, seed: 53, duration: [10, 22], drift: true },
  fireworks: { count: 30, min: 40, max: 150, seed: 61, duration: [2.8, 4.4], drift: false },
  rain: { count: 160, min: 5, max: 28, seed: 71, duration: [1.3, 2.6], drift: true },
};

/** Детерминированный генератор: раскладка одинакова при каждой загрузке и в экспорте. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const PLASTIC = 1.324717957244746;
const round = (value: number, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;
const fraction = (value: number) => value - Math.floor(value);

/**
 * Раскладка по последовательности R2: элементы покрывают всю сцену равномерно,
 * без сгустков и пустот. Позиция по высоте — в процентах, поэтому наполнение
 * заполняет сцену целиком на любом экране.
 */
function layout(id: FillingId): Piece[] {
  const { count, min, max, seed, duration, drift } = specs[id];
  const [fast, slow] = duration;
  const next = random(seed);
  const shiftX = next();
  const shiftY = next();
  return Array.from({ length: count }, (_, index) => {
    const depth = next() ** 1.8;
    const time = drift
      ? (slow - (slow - fast) * depth ** 0.6) * (0.88 + 0.24 * next())
      : fast + (slow - fast) * next();
    return {
      x: round(Math.min(99, Math.max(0, fraction(shiftX + (index + 1) / PLASTIC) * 100 + (next() - 0.5) * 3))),
      y: `${round(fraction(shiftY + (index + 1) / (PLASTIC * PLASTIC)) * 100)}%`,
      size: round(min + (max - min) * depth),
      angle: Math.round(next() * 360 - 180),
      color: Math.floor(next() * colors.length),
      duration: round(time, 2),
      delay: -round(next() * time, 2),
      alpha: round(1 - 0.4 * depth, 2),
    };
  });
}

/** Исходные конфетти сайта: места прежние, добавлен только темп полёта. */
function originalConfetti(): Piece[] {
  const [fast, slow] = specs.confetti.duration;
  const next = random(3);
  return confettiDots.map(([x, y, size, angle, color]) => {
    const time = (slow - (slow - fast) * Math.min(1, size / 23)) * (0.88 + 0.24 * next());
    return { x, y: `${y}px`, size, angle, color, duration: round(time, 2), delay: -round(next() * time, 2), alpha: 1 };
  });
}

const pieces = Object.fromEntries(
  (Object.keys(specs) as FillingId[]).map((id) => [id, id === "confetti" ? [...originalConfetti(), ...layout(id)] : layout(id)]),
) as Record<FillingId, Piece[]>;

type Point = [number, number];

/**
 * Рисунок снежинки: один луч задан ломаными в поле 100 × 100 и повторён шесть раз
 * с шагом 60° вокруг центра — получается настоящий шестилучевой кристалл.
 */
function snowflake(arm: Point[][]) {
  const path: string[] = [];
  for (let turn = 0; turn < 6; turn++) {
    const angle = (turn * Math.PI) / 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const line of arm) {
      path.push(line.map(([x, y], index) => {
        const dx = x - 50;
        const dy = y - 50;
        return `${index === 0 ? "M" : "L"}${round(50 + dx * cos - dy * sin)} ${round(50 + dx * sin + dy * cos)}`;
      }).join(""));
    }
  }
  return path.join("");
}

/** Три рисунка: пушистая снежинка, снежинка с шестигранником в центре и двенадцатилучевая звезда. */
const snowflakes = [
  snowflake([[[50, 50], [50, 5]], [[41, 12], [50, 21], [59, 12]], [[39, 23], [50, 34], [61, 23]]]),
  snowflake([[[50, 38], [50, 6]], [[50, 38], [60.4, 44]], [[42, 15], [50, 23], [58, 15]], [[45.5, 10], [54.5, 10]]]),
  snowflake([[[50, 50], [50, 6]], [[43, 9], [50, 16], [57, 9]], [[50, 50], [62, 29.2]], [[44, 31], [50, 36], [56, 31]]]),
];

function varsOf(piece: Piece) {
  return {
    "--x": `${piece.x}%`,
    "--y": piece.y,
    "--size": `${piece.size}px`,
    "--angle": `${piece.angle}deg`,
    "--paper": `var(--spark-${colors[piece.color]})`,
    "--duration": `${piece.duration}s`,
    "--delay": `${piece.delay}s`,
    "--alpha": String(piece.alpha),
  } as CSSProperties;
}

/**
 * Наполнение сцены. Слой абсолютный и не перехватывает клики. Все наполнения движутся:
 * конфетти, снег, снежинки, листья и дождь падают, пузыри всплывают, звёзды мерцают,
 * фейерверки вспыхивают. При экспорте и при отключённой в системе анимации движение
 * выключается, и элементы стоят на своих местах.
 */
export default function Filling({ id }: { id: FillingId }) {
  return (
    <span className={`stage-atmosphere fill--${id}${specs[id].drift ? " fill--drift" : ""}`} aria-hidden="true">
      {pieces[id].map((piece, index) => (
        <i key={index} className={id === "confetti" && piece.size <= 7 ? "is-spark" : undefined} style={varsOf(piece)}>
          {id === "snowflakes" && (
            <svg viewBox="0 0 100 100" focusable="false"><path d={snowflakes[index % snowflakes.length]} /></svg>
          )}
        </i>
      ))}
    </span>
  );
}
