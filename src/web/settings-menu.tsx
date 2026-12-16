import { useEffect, useId, useRef, useState } from "react";
import { type Theme } from "./theme.ts";

export function SettingsMenu(props: { theme: Theme; onTheme: (theme: Theme) => void; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="settings" ref={rootRef}>
      <button
        type="button"
        className="secondary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        Ajustes
      </button>
      {open ? (
        <div className="settings-panel" id={panelId} role="dialog" aria-label="Ajustes">
          <p className="kicker">Apariencia</p>
          <div className="segment" role="group" aria-label="Apariencia">
            <button type="button" aria-pressed={props.theme === "light"} onClick={() => props.onTheme("light")}>
              Claro
            </button>
            <button type="button" aria-pressed={props.theme === "dark"} onClick={() => props.onTheme("dark")}>
              Oscuro
            </button>
          </div>
          <p className="kicker">Demo</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setOpen(false);
              props.onReset();
            }}
          >
            Reiniciar demo
          </button>
          <p className="fine">Vuelve al paquete y al reloj del 16 de diciembre a las 12:00.</p>
        </div>
      ) : null}
    </div>
  );
}
