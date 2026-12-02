import { ChevronDown, RotateCcw, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_CRITICAL_THRESHOLD,
  DEFAULT_DATES,
  DEFAULT_REPORT_TITLE,
  DEFAULT_SIGNATURES,
  defaultDepartments,
  formatDate,
  formatValue,
  placeLabel,
  rankPlaces,
  signedChange,
  signatureGroups,
} from "./dashboard-data";
import type { RankMode, RankPlace, RankSignatures, ReportTitle, UnitMode } from "./dashboard-data";
import { normalizeSignatures, normalizeTitle, useReport } from "./report-context";

type Props = {
  open: boolean;
  onClose: () => void;
};

type RowDraft = {
  id: number;
  before: string;
  after: string;
};

function cloneSignatures(signatures: RankSignatures): RankSignatures {
  return { leader: [...signatures.leader], laggard: [...signatures.laggard] };
}

function SignatureField({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const place = () => {
    if (!root.current) return;
    const dialogInner = (root.current.closest(".dialog-inner") || root.current.closest(".report-dialog")) as HTMLElement | null;
    if (!dialogInner) return;
    setPortalTarget(dialogInner);

    const dialogRect = dialogInner.getBoundingClientRect();
    const fieldRect = root.current.getBoundingClientRect();

    const menuWidth = Math.min(270, dialogRect.width - 24);
    let left = fieldRect.right - dialogRect.left - menuWidth;
    if (left + menuWidth > dialogRect.width - 12) {
      left = dialogRect.width - 12 - menuWidth;
    }
    if (left < 12) {
      left = 12;
    }

    const spaceBelow = dialogRect.bottom - fieldRect.bottom;
    const spaceAbove = fieldRect.top - dialogRect.top;
    const upward = spaceBelow < 210 && spaceAbove > spaceBelow;

    const maxHeight = Math.max(140, Math.min(330, (upward ? spaceAbove : spaceBelow) - 14));
    const top = upward
      ? fieldRect.top - dialogRect.top - maxHeight - 4
      : fieldRect.bottom - dialogRect.top + 4;

    setMenuStyle({
      position: "absolute",
      left,
      top,
      width: menuWidth,
      maxHeight,
      zIndex: 150,
    });
  };

  useEffect(() => {
    if (!open) return;
    place();

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (root.current && !root.current.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside, true);
    document.addEventListener("touchstart", handleOutside, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", place);

    const scrollContainer = root.current?.closest(".settings-scroll");
    if (scrollContainer) {
      scrollContainer.addEventListener("scroll", place, { passive: true });
    }

    return () => {
      document.removeEventListener("mousedown", handleOutside, true);
      document.removeEventListener("touchstart", handleOutside, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", place);
      if (scrollContainer) {
        scrollContainer.removeEventListener("scroll", place);
      }
    };
  }, [open]);

  return (
    <div className="signature-field" ref={root}>
      <input
        type="text"
        value={value}
        maxLength={48}
        placeholder="Своя подпись"
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        aria-label={`${label}: выбрать из списка`}
        aria-expanded={open}
        onClick={() => {
          if (!open) place();
          setOpen((current) => !current);
        }}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && portalTarget && createPortal(
        <div
          ref={menuRef}
          className="signature-menu"
          style={menuStyle}
          role="listbox"
          aria-label={label}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {signatureGroups.map((group) => (
            <div key={group.title} role="group" aria-label={group.title}>
              <p>{group.title}</p>
              {group.phrases.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  role="option"
                  aria-selected={value === phrase}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(phrase);
                    setOpen(false);
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange(phrase);
                    setOpen(false);
                  }}
                >
                  {phrase}
                </button>
              ))}
            </div>
          ))}
        </div>,
        portalTarget,
      )}
    </div>
  );
}

const round2 = (number: number) => Number(number.toFixed(2));
const parseValue = (text: string) => Number(text.trim().replace(",", "."));
const isValidValue = (number: number, unitMode: UnitMode) =>
  Number.isFinite(number) && number >= 0 && (unitMode === "pieces" || number <= 100);

/** Цвет изменения: в процентах плюс — зелёный и минус — красный; в штуках минус — зелёный и плюс — красный. */
function deltaTone(delta: number | null, unitMode: UnitMode) {
  if (delta === null || round2(delta) === 0) return "";
  if (unitMode === "pieces") {
    return delta < 0 ? "is-up" : "is-down";
  }
  return delta > 0 ? "is-up" : "is-down";
}

export default function SettingsDialog({ open, onClose }: Props) {
  const { departments, dates, criticalThreshold, signatures, unitMode, rankMode, reportTitle, saveReport } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [dateBefore, setDateBefore] = useState(dates.before);
  const [dateAfter, setDateAfter] = useState(dates.after);
  const [rows, setRows] = useState<RowDraft[]>(() =>
    departments.map((item) => ({ id: item.id, before: String(item.before), after: String(item.after) }))
  );
  const [draftSignatures, setDraftSignatures] = useState<RankSignatures>(DEFAULT_SIGNATURES);
  const [criticalInput, setCriticalInput] = useState<string>(String(criticalThreshold));
  const [draftUnitMode, setDraftUnitMode] = useState<UnitMode>(unitMode);
  const [draftRankMode, setDraftRankMode] = useState<RankMode>(rankMode);
  const [draftTitle, setDraftTitle] = useState<ReportTitle>(reportTitle);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (open) {
      closeButton.current?.focus();
      setDateBefore(dates.before);
      setDateAfter(dates.after);
      setRows(departments.map((item) => ({ id: item.id, before: String(item.before), after: String(item.after) })));
      setCriticalInput(String(criticalThreshold));
      setDraftSignatures(cloneSignatures(signatures));
      setDraftUnitMode(unitMode);
      setDraftRankMode(rankMode);
      setDraftTitle(reportTitle);
      setError(null);
    }
  }, [open, dates, departments, criticalThreshold, signatures, unitMode, rankMode, reportTitle]);

  function updateRow(id: number, key: "before" | "after", value: string) {
    setRows((current) => current.map((item) => item.id === id ? { ...item, [key]: value } : item));
    setError(null);
  }

  const parsed = rows.map((row) => ({
    id: row.id,
    before: parseValue(row.before),
    after: parseValue(row.after),
  }));

  const valid = parsed.every((item) => isValidValue(item.before, draftUnitMode) && isValidValue(item.after, draftUnitMode));
  const totalBefore = valid && parsed.length ? parsed.reduce((sum, item) => sum + item.before, 0) / parsed.length : 0;
  const totalAfter = valid && parsed.length ? parsed.reduce((sum, item) => sum + item.after, 0) / parsed.length : 0;
  const totalDelta = round2(totalAfter - totalBefore);

  function resetDraft() {
    setDateBefore(DEFAULT_DATES.before);
    setDateAfter(DEFAULT_DATES.after);
    setRows(defaultDepartments.map((item) => ({ id: item.id, before: String(item.before), after: String(item.after) })));
    setDraftSignatures(cloneSignatures(DEFAULT_SIGNATURES));
    setCriticalInput(String(DEFAULT_CRITICAL_THRESHOLD));
    setDraftUnitMode("percent");
    setDraftRankMode("standard");
    setDraftTitle(DEFAULT_REPORT_TITLE);
    setError(null);
  }

  function save() {
    if (!dateBefore || !dateAfter) {
      setError("Укажите обе даты сравнения.");
      return;
    }
    if (dateBefore > dateAfter) {
      setError("Первая дата не может быть позже второй.");
      return;
    }
    const maxMsg = draftUnitMode === "pieces" ? "от 0" : "от 0 до 100";
    if (!valid) {
      setError(`Проверьте значения отделов: числа должны быть ${maxMsg}.`);
      return;
    }
    const nextCriticalThreshold = parseValue(criticalInput);
    if (!Number.isFinite(nextCriticalThreshold) || nextCriticalThreshold < 0 || (draftUnitMode === "percent" && nextCriticalThreshold > 100)) {
      setError(`Критический показатель должен быть ${draftUnitMode === "pieces" ? "неотрицательным числом" : "числом от 0 до 100"}.`);
      return;
    }

    saveReport(
      parsed.map((item) => ({ id: item.id, before: round2(item.before), after: round2(item.after) })),
      { before: dateBefore, after: dateAfter },
      round2(nextCriticalThreshold),
      normalizeSignatures(draftSignatures),
      draftUnitMode,
      draftRankMode,
      normalizeTitle(draftTitle),
    );
    onClose();
  }

  const placesMap = valid ? rankPlaces(parsed, draftUnitMode, draftRankMode) : new Map<number, RankPlace>();

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--brand report-dialog--settings"
      aria-labelledby="settings-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}>
          <X size={21} />
        </button>

        <p className="dialog-kicker">Редактирование отчёта</p>
        <h2 id="settings-title">Настройки</h2>
        <p className="dialog-description">
          Измените название, даты, значения отделов и единицу измерения. После сохранения обновятся заголовок, лидеры, отстающие, общий показатель и график.
        </p>

        {/* Блок «Название»: две строки над таблицей */}
        <div className="settings-title-block">
          <label className="field">
            <span>Название · строка 1</span>
            <input
              type="text"
              maxLength={40}
              value={draftTitle.line1}
              placeholder={DEFAULT_REPORT_TITLE.line1}
              onChange={(event) => setDraftTitle((prev) => ({ ...prev, line1: event.target.value }))}
            />
          </label>
          <label className="field">
            <span>Название · строка 2</span>
            <input
              type="text"
              maxLength={40}
              value={draftTitle.line2}
              placeholder={DEFAULT_REPORT_TITLE.line2}
              onChange={(event) => setDraftTitle((prev) => ({ ...prev, line2: event.target.value }))}
            />
          </label>
        </div>

        <div className="settings-dates">
          <label className="field">
            <span>Прошлый срез</span>
            <input type="date" value={dateBefore} onChange={(event) => setDateBefore(event.target.value)} />
          </label>
          <label className="field">
            <span>Текущий срез</span>
            <input type="date" value={dateAfter} onChange={(event) => setDateAfter(event.target.value)} />
          </label>
        </div>

        <div className="settings-table">
          <div className="settings-scroll">
            <div className="settings-head">
              <span>Отдел</span>
              <span>{dateBefore ? formatDate(dateBefore) : "Первая дата"}</span>
              <span>{dateAfter ? formatDate(dateAfter) : "Вторая дата"}</span>
              <span className="settings-delta-head">Изменение</span>
              <span>Место в топе</span>
              <span>Подпись</span>
            </div>
            {rows.map((row) => {
              const before = parseValue(row.before);
              const after = parseValue(row.after);
              const delta = isValidValue(before, draftUnitMode) && isValidValue(after, draftUnitMode) ? after - before : null;
              const place = placesMap.get(row.id);
              return (
                <div className="settings-row" key={row.id}>
                  <span className="settings-row-name">Отдел {row.id}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={draftUnitMode === "pieces" ? undefined : 100}
                    step={draftUnitMode === "pieces" ? 1 : 0.01}
                    value={row.before}
                    aria-label={`Отдел ${row.id}, ${dateBefore ? formatDate(dateBefore) : "первая дата"}`}
                    onChange={(event) => updateRow(row.id, "before", event.target.value)}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={draftUnitMode === "pieces" ? undefined : 100}
                    step={draftUnitMode === "pieces" ? 1 : 0.01}
                    value={row.after}
                    aria-label={`Отдел ${row.id}, ${dateAfter ? formatDate(dateAfter) : "вторая дата"}`}
                    onChange={(event) => updateRow(row.id, "after", event.target.value)}
                  />
                  <span className={`settings-delta ${deltaTone(delta, draftUnitMode)}`}>
                    {delta === null ? "—" : signedChange(delta, 2, draftUnitMode)}
                  </span>
                  <span className={`rank-place${place ? ` rank-place--${place.kind}` : ""}`}>{place ? placeLabel(place) : "—"}</span>
                  {place ? (
                    <SignatureField
                      value={draftSignatures[place.kind][place.place - 1]}
                      label={`Подпись, ${placeLabel(place)}`}
                      onChange={(value) => setDraftSignatures((current) => {
                        const next = cloneSignatures(current);
                        next[place.kind][place.place - 1] = value;
                        return next;
                      })}
                    />
                  ) : <span className="signature-empty">—</span>}
                </div>
              );
            })}
          </div>
        </div>

        <div className="settings-total">
          <span>Общий показатель</span>
          <strong>{valid ? `${formatValue(totalBefore, draftUnitMode, 1)} → ${formatValue(totalAfter, draftUnitMode, 1)}` : "—"}</strong>
          <span className={`settings-delta ${valid ? deltaTone(totalDelta, draftUnitMode) : ""}`}>
            {valid ? signedChange(totalDelta, 1, draftUnitMode) : ""}
          </span>
        </div>

        <div className="settings-critical">
          <div>
            <label htmlFor="critical-threshold">Критический показатель</label>
            <p id="critical-help">Порог изменения для цветных маркеров на графике</p>
          </div>
          <div className="settings-critical-value">
            <input
              id="critical-threshold"
              type="number"
              inputMode="decimal"
              min="0"
              max={draftUnitMode === "pieces" ? undefined : 100}
              step={draftUnitMode === "pieces" ? 1 : 0.01}
              value={criticalInput}
              onChange={(event) => setCriticalInput(event.target.value)}
              aria-describedby="critical-help"
            />
            <span>{draftUnitMode === "pieces" ? "шт." : "%"}</span>
          </div>
        </div>

        {/* Блок «Фильтрация Лидеров и Отстающих» */}
        <div className="settings-unit-mode">
          <div>
            <span className="settings-unit-title">Фильтрация Лидеров и Отстающих</span>
            <p className="settings-unit-help">
              «Динамика» отбирает отделы по улучшению и ухудшению между срезами, «Стандартный» — по текущему показателю.
            </p>
          </div>
          <div className="settings-unit-buttons" role="radiogroup" aria-label="Фильтрация Лидеров и Отстающих">
            <button
              type="button"
              className={`settings-unit-btn ${draftRankMode === "dynamics" ? "is-active" : ""}`}
              role="radio"
              aria-checked={draftRankMode === "dynamics"}
              onClick={() => setDraftRankMode("dynamics")}
            >
              Динамика
            </button>
            <button
              type="button"
              className={`settings-unit-btn ${draftRankMode === "standard" ? "is-active" : ""}`}
              role="radio"
              aria-checked={draftRankMode === "standard"}
              onClick={() => setDraftRankMode("standard")}
            >
              Стандартный
            </button>
          </div>
        </div>

        {/* Блок «Отображение % или шт.» */}
        <div className="settings-unit-mode">
          <div>
            <span className="settings-unit-title">Отображение % или шт.</span>
            <p className="settings-unit-help">
              В процентах лидеры — с максимальным значением. В штуках лидеры — с минимальным (от меньшего к большему).
            </p>
          </div>
          <div className="settings-unit-buttons" role="radiogroup" aria-label="Единица измерения">
            <button
              type="button"
              className={`settings-unit-btn ${draftUnitMode === "percent" ? "is-active" : ""}`}
              role="radio"
              aria-checked={draftUnitMode === "percent"}
              onClick={() => setDraftUnitMode("percent")}
            >
              Проценты
            </button>
            <button
              type="button"
              className={`settings-unit-btn ${draftUnitMode === "pieces" ? "is-active" : ""}`}
              role="radio"
              aria-checked={draftUnitMode === "pieces"}
              onClick={() => setDraftUnitMode("pieces")}
            >
              Штуки
            </button>
          </div>
        </div>

        {error && <p className="settings-error" role="alert">{error}</p>}

        <div className="dialog-actions dialog-actions--split">
          <button type="button" className="dialog-primary" onClick={save}><Save size={16} /> Сохранить</button>
          <button type="button" className="dialog-secondary" onClick={resetDraft}><RotateCcw size={15} /> Сбросить</button>
        </div>
      </div>
    </dialog>
  );
}
