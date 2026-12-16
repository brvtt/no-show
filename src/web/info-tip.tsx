import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { InfoIcon } from "./icons.tsx";

const PANEL_WIDTH = 280;

export function InfoTip(props: { label: string; children: ReactNode; align?: "start" | "end" }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLSpanElement>(null);
  const panelId = useId().replace(/:/g, "");

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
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

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const left =
      props.align === "end"
        ? Math.max(8, rect.right - PANEL_WIDTH)
        : Math.max(8, Math.min(rect.left, window.innerWidth - PANEL_WIDTH - 8));
    setPosition({ top: rect.bottom + 6, left });
    setOpen(true);
  }

  return (
    <span className="tip" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="tip-button"
        aria-label={props.label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <InfoIcon />
      </button>
      {open
        ? createPortal(
            <span
              ref={panelRef}
              className="tip-panel"
              id={panelId}
              role="note"
              style={{ top: position.top, left: position.left }}
            >
              {props.children}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
