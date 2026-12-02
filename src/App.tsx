import { Activity, ArrowDown, ArrowDownRight, ArrowRight, ArrowUpRight, Crown, Download, Minus, Palette, Settings, TriangleAlert, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import AvailabilityChart from "./AvailabilityChart";
import DownloadDialog from "./DownloadDialog";
import Filling from "./Filling";
import ReportDialog from "./ReportDialog";
import SettingsDialog from "./SettingsDialog";
import StyleDialog from "./StyleDialog";
import logoUrl from "./assets/logo.svg";
import starImage from "./assets/images/star.webp";
import trophyImage from "./assets/images/trophy.webp";
import warningImage from "./assets/images/warning.webp";
import {
  average,
  difference,
  formatDate,
  formatDateCompact,
  formatValue,
  getLaggards,
  getLeaders,
  rankPlaces,
  signatureFor,
  signedChange,
} from "./dashboard-data";
import type { Department } from "./dashboard-data";
import { useReport } from "./report-context";
import { DEFAULT_CHARACTER, getCharacter, loadCharacter, saveCharacter } from "./characters";
import type { CharacterId } from "./characters";
import { DEFAULT_BACKDROP, getBackdropClass, loadBackdrop, saveBackdrop } from "./backdrops";
import type { BackdropId } from "./backdrops";
import { DEFAULT_FILLING, loadFilling, saveFilling } from "./fillings";
import type { FillingId } from "./fillings";
import { DEFAULT_NEON, loadNeon, saveNeon } from "./neon";
import type { NeonSettings } from "./neon";
import { DEFAULT_THEME, getTheme, loadTheme, saveTheme } from "./themes";
import type { ThemeId } from "./themes";
import { fitReportTitle } from "./title-fit";

function IceType({ children }: { children: string }) {
  return <span className="ice-type">{children}<span className="ice-type-face" aria-hidden="true">{children}</span></span>;
}

function Summary() {
  const { departments, dates, unitMode } = useReport();
  const before = average(departments, "before");
  const after = average(departments, "after");
  const change = Number((after - before).toFixed(1));
  // В процентах: рост — зелёный, падение — красный.
  // В штуках: снижение показателя — это улучшение (зелёный), рост — ухудшение (красный).
  const isGood = unitMode === "pieces" ? change < 0 : change > 0;
  const isBad = unitMode === "pieces" ? change > 0 : change < 0;
  const statusClass = isGood ? "is-up" : isBad ? "is-down" : "";

  return (
    <div
      className="summary"
      role="group"
      aria-label={`Общий показатель: ${formatDate(dates.before)} — ${formatValue(before, unitMode, 1)}, ${formatDate(dates.after)} — ${formatValue(after, unitMode, 1)}, ${signedChange(change, 1, unitMode)}`}
    >
      <span className="summary-symbol"><Activity size={21} strokeWidth={1.8} aria-hidden="true" /></span>
      <div className="summary-main">
        <p>Общий показатель</p>
        <div className="summary-values">
          <span className="summary-before">{formatValue(before, unitMode, 1)}</span>
          <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
          <strong className={statusClass}>{formatValue(after, unitMode, 1)}</strong>
        </div>
      </div>
      <span className={`summary-delta ${statusClass}`}>
        {change < 0 ? <ArrowDownRight size={14} /> : change > 0 ? <ArrowUpRight size={14} /> : <Minus size={14} />}
        {signedChange(change, 1, unitMode)}
      </span>
    </div>
  );
}

type RankPanelProps = {
  variant: "leader" | "risk";
  entries: Department[];
  onSelect: (item: Department) => void;
  characterId: CharacterId;
};

function RankPanel({ variant, entries, onSelect, characterId }: RankPanelProps) {
  const { dates, departments, signatures, unitMode, rankMode } = useReport();
  const places = rankPlaces(departments, unitMode, rankMode);
  const character = getCharacter(characterId);
  const isLeader = variant === "leader";
  return (
    <article className={`rank-panel rank-panel--${variant}`} aria-labelledby={`rank-title-${variant}`}>
      <div className="rank-plane">
        <div className="rank-frame" aria-hidden="true" />
        <div className="rank-content">
          <header className="rank-heading">
            {isLeader ? <Trophy aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
            <h2 id={`rank-title-${variant}`}>{isLeader ? "Лидеры" : "Отстающие"}</h2>
          </header>
          <ol className="rank-list">
            {entries.map((item, index) => {
              const change = difference(item);
              const isGood = unitMode === "pieces" ? change < 0 : change > 0;
              const isBad = unitMode === "pieces" ? change > 0 : change < 0;
              const status = isGood ? "is-up" : isBad ? "is-down" : "";
              const Icon = index === 0 && isLeader ? Crown : change < 0 ? ArrowDownRight : change > 0 ? ArrowUpRight : Minus;
              return (
                <li key={item.id}>
                  <button type="button" className="rank-row" onClick={() => onSelect(item)} aria-label={`Отдел ${item.id}, ${formatValue(item.after, unitMode)}. Подробнее`}>
                    <span className={`rank-row-icon ${index === 0 && isLeader ? "rank-row-icon--gold" : status}`}><Icon size={17} strokeWidth={2.1} aria-hidden="true" /></span>
                    <span className="rank-row-label">
                      <strong>
                        Отдел {item.id}
                        {rankMode === "dynamics" && (
                          <em className={`rank-row-delta ${status}`}>{signedChange(change, 2, unitMode)}</em>
                        )}
                      </strong>
                      <small className={signatureFor(signatures, places.get(item.id)) ? "rank-note" : ""}>
                        {signatureFor(signatures, places.get(item.id)) || `${formatDateCompact(dates.before)} · ${formatValue(item.before, unitMode)}`}
                      </small>
                    </span>
                    <span className="rank-value">{formatValue(item.after, unitMode)}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="rank-art" aria-hidden="true">
        {isLeader ? (
          <>
            <img className="rank-star rank-star--top" src={starImage} alt="" />
            <img className="rank-star rank-star--low" src={starImage} alt="" />
            <span className="rank-star-spark rank-star-spark--one" />
            <span className="rank-star-spark rank-star-spark--two" />
          </>
        ) : (
          <>
            <ArrowDown className="rank-arrow rank-arrow--top" strokeWidth={1.25} />
            <ArrowDown className="rank-arrow rank-arrow--low" strokeWidth={1.45} />
          </>
        )}
        <img
          className="rank-person"
          src={character[isLeader ? "leader" : "laggard"]}
          alt=""
          width={character.width}
          height={character.height}
          fetchPriority="high"
        />
        <img className="rank-emblem" src={isLeader ? trophyImage : warningImage} alt="" />
      </div>
    </article>
  );
}

export default function App() {
  const { departments, unitMode, rankMode, reportTitle } = useReport();
  const stage = useRef<HTMLDivElement>(null);
  const rankGrid = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState<Department | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [stylesOpen, setStylesOpen] = useState(false);
  const [themeId, setThemeId] = useState<ThemeId>(loadTheme);
  const [backdropId, setBackdropId] = useState<BackdropId>(loadBackdrop);
  const [fillingId, setFillingId] = useState<FillingId>(loadFilling);
  const [characterId, setCharacterId] = useState<CharacterId>(loadCharacter);
  const [neon, setNeon] = useState<NeonSettings>(loadNeon);
  /** Закреплённый выбор: закрытие окна без «Сохранить» возвращает предпросмотр. */
  const savedStyles = useRef({ theme: themeId, backdrop: backdropId, filling: fillingId, character: characterId, neon });
  const [pinned, setPinned] = useState<number | null>(null);

  /**
   * Обе строки названия подгоняются под ширину панелей «Лидеры / Отстающие»:
   * строка 1 — целиком, строка 2 — вместе с общим показателем справа.
   */
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    let frame = 0;
    const fit = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => fitReportTitle(root));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    if (rankGrid.current) observer.observe(rankGrid.current);
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [reportTitle.line1, reportTitle.line2, departments, unitMode, rankMode]);

  /** Цвет, фон, наполнение и неон применяются сразу как предпросмотр; сохраняются только по кнопке. */
  function closeStyles() {
    setThemeId(savedStyles.current.theme);
    setBackdropId(savedStyles.current.backdrop);
    setFillingId(savedStyles.current.filling);
    setCharacterId(savedStyles.current.character);
    setNeon(savedStyles.current.neon);
    setStylesOpen(false);
  }

  function commitStyles() {
    savedStyles.current = { theme: themeId, backdrop: backdropId, filling: fillingId, character: characterId, neon };
    saveTheme(themeId);
    saveBackdrop(backdropId);
    saveFilling(fillingId);
    saveCharacter(characterId);
    saveNeon(neon);
    setStylesOpen(false);
  }

  function resetStyles() {
    setThemeId(DEFAULT_THEME);
    setBackdropId(DEFAULT_BACKDROP);
    setFillingId(DEFAULT_FILLING);
    setCharacterId(DEFAULT_CHARACTER);
    setNeon(DEFAULT_NEON);
  }

  /** Настройки неона уезжают в переменные сцены: их читают стили линий графика и рамок панелей. */
  const neonVars = {
    "--neon-line-before-b": `${neon.lineBeforeB}%`,
    "--neon-line-before-w": `${neon.lineBeforeW}px`,
    "--neon-line-after-b": `${neon.lineAfterB}%`,
    "--neon-line-after-w": `${neon.lineAfterW}px`,
    "--neon-frame-leader-b": `${neon.frameLeaderB}%`,
    "--neon-frame-leader-w": `${neon.frameLeaderW}px`,
    "--neon-frame-risk-b": `${neon.frameRiskB}%`,
    "--neon-frame-risk-w": `${neon.frameRiskW}px`,
  } as CSSProperties;

  const leaders = getLeaders(departments, unitMode, rankMode);
  const laggards = getLaggards(departments, unitMode, rankMode);

  function showOnChart(id: number) {
    setSelected(null);
    setPinned(id);
    if (window.location.hash !== "#dynamics") window.history.pushState(null, "", "#dynamics");
    window.requestAnimationFrame(() => {
      document.getElementById(`department-point-${id}`)?.focus({ preventScroll: true });
      document.getElementById("dynamics")?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <>
      <a href="#main-content" className="skip-link">К содержанию</a>
      <header className="topbar">
        <div className="layout topbar-inner">
          <a href="#overview" className="brand" aria-label={`${reportTitle.line1}, ${reportTitle.line2} — наверх`}>
            <img className="brand-logo" src={logoUrl} alt="" aria-hidden="true" width={727} height={188} />
          </a>
          <div className="header-actions">
            <button className="header-action header-action--primary" type="button" onClick={() => setDownloadOpen(true)}>
              <Download size={17} strokeWidth={1.8} aria-hidden="true" /> <span>Скачать</span>
            </button>
            <button className="header-action" type="button" onClick={() => setSettingsOpen(true)}>
              <Settings size={17} strokeWidth={1.8} aria-hidden="true" /> <span>Настройки</span>
            </button>
            <button className="header-action" type="button" onClick={() => setStylesOpen(true)}>
              <Palette size={17} strokeWidth={1.8} aria-hidden="true" /> <span>Стили</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <div id="overview" className={`dashboard-stage ${getBackdropClass(backdropId)}`} ref={stage} style={{ ...(getTheme(themeId).vars as CSSProperties), ...neonVars }}>
          <Filling id={fillingId} />
          <div className="layout stage-layout">
            <header className="report-heading">
              <div className="report-block">
                <div className="report-main">
                  <h1><IceType>{reportTitle.line1}</IceType></h1>
                </div>
                <div className="report-line">
                  <p className="report-title"><IceType>{reportTitle.line2}</IceType></p>
                  <Summary />
                </div>
              </div>
            </header>

            <section className="rank-grid" aria-label="Рейтинг отделов" ref={rankGrid}>
              <RankPanel variant="leader" entries={leaders} onSelect={setSelected} characterId={characterId} />
              <RankPanel variant="risk" entries={laggards} onSelect={setSelected} characterId={characterId} />
            </section>

            <AvailabilityChart pinned={pinned} onPin={setPinned} />
          </div>
        </div>
      </main>

      <ReportDialog item={selected} onClose={() => setSelected(null)} onShowChart={showOnChart} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <StyleDialog
        open={stylesOpen}
        themeId={themeId}
        backdropId={backdropId}
        fillingId={fillingId}
        characterId={characterId}
        neon={neon}
        onClose={closeStyles}
        onPreview={setThemeId}
        onPreviewBackdrop={setBackdropId}
        onPreviewFilling={setFillingId}
        onPreviewCharacter={setCharacterId}
        onPreviewNeon={(key, value) => setNeon((previous) => ({ ...previous, [key]: value }))}
        onReset={resetStyles}
        onCommit={commitStyles}
      />
      <DownloadDialog open={downloadOpen} onClose={() => setDownloadOpen(false)} getSource={() => stage.current} />
    </>
  );
}
