import { domToCanvas } from "modern-screenshot";
import { fitReportTitle } from "./title-fit";

export type ImageFormat = "png" | "webp" | "jpg";

type FormatSpec = { label: string; hint: string; mime: string; quality?: number };

export const imageFormats: Record<ImageFormat, FormatSpec> = {
  png: { label: "PNG", hint: "Без потерь", mime: "image/png" },
  webp: { label: "WEBP", hint: "Лёгкий файл", mime: "image/webp", quality: 0.92 },
  jpg: { label: "JPG", hint: "Универсальный", mime: "image/jpeg", quality: 0.92 },
};

/** Картинка всегда собирается в макете этой ширины, с удвоенной плотностью пикселей. */
export const EXPORT_WIDTH = 1440;
export const EXPORT_SCALE = 2;

/**
 * Снимок рисуется с запасом вниз, а нижняя граница картинки потом находится по
 * фактически отрисованным пикселям. Содержание не обрезается, даже если сцена легла
 * чуть выше, чем при замере.
 */
const HEIGHT_RESERVE = 240;
/**
 * Высота снимка отличается от замера страницы сильнее, чем на эту величину, — значит,
 * движок разложил его иначе, чем страницу, и включается запасной способ съёмки.
 */
const HEIGHT_TOLERANCE = 12;
/** Цвет под сценой, если выбранный стиль его не сообщил. */
const DEFAULT_BACKDROP = "#080d20";
const CAPTURE_ROOT = "report-capture";
const SVG_NS = "http://www.w3.org/2000/svg";
/** Элементы с собственными размерами: их ширина и высота переносятся из макета страницы. */
const REPLACED = "img, svg, video, canvas";
/**
 * Наследуемые свойства, которые сцене в странице дают html и body. Внутри снимка их
 * брать неоткуда, поэтому они копируются на корневой блок вручную.
 */
const INHERITED = [
  "color", "color-scheme", "direction", "font-family", "font-size", "font-style", "font-weight", "font-stretch",
  "font-variant", "font-feature-settings", "font-kerning", "font-optical-sizing", "font-variation-settings",
  "letter-spacing", "word-spacing", "text-align", "text-indent", "text-transform",
  "text-decoration-line", "text-decoration-color", "text-decoration-style", "text-decoration-thickness",
  "text-rendering", "text-shadow", "white-space", "word-break", "overflow-wrap", "tab-size", "hyphens",
  "visibility", "cursor", "pointer-events", "user-select", "-webkit-font-smoothing", "-moz-osx-font-smoothing",
  "image-rendering", "accent-color", "caret-color",
];

/** Браузер не умеет кодировать выбранный формат (например, WebP в Safari). */
export class UnsupportedFormatError extends Error {}

/** Браузер или окружение не поддерживает запись изображений в буфер обмена. */
export class UnsupportedClipboardError extends Error {}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("Время ожидания истекло")), ms);
    promise.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (error) => { window.clearTimeout(timer); reject(error); },
    );
  });
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    const fallback = window.setTimeout(resolve, 150);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(fallback);
      resolve();
    }));
  });
}

/** Safari и iOS собирают снимок из SVG не сразу: холст перерисовывается ещё несколько раз. */
const SETTLE_REDRAWS = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium\/|Edg\/|OPR\/|YaBrowser\//.test(navigator.userAgent)
  ? 3
  : 0;

/**
 * Дожидается готовности всего, от чего зависит высота сцены. Шрифт загружается, только
 * когда появился текст в этом начертании, а document.fonts.ready ничего не ждёт, пока
 * загрузка не началась, — поэтому нужные начертания запрашиваются явно, вместе со своим текстом.
 */
async function settle(copy: HTMLElement) {
  const fonts = document.fonts;
  if (fonts && typeof fonts.load === "function") {
    const loads: Promise<unknown>[] = [];
    for (const element of Array.from(copy.querySelectorAll("*"))) {
      const text = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join("")
        .trim();
      if (!text) continue;
      const style = getComputedStyle(element);
      loads.push(fonts.load(`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, text).catch(() => undefined));
    }
    await Promise.all(loads);
    await fonts.ready.catch(() => undefined);
  }
  await Promise.all(Array.from(copy.querySelectorAll("img"), (image) => image.decode().catch(() => undefined)));
  await nextFrame();
}

function readAsDataUrl(url: string) {
  return fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`Не удалось загрузить ${url}`);
      return response.blob();
    })
    .then((blob) => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    }));
}

/** Стили страницы целиком. В собранном сайте они лежат в одном теге <style> вместе со шрифтами. */
function collectCss() {
  const inline = Array.from(document.querySelectorAll("style"))
    .map((node) => node.textContent ?? "")
    .filter((text) => text.trim());
  if (inline.length) return inline.join("\n");
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      rules.push(Array.from(sheet.cssRules).map((rule) => rule.cssText).join("\n"));
    } catch {
      // Стили из внешнего файла недоступны для чтения — снимок соберётся без них.
    }
  }
  return rules.join("\n");
}

/** Внутри снимка нет доступа к файлам, поэтому подключённые шрифты и картинки превращаются в data-адреса. */
async function inlineCssAssets(css: string) {
  const sources = new Map<string, Promise<string>>();
  const external = Array.from(css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)).filter((match) => !/^data:/i.test(match[2]));
  await Promise.all(external.map(async (match) => {
    const url = match[2].trim();
    let source = sources.get(url);
    if (!source) sources.set(url, source = readAsDataUrl(new URL(url, document.baseURI).href).catch(() => url));
    // Сначала ждём файл и только потом переписываем текст: иначе замена сделается по устаревшей копии.
    const data = await source;
    css = css.split(match[0]).join(`url("${data}")`);
  }));
  return css;
}

async function inlineImages(root: Element) {
  await Promise.all(Array.from(root.querySelectorAll("img")).map(async (image) => {
    const source = image.getAttribute("src");
    if (!source || /^data:/i.test(source)) return;
    image.removeAttribute("srcset");
    image.setAttribute("src", await readAsDataUrl(new URL(source, document.baseURI).href).catch(() => source));
  }));
}

function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

/**
 * Собирает SVG с копией сцены. Стиль сцены задан CSS-переменными прямо на её корне,
 * поэтому выбранный «Стиль» попадает в снимок как есть — без пересчёта цветов и раскладки.
 */
function buildSnapshot(copy: HTMLElement, css: string, height: number) {
  const stage = copy.cloneNode(true) as HTMLElement;

  const computed = getComputedStyle(copy);
  const original = Array.from(copy.querySelectorAll<HTMLElement | SVGElement>(REPLACED));
  Array.from(stage.querySelectorAll<HTMLElement | SVGElement>(REPLACED)).forEach((element, index) => {
    if (!original[index]) return;
    const box = getComputedStyle(original[index]);
    element.style.setProperty("width", box.width, "important");
    element.style.setProperty("height", box.height, "important");
  });

  const root = document.createElement("div");
  root.className = CAPTURE_ROOT;
  root.style.width = `${EXPORT_WIDTH}px`;
  root.style.setProperty("background", "none", "important");
  for (const name of INHERITED) root.style.setProperty(name, computed.getPropertyValue(name));
  // Вычисленная высота строки дана в пикселях для 16px текста. Наследовать её нужно множителем,
  // иначе мелкий текст (9px) получил бы высоту строки крупного и сдвинул бы низ сцены.
  const fontSize = Number.parseFloat(computed.fontSize);
  const lineHeight = Number.parseFloat(computed.lineHeight);
  root.style.setProperty(
    "line-height",
    fontSize > 0 && lineHeight > 0 ? String(Math.round((lineHeight / fontSize) * 10000) / 10000) : computed.lineHeight,
  );
  // Переменные общего корня (шрифт заголовков, цвета роста и падения) сцена получает по наследству.
  const names = new Set(Array.from(css.matchAll(/--[a-zA-Z0-9_-]+/g), (match) => match[0]));
  for (const name of names) {
    const value = computed.getPropertyValue(name).trim();
    if (value) root.style.setProperty(name, value);
  }

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(EXPORT_WIDTH));
  svg.setAttribute("height", String(height));
  // Правила :root в снимке описывают корневой блок: настоящего html внутри SVG нет.
  const style = document.createElementNS(SVG_NS, "style");
  style.textContent = [
    css.replace(/:root\b/g, `.${CAPTURE_ROOT}`),
    `.${CAPTURE_ROOT} { background: none !important; }`,
    "*, *::before, *::after { animation: none !important; transition: none !important; }",
  ].join("\n");
  const frame = document.createElementNS(SVG_NS, "foreignObject");
  frame.setAttribute("width", String(EXPORT_WIDTH));
  frame.setAttribute("height", String(height));
  root.append(stage);
  frame.append(root);
  svg.append(style, frame);
  return svg;
}

function loadImage(xml: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error("Снимок сцены не загрузился"));
    image.onload = () => {
      const decoded = typeof image.decode === "function" ? withTimeout(image.decode(), 4000) : Promise.resolve();
      decoded.catch(() => undefined).then(() => resolve(image));
    };
    image.src = `data:image/svg+xml;base64,${toBase64(xml)}`;
  });
}

async function paint(image: HTMLImageElement, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_WIDTH * EXPORT_SCALE;
  canvas.height = height * EXPORT_SCALE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Холст недоступен");
  const draw = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
  };
  draw();
  for (let attempt = 0; attempt < SETTLE_REDRAWS; attempt++) {
    await wait(180 * (attempt + 1));
    draw();
  }
  return canvas;
}

/** Высота нарисованной сцены в пикселях холста: последний ряд, где закрашен крайний левый столбец. */
function paintedHeight(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return 0;
  const column = context.getImageData(0, 0, 1, canvas.height).data;
  let rows = 0;
  for (let row = 0; row < canvas.height; row++) {
    if (column[row * 4 + 3] > 0) rows = row + 1;
  }
  return rows;
}

/** Оставляет в картинке только сцену и подкладывает под неё цвет фона выбранного стиля. */
function crop(source: HTMLCanvasElement, rows: number, backdrop: string) {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = Math.max(1, Math.min(source.height, Math.ceil(rows / EXPORT_SCALE) * EXPORT_SCALE));
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0);
  }
  return canvas;
}

/** Основной способ: снимок из разметки и стилей страницы, обрезанный по реально нарисованной сцене. */
async function capture(copy: HTMLElement, height: number, backdrop: string) {
  const css = await inlineCssAssets(collectCss());
  const fullHeight = height + HEIGHT_RESERVE;
  const snapshot = buildSnapshot(copy, css, fullHeight);
  await inlineImages(snapshot);
  const image = await loadImage(new XMLSerializer().serializeToString(snapshot));
  const canvas = await paint(image, fullHeight);
  const rows = paintedHeight(canvas);
  if (rows <= 0 || Math.abs(rows / EXPORT_SCALE - height) > HEIGHT_TOLERANCE) {
    throw new Error("Снимок не совпал с макетом страницы");
  }
  return crop(canvas, rows, backdrop);
}

/**
 * Снимает сцену отчёта в холст. Сцена копируется в невидимый контейнер шириной
 * EXPORT_WIDTH, поэтому результат одинаков на телефоне, ноутбуке и широком мониторе.
 *
 * Картинка собирается из той же разметки и тех же стилей, что и на странице, поэтому
 * любой выбранный «Стиль» попадает в снимок без пересчёта цветов и раскладки.
 */
export async function renderReport(source: HTMLElement): Promise<HTMLCanvasElement> {
  const frame = document.createElement("div");
  frame.className = "export-frame";
  frame.style.width = `${EXPORT_WIDTH}px`;
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;

  const copy = source.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  // Подсказка графика привязана к пикселям живой страницы и в копии оказалась бы не на месте.
  copy.querySelectorAll(".chart-tooltip, .chart-cursor").forEach((node) => node.remove());
  // Идентификаторы нужны только градиентам и фильтрам графика внутри <defs>.
  copy.querySelectorAll("[id]").forEach((node) => {
    if (!node.closest("defs")) node.removeAttribute("id");
  });

  frame.append(copy);
  document.body.append(frame);

  try {
    // Дожидаемся шрифтов, затем укладываем название в ширину панелей «Лидеры / Отстающие»
    // точно так же, как на странице.
    await settle(copy);
    fitReportTitle(copy);
    await nextFrame();
    const height = Math.ceil(copy.getBoundingClientRect().height);
    const deep = getComputedStyle(copy).getPropertyValue("--bg-deep").trim();
    const backdrop = /^#[0-9a-f]{6}$/i.test(deep) ? deep : DEFAULT_BACKDROP;
    try {
      return await capture(copy, height, backdrop);
    } catch {
      // Снимок не собрался или разошёлся с макетом страницы — ниже запасной способ.
    }
    // Запасной способ: снимок по вычисленным стилям каждого элемента.
    return await domToCanvas(copy, { width: EXPORT_WIDTH, height, scale: EXPORT_SCALE, backgroundColor: backdrop });
  } finally {
    frame.remove();
  }
}

export function encodeCanvas(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  const { mime, quality } = imageFormats[format];
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("Не удалось закодировать изображение"));
      else if (blob.type !== mime) reject(new UnsupportedFormatError(mime));
      else resolve(blob);
    }, mime, quality);
  });
}

export function saveBlob(blob: Blob, fileName: string, host: HTMLElement = document.body) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  host.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Копирует срендеренный холст в системный буфер обмена в формате PNG.
 * Передаёт Promise<Blob> сразу в момент клика (требование Safari/WebKit),
 * с запасным вариантом через готовый Blob для старых версий браузеров.
 */
export async function copyCanvasToClipboard(getCanvas: () => Promise<HTMLCanvasElement>): Promise<HTMLCanvasElement> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new UnsupportedClipboardError("Буфер обмена недоступен");
  }
  let resolvedCanvas: HTMLCanvasElement | null = null;
  const pngPromise = (async () => {
    const canvas = await getCanvas();
    resolvedCanvas = canvas;
    return encodeCanvas(canvas, "png");
  })();
  pngPromise.catch(() => undefined);

  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngPromise })]);
  } catch (firstError) {
    if (firstError instanceof TypeError) {
      const blob = await pngPromise;
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    } else {
      throw firstError;
    }
  }

  return resolvedCanvas ?? await getCanvas();
}
