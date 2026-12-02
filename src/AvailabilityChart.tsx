import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { difference, formatDate, formatValue, getChartSignal, signedChange } from "./dashboard-data";
import type { Series } from "./dashboard-data";
import { useReport } from "./report-context";

const WIDTH = 1200;
const HEIGHT = 177;
const AXIS = 144;
const TOP = 17;
const LEFT = 56;
const RIGHT = WIDTH - 24;

const chartLabel = (index: number) => String(index).padStart(2, "0");

type ChartProps = {
  pinned: number | null;
  onPin: (id: number | null) => void;
};

export default function AvailabilityChart({ pinned, onPin }: ChartProps) {
  const { departments, dates, criticalThreshold, unitMode } = useReport();
  const [visible, setVisible] = useState({ before: true, after: true });
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [viewport, setViewport] = useState({ left: 0, width: 0, canvas: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const uid = useId();
  const aquaGlow = `${uid}-aqua`;
  const greenGlow = `${uid}-green`;
  const redGlow = `${uid}-red`;
  const goldGlow = `${uid}-gold`;
  const areaId = `${uid}-area`;
  const axisId = `${uid}-axis`;
  const signals = departments.map((item) => getChartSignal(item, criticalThreshold, unitMode));

  const domain = useMemo(() => {
    const values = departments.flatMap((item) => [item.before, item.after]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    let min = Math.max(0, Math.floor(low) - 1);
    let max = unitMode === "pieces" ? Math.ceil(high) + 1 : Math.min(100, Math.ceil(high) + 1);
    if (max - min < 4) {
      const middle = (min + max) / 2;
      min = Math.max(0, Math.floor(middle - 2));
      max = unitMode === "pieces" ? Math.ceil(middle + 2) : Math.min(100, Math.ceil(middle + 2));
    }
    return { min, max };
  }, [departments, unitMode]);

  const step = (RIGHT - LEFT) / (departments.length - 1);
  const xAt = (index: number) => LEFT + step * index;
  const yAt = (value: number) => TOP + ((domain.max - value) / (domain.max - domain.min || 1)) * (AXIS - TOP);
  const tickStep = Math.max(1, Math.round((domain.max - domain.min) / 4));
  const ticks = [...new Set([0, 1, 2, 3].map((index) => domain.min + tickStep * index).concat(domain.max))];

  const tickLabel = (value: number) => {
    if (unitMode === "pieces") {
      return Number.isInteger(value) ? String(value) : value.toFixed(1);
    }
    return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
  };

  const makeLine = (series: Series) => departments.map((item, index) =>
    `${index === 0 ? "M" : "L"}${xAt(index)},${yAt(item[series])}`,
  ).join(" ");

  const beforePath = makeLine("before");
  const afterPath = makeLine("after");
  const areaPath = `${afterPath} L${RIGHT},${AXIS} L${LEFT},${AXIS} Z`;

  const active = hovered ?? focused ?? pinned;
  const activeItem = departments.find(({ id }) => id === active);
  const activeIndex = activeItem ? departments.indexOf(activeItem) : -1;
  const activeX = xAt(activeIndex);
  const activeY = activeItem ? yAt(activeItem[visible.after ? "after" : "before"]) : 0;
  const activeSignal = activeIndex >= 0 ? signals[activeIndex] : null;
  const activePixel = activeX / WIDTH * viewport.canvas;
  const tooltipInside = activePixel >= viewport.left && activePixel <= viewport.left + viewport.width;
  const tooltipX = Math.min(viewport.left + viewport.width - 74, Math.max(viewport.left + 74, activePixel));

  useEffect(() => {
    const element = scroller.current;
    const plot = canvas.current;
    if (!element || !plot) return;
    const measure = () => setViewport({ left: element.scrollLeft, width: element.clientWidth, canvas: plot.clientWidth });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(plot);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, []);

  useEffect(() => {
    if (pinned === null || !scroller.current || !canvas.current) return;
    const viewportElement = scroller.current;
    const target = (xAt(departments.findIndex(({ id }) => id === pinned)) / WIDTH) * canvas.current.clientWidth;
    if (target < viewportElement.scrollLeft + 110 || target > viewportElement.scrollLeft + viewportElement.clientWidth - 110) {
      viewportElement.scrollTo({ left: target - viewportElement.clientWidth / 2 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinned]);

  useEffect(() => {
    const clearSelection = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      setHovered(null);
      setFocused(null);
      onPin(null);
    };
    window.addEventListener("keydown", clearSelection);
    return () => window.removeEventListener("keydown", clearSelection);
  }, [onPin]);

  function toggleSeries(series: Series) {
    const other = series === "before" ? "after" : "before";
    setVisible((previous) => previous[other] ? { ...previous, [series]: !previous[series] } : previous);
  }

  return (
    <section id="dynamics" className="chart-section" aria-labelledby="chart-title">
      <div className="chart-heading">
        <div>
          <p className="chart-kicker"><span /> Сравнение периодов</p>
          <h2 id="chart-title">Динамика по отделам</h2>
        </div>
        <div className="chart-legend" role="group" aria-label="Линии графика">
          {(["before", "after"] as const).map((series) => (
            <button
              key={series}
              type="button"
              className={`legend-button legend-button--${series}`}
              aria-pressed={visible[series]}
              aria-disabled={visible[series] && !visible[series === "before" ? "after" : "before"]}
              onClick={() => toggleSeries(series)}
            >
              <span aria-hidden="true" /> {formatDate(series === "before" ? dates.before : dates.after)}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-scroll" ref={scroller}>
        <div className="chart-canvas" ref={canvas}>
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="data-chart"
            aria-label="Сравнение показателей по пятнадцати отделам"
            role="group"
            onPointerLeave={() => setHovered(null)}
          >
            <defs>
              <linearGradient id={areaId} x1="0" x2="0" y1="0" y2="1">
                <stop className="chart-area-stop" offset="0%" stopOpacity=".22" />
                <stop className="chart-area-stop" offset="100%" stopOpacity=".012" />
              </linearGradient>
              <linearGradient id={axisId} gradientUnits="userSpaceOnUse" x1={LEFT - 4} x2={RIGHT + 7} y1="0" y2="0">
                <stop className="chart-axis-edge" offset="0%" />
                <stop className="chart-axis-mid" offset="50%" />
                <stop className="chart-axis-edge" offset="100%" />
              </linearGradient>
              <filter id={aquaGlow} x="-60%" y="-60%" width="220%" height="220%">
                <feDropShadow className="glow-before" dx="0" dy="0" stdDeviation="3" floodOpacity=".76" />
              </filter>
              <filter id={greenGlow} x="-60%" y="-60%" width="220%" height="220%">
                <feDropShadow className="glow-after" dx="0" dy="0" stdDeviation="4" floodOpacity=".83" />
              </filter>
              <filter id={redGlow} x="-70%" y="-70%" width="240%" height="240%">
                <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor="#ff4b52" floodOpacity=".9" />
              </filter>
              <filter id={goldGlow} x="-70%" y="-70%" width="240%" height="240%">
                <feDropShadow dx="0" dy="0" stdDeviation="4.5" floodColor="#FFBF2F" floodOpacity=".9" />
              </filter>
            </defs>

            <g aria-hidden="true" className="chart-grid">
              {ticks.map((value) => (
                <g key={value}>
                  <line x1={LEFT} x2={RIGHT} y1={yAt(value)} y2={yAt(value)} strokeDasharray="3 5" />
                  <text x="2" y={yAt(value) + 4}>{tickLabel(value)}</text>
                </g>
              ))}
              {departments.map(({ id }, index) => (
                <line key={id} x1={xAt(index)} x2={xAt(index)} y1={TOP} y2={AXIS} className="chart-grid-vertical" />
              ))}
              <line x1={LEFT - 4} x2={RIGHT + 7} y1={AXIS} y2={AXIS} stroke={`url(#${axisId})`} className="chart-axis" />
            </g>

            <g className="plot-reveal" aria-hidden="true" key={`${unitMode}-${departments.map((item) => `${item.before}-${item.after}`).join()}`}>
              {visible.after && <path d={areaPath} fill={`url(#${areaId})`} />}
              {visible.before && (
                <g className="series-before">
                  <path d={beforePath} fill="none" strokeWidth="2" strokeDasharray="5 7" opacity=".88" />
                  {departments.map(({ id, before }, index) => (
                    <circle key={id} cx={xAt(index)} cy={yAt(before)} r="3.7" filter={`url(#${aquaGlow})`} />
                  ))}
                </g>
              )}
              {visible.after && (
                <g className="series-after">
                  {/* Обёртки вокруг фильтров свечения: яркость задаёт CSS-фильтр на обёртке */}
                  <g className="after-glow-wrap">
                    <path className="after-glow" d={afterPath} fill="none" strokeWidth="6.5" opacity=".20" filter={`url(#${greenGlow})`} />
                  </g>
                  <path className="after-line" d={afterPath} fill="none" strokeWidth="2.6" />
                  <g className="after-dots-wrap">
                    <g filter={`url(#${greenGlow})`}>
                      {departments.map(({ id, after }, index) => (signals[index] ? null : (
                        <circle className="after-dot" key={id} cx={xAt(index)} cy={yAt(after)} r="4.1" />
                      )))}
                    </g>
                  </g>
                  {departments.map(({ id, after }, index) => {
                    const signal = signals[index];
                    if (!signal) return null;
                    const x = xAt(index);
                    const y = yAt(after);
                    const glow = signal === "down" ? redGlow : signal === "crown" ? goldGlow : greenGlow;
                    return (
                      <g key={id} className={`chart-signal chart-signal--${signal}`} data-department={id}>
                        <line x1={x} x2={x} y1={y} y2={AXIS + 3} className="chart-signal-stem" />
                        <g transform={`translate(${x} ${y})`} filter={`url(#${glow})`}>
                          <circle r="13" className="chart-signal-halo" />
                          <circle r="9.6" className="chart-signal-disc" />
                          {signal === "down" ? (
                            <path d="M0 -4.6 V.8 M0 4.4 v.35" stroke="#ffe4d5" strokeWidth="2.2" strokeLinecap="round" />
                          ) : signal === "crown" ? (
                            <path d="M-5 -3 -3 -.5 0 -3.5 3 -.5 5 -3 4 3.5H-4Z M-4.5 5H4.5" fill="#FFBF2F" stroke="#fff1bd" strokeWidth=".8" strokeLinecap="round" strokeLinejoin="round" />
                          ) : (
                            <path d="M0 4.8v-9.3 M-4 -1 0 -5 4 -1" fill="none" stroke="#d0ffb5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          )}
                        </g>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>

            {activeItem && (
              <g className="chart-cursor" aria-hidden="true">
                <line x1={activeX} x2={activeX} y1="9" y2={AXIS + 1} />
                <circle cx={activeX} cy={activeY} r={activeSignal && visible.after ? 17 : 8} />
              </g>
            )}

            {departments.map((department, index) => {
              const { id, before, after } = department;
              const x = xAt(index);
              const signal = visible.after ? signals[index] : null;
              const signalDescription = signal === "crown" ? ", 100% на обе даты"
                : signal === "up" ? `, улучшение достигло критического порога`
                  : signal === "down" ? `, ухудшение достигло критического порога` : "";
              return (
                <g
                  key={id}
                  id={`department-point-${id}`}
                  className="chart-hit"
                  role="button"
                  tabIndex={0}
                  aria-label={`Отдел ${id}: ${formatDate(dates.before)} — ${formatValue(before, unitMode)}, ${formatDate(dates.after)} — ${formatValue(after, unitMode)}, изменение ${signedChange(difference(department), 2, unitMode)}${signalDescription}`}
                  aria-pressed={pinned === id}
                  onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(id); }}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setFocused(id); }}
                  onBlur={() => setFocused(null)}
                  onClick={() => onPin(pinned === id ? null : id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onPin(pinned === id ? null : id);
                    }
                  }}
                >
                  <rect x={x - step / 2} y="0" width={step} height={HEIGHT - 3} fill="transparent" />
                  <line x1={x} x2={x} y1={AXIS} y2={AXIS + 5} className="chart-tick" />
                  <text
                    x={x}
                    y="162"
                    textAnchor="middle"
                    className={`chart-number${signal ? ` chart-number--${signal}` : ""}`}
                    aria-hidden="true"
                  >{chartLabel(id)}</text>
                </g>
              );
            })}
          </svg>

          {activeItem && tooltipInside && (
            <div
              className="chart-tooltip"
              style={{ left: tooltipX, top: `clamp(3px, ${activeY < 65 ? "34%" : "6%"}, calc(100% - 96px))` }}
              aria-hidden="true"
            >
              <div className="chart-tooltip-title">Отдел {activeItem.id}</div>
              {visible.before && <div><span>{formatDate(dates.before)}</span><strong>{formatValue(activeItem.before, unitMode)}</strong></div>}
              {visible.after && <div><span>{formatDate(dates.after)}</span><strong>{formatValue(activeItem.after, unitMode)}</strong></div>}
              {(() => {
                const diff = difference(activeItem);
                const isGood = unitMode === "pieces" ? diff < 0 : diff > 0;
                const isBad = unitMode === "pieces" ? diff > 0 : diff < 0;
                const changeClass = isGood ? "is-up" : isBad ? "is-down" : "";
                return (
                  <div className={`chart-tooltip-change ${changeClass}`}>
                    {diff < 0 ? <ArrowDownRight /> : diff > 0 ? <ArrowUpRight /> : <Minus />}
                    {signedChange(diff, 2, unitMode)}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
      <p className="chart-swipe-hint">Проведите по графику, чтобы увидеть все отделы</p>
    </section>
  );
}
