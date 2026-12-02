import { ArrowDownRight, ArrowUpRight, Minus, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { difference, formatDate, formatValue, rankPlaces, signatureFor, signedChange } from "./dashboard-data";
import type { Department } from "./dashboard-data";
import { useReport } from "./report-context";

type Props = {
  item: Department | null;
  onClose: () => void;
  onShowChart: (id: number) => void;
};

export default function ReportDialog({ item, onClose, onShowChart }: Props) {
  const { dates, departments, signatures, unitMode, rankMode } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    if (!item && dialog.open) dialog.close();
    if (item) closeButton.current?.focus();
  }, [item]);

  const delta = item ? difference(item) : 0;
  const isGood = unitMode === "pieces" ? delta < 0 : delta > 0;
  const isBad = unitMode === "pieces" ? delta > 0 : delta < 0;
  const deltaClass = isGood ? "is-up" : isBad ? "is-down" : "";

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--brand report-dialog--compact"
      aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      {item && (
        <div className="dialog-inner">
          <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}><X size={21} /></button>
          <p className="dialog-kicker">Карточка отдела</p>
          <h2 id="dialog-title">Отдел {item.id}</h2>
          <p className="dialog-description">{signatureFor(signatures, rankPlaces(departments, unitMode, rankMode).get(item.id)) || "Показатели отдела на две выбранные даты."}</p>

          <div className="department-metrics">
            <div><span>{formatDate(dates.before)}</span><strong>{formatValue(item.before, unitMode)}</strong><i style={{ width: `${Math.min(100, item.before)}%` }} /></div>
            <div><span>{formatDate(dates.after)}</span><strong>{formatValue(item.after, unitMode)}</strong><i style={{ width: `${Math.min(100, item.after)}%` }} /></div>
          </div>

          <div className="department-delta">
            <span>Динамика за период</span>
            <strong className={deltaClass}>
              {delta < 0 ? <ArrowDownRight size={16} /> : delta > 0 ? <ArrowUpRight size={16} /> : <Minus size={16} />}
              {signedChange(delta, 2, unitMode)}
            </strong>
          </div>

          <div className="dialog-actions">
            <button type="button" className="dialog-primary" onClick={() => onShowChart(item.id)}>Показать на графике</button>
            <button type="button" className="dialog-secondary" onClick={onClose}>Закрыть</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
