import { Check, RotateCcw, Save, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { backdrops } from "./backdrops";
import type { BackdropId } from "./backdrops";
import Filling from "./Filling";
import { characters } from "./characters";
import type { CharacterId } from "./characters";
import { fillings } from "./fillings";
import type { FillingId } from "./fillings";
import { neonGroups } from "./neon";
import type { NeonSettings } from "./neon";
import { getTheme, themes } from "./themes";
import type { ThemeId } from "./themes";
import { cn } from "./utils/cn";

type Props = {
  open: boolean;
  themeId: ThemeId;
  backdropId: BackdropId;
  fillingId: FillingId;
  characterId: CharacterId;
  neon: NeonSettings;
  onClose: () => void;
  onPreview: (id: ThemeId) => void;
  onPreviewBackdrop: (id: BackdropId) => void;
  onPreviewFilling: (id: FillingId) => void;
  onPreviewCharacter: (id: CharacterId) => void;
  onPreviewNeon: (key: keyof NeonSettings, value: number) => void;
  onReset: () => void;
  onCommit: () => void;
};

export default function StyleDialog({
  open, themeId, backdropId, fillingId, characterId, neon, onClose, onPreview, onPreviewBackdrop, onPreviewFilling, onPreviewCharacter, onPreviewNeon, onReset, onCommit,
}: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  /** Образцы раскрашиваются цветами выбранного стиля — предпросмотр совпадает со сценой. */
  const themeVars = getTheme(themeId).vars as CSSProperties;

  useEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (open) closeButton.current?.focus();
  }, [open]);

  return (
    <dialog
      ref={modal}
      className="report-dialog report-dialog--brand report-dialog--styles"
      aria-labelledby="styles-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="dialog-inner">
        <button ref={closeButton} type="button" className="dialog-close" aria-label="Закрыть" onClick={onClose}>
          <X size={21} />
        </button>

        <p className="dialog-kicker">Оформление сайта</p>
        <h2 id="styles-title">Цвет</h2>

        <div className="style-grid" role="group" aria-label="Стили оформления">
          {themes.map((theme) => (
            <button
              key={theme.id}
              type="button"
              className="style-card"
              aria-pressed={theme.id === themeId}
              aria-label={theme.name}
              onClick={() => onPreview(theme.id)}
            >
              <span
                className="style-swatch"
                style={{ background: `linear-gradient(125deg, ${theme.preview[0]}, ${theme.preview[1]} 52%, ${theme.preview[2]})` }}
                aria-hidden="true"
              >
                {theme.id === themeId && <Check size={16} strokeWidth={2.6} />}
              </span>
            </button>
          ))}
        </div>

        <h2 className="styles-heading" id="backdrop-label">Фон</h2>

        <div className="style-grid" role="group" aria-labelledby="backdrop-label">
          {backdrops.map((backdrop) => (
            <button
              key={backdrop.id}
              type="button"
              className="style-card style-card--backdrop"
              aria-pressed={backdrop.id === backdropId}
              aria-label={backdrop.name}
              onClick={() => onPreviewBackdrop(backdrop.id)}
            >
              <span className={cn("style-swatch", `bg--${backdrop.id}`)} style={themeVars} aria-hidden="true">
                {backdrop.id === backdropId && <Check size={16} strokeWidth={2.6} />}
              </span>
            </button>
          ))}
        </div>

        <h2 className="styles-heading" id="filling-label">Наполнение</h2>

        <div className="style-grid" role="group" aria-labelledby="filling-label">
          {fillings.map((filling) => (
            <button
              key={filling.id}
              type="button"
              className="style-card style-card--backdrop"
              aria-pressed={filling.id === fillingId}
              aria-label={filling.name}
              onClick={() => onPreviewFilling(filling.id)}
            >
              <span className="style-swatch filling-sample" style={themeVars} aria-hidden="true">
                <span className="fill-sample-stage">
                  <Filling id={filling.id} />
                </span>
                {filling.id === fillingId && <Check size={16} strokeWidth={2.6} />}
              </span>
            </button>
          ))}
        </div>

        <h2 className="styles-heading" id="characters-label">Персонажи</h2>

        <div className="style-grid character-grid" role="group" aria-labelledby="characters-label">
          {characters.map((character) => (
            <button
              key={character.id}
              type="button"
              className="style-card character-card"
              aria-pressed={character.id === characterId}
              aria-label={`Персонажи: ${character.name}`}
              onClick={() => onPreviewCharacter(character.id)}
            >
              <span className="character-swatch" aria-hidden="true">
                <img src={character.leader} alt="" />
              </span>
              <span className="character-name">
                {character.id === characterId && <Check size={15} strokeWidth={2.6} />}
                {character.name}
              </span>
            </button>
          ))}
        </div>

        <h2 className="styles-heading" id="neon-label">Неон</h2>

        <div className="neon-grid" role="group" aria-labelledby="neon-label">
          {neonGroups.map((group) => (
            <div key={group.title} className="neon-group">
              <span className="neon-group-title">{group.title}</span>
              {group.controls.map((control) => (
                <label key={control.key} className="neon-field">
                  <span>{control.label}</span>
                  <span className="neon-field-row">
                    <input
                      type="range"
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      value={neon[control.key]}
                      aria-label={`${group.title}: ${control.label.toLowerCase()}`}
                      onChange={(event) => onPreviewNeon(control.key, Number(event.target.value))}
                    />
                    <output>{neon[control.key]} {control.unit}</output>
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>

        <div className="dialog-actions dialog-actions--split">
          <button type="button" className="dialog-primary" onClick={onCommit}><Save size={16} /> Сохранить</button>
          <button type="button" className="dialog-secondary" onClick={onReset}>
            <RotateCcw size={15} /> Сбросить
          </button>
        </div>
      </div>
    </dialog>
  );
}
