import { Copy, Download, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  UnsupportedClipboardError,
  UnsupportedFormatError,
  copyCanvasToClipboard,
  encodeCanvas,
  imageFormats,
  renderReport,
  saveBlob,
} from "./export-image";
import type { ImageFormat } from "./export-image";
import { useReport } from "./report-context";

type Props = {
  open: boolean;
  onClose: () => void;
  getSource: () => HTMLElement | null;
};

type ActionKey = "copy" | ImageFormat;
type Status = { tone: "idle" | "done" | "error"; text: string };

const idle: Status = { tone: "idle", text: "" };
const formatOrder: ImageFormat[] = ["png", "webp", "jpg"];

export default function DownloadDialog({ open, onClose, getSource }: Props) {
  const { dates } = useReport();
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const rendered = useRef<HTMLCanvasElement | null>(null);
  const session = useRef(0);
  const [busy, setBusy] = useState<ActionKey | null>(null);
  const [status, setStatus] = useState<Status>(idle);

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    // Новый сеанс: готовая картинка и незавершённая подготовка прошлого открытия больше не нужны.
    session.current += 1;
    rendered.current = null;
    setBusy(null);
    setStatus(idle);
    if (open && !dialog.open) dialog.showModal();
    if (open) closeButton.current?.focus();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function ensureCanvas(source: HTMLElement, current: number): Promise<HTMLCanvasElement> {
    if (rendered.current) return rendered.current;
    const canvas = await renderReport(source);
    if (session.current === current) rendered.current = canvas;
    return canvas;
  }

  async function copyImage() {
    const source = getSource();
    if (busy || !source) return;
    const current = session.current;
    setBusy("copy");
    setStatus(idle);
    try {
      const canvas = await copyCanvasToClipboard(() => ensureCanvas(source, current));
      if (session.current !== current) return;
      setStatus({
        tone: "done",
        text: `Изображение скопировано в буфер · ${canvas.width} × ${canvas.height} px`,
      });
    } catch (error) {
      if (session.current !== current) return;
      setStatus({
        tone: "error",
        text: error instanceof UnsupportedClipboardError
          ? "Буфер обмена недоступен в этом браузере. Скачайте PNG, WEBP или JPG."
          : "Не удалось скопировать изображение в буфер. Попробуйте ещё раз или скачайте файл.",
      });
    } finally {
      if (session.current === current) setBusy(null);
    }
  }

  async function download(format: ImageFormat) {
    const source = getSource();
    if (busy || !source) return;
    const current = session.current;
    setBusy(format);
    setStatus(idle);
    try {
      const canvas = await ensureCanvas(source, current);
      if (session.current !== current) return;
      const blob = await encodeCanvas(canvas, format);
      if (session.current !== current) return;
      saveBlob(blob, `dostupnost-tovara-top-100-profi-${dates.after}.${format}`, modal.current ?? undefined);
      setStatus({ tone: "done", text: `${imageFormats[format].label} готов, загрузка началась · ${canvas.width} × ${canvas.height} px` });
    } catch (error) {
      if (session.current !== current) return;
      setStatus({
        tone: "error",
        text: error instanceof UnsupportedFormatError
          ? `Этот браузер не умеет сохранять ${imageFormats[format].label}. Выберите другой формат.`
          : "Не удалось создать изображение. Попробуйте ещё раз.",
      });
    } finally {
      if (session.current === current) setBusy(null);
    }
  }

  const copyWorking = busy === "copy";

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--brand report-dialog--download"
      aria-labelledby="download-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}><X size={21} /></button>
        <p className="dialog-kicker">Экспорт отчёта</p>
        <h2 id="download-title">Скачать</h2>

        <div className="format-grid" role="group" aria-label="Действия с изображением">
          <button
            type="button"
            className="format-tile"
            aria-disabled={busy !== null}
            aria-busy={copyWorking}
            onClick={copyImage}
          >
            {copyWorking
              ? <LoaderCircle className="animate-spin motion-reduce:animate-none" size={22} strokeWidth={1.8} aria-hidden="true" />
              : <Copy size={22} strokeWidth={1.8} aria-hidden="true" />}
            <strong>Копировать</strong>
            <small>{copyWorking ? "Готовим…" : "В буфер"}</small>
          </button>

          {formatOrder.map((format) => {
            const { label, hint } = imageFormats[format];
            const working = busy === format;
            return (
              <button
                key={format}
                type="button"
                className="format-tile"
                aria-disabled={busy !== null}
                aria-busy={working}
                onClick={() => download(format)}
              >
                {working
                  ? <LoaderCircle className="animate-spin motion-reduce:animate-none" size={22} strokeWidth={1.8} aria-hidden="true" />
                  : <Download size={22} strokeWidth={1.8} aria-hidden="true" />}
                <strong>{label}</strong>
                <small>{working ? "Готовим…" : hint}</small>
              </button>
            );
          })}
        </div>

        <p className={`download-status download-status--${status.tone}`} role="status">{status.text}</p>
      </div>
    </dialog>
  );
}
