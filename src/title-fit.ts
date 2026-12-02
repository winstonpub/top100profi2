/** Точная ширина текста внутри элемента (дробная, с учётом переносов и обводки). */
function textWidth(element: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect().width;
}

/**
 * Подгонка размера шрифта под доступную ширину: текст не переносится и не выходит
 * за заданные габариты. Естественный размер берётся из CSS, затем делается несколько
 * уточняющих проходов, потому что глифы при разных кеглях округляются по-разному.
 */
function fitFontSize(element: HTMLElement, maxWidth: number) {
  if (maxWidth <= 0) return;
  element.style.fontSize = "";
  const base = Number.parseFloat(getComputedStyle(element).fontSize);
  if (!Number.isFinite(base) || base <= 0) return;
  const natural = textWidth(element);
  if (!natural) return;

  let size = Math.max(8, Math.min(base, (base * maxWidth) / natural));
  element.style.fontSize = `${size}px`;
  for (let pass = 0; pass < 4; pass++) {
    const width = textWidth(element);
    if (width <= maxWidth + 0.01 || size <= 8) break;
    size = Math.max(8, (size * maxWidth) / width);
    element.style.fontSize = `${size}px`;
  }
}

/** Ниже этого размера строку 2 лучше перенести над показателем, чем делать нечитаемой. */
const MIN_TITLE_FONT = 14;

/**
 * Название отчёта всегда укладывается в ширину панелей «Лидеры / Отстающие»:
 * строка 1 — целиком, строка 2 — вместе с общим показателем справа. Если рядом с
 * показателем строка 2 становится слишком мелкой, показатель уходит под неё,
 * но обе строки по-прежнему не выходят за габариты панелей.
 */
export function fitReportTitle(root: HTMLElement | null) {
  if (!root) return;
  const rank = root.querySelector<HTMLElement>(".rank-grid");
  const block = root.querySelector<HTMLElement>(".report-block");
  if (!rank || !block) return;
  const rankWidth = rank.getBoundingClientRect().width;
  if (!rankWidth) return;

  block.style.maxWidth = `${rankWidth}px`;

  const line = root.querySelector<HTMLElement>(".report-line");
  const title = root.querySelector<HTMLElement>(".report-title");
  const summary = root.querySelector<HTMLElement>(".summary");
  let titleWidth = rankWidth;
  if (line && title && summary) {
    // Сбрасываем перенос перед замером, чтобы прошлый расчёт не влиял на новый.
    line.classList.remove("is-title-stacked");
    // На ширине до 740px дизайн позволяет показателю переноситься под текст:
    // там не нужно искусственно ужимать строку названия до ширины ряда.
    if (root.clientWidth > 740 && getComputedStyle(line).flexDirection === "row") {
      const gap = Number.parseFloat(getComputedStyle(line).columnGap) || 0;
      const reserved = Math.max(120, rankWidth - summary.getBoundingClientRect().width - gap - 1);
      fitFontSize(title, reserved);
      if (Number.parseFloat(getComputedStyle(title).fontSize) < MIN_TITLE_FONT) {
        // Текст не помещается рядом с показателем — ставим показатель под ним,
        // но не выходим за габариты панелей.
        line.classList.add("is-title-stacked");
      } else {
        titleWidth = reserved;
      }
    }
  }

  if (title) fitFontSize(title, titleWidth);
  const heading = root.querySelector<HTMLElement>(".report-main h1");
  if (heading) {
    // Блок может быть уже ряда (когда строка 2 короткая) — тогда заголовок
    // подгоняется под фактическую ширину блока, чтобы не вылезать по центру.
    const blockWidth = block.getBoundingClientRect().width;
    fitFontSize(heading, Math.min(rankWidth, blockWidth || rankWidth));
  }
}
