import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function Dialog(props: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        props.onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [props.onClose]);

  return createPortal(
    <div className="dialog-backdrop" role="presentation" onClick={props.onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="dialog-title">{props.title}</h2>
        <div className="dialog-body">{props.children}</div>
        <div className="dialog-actions">
          {props.onConfirm ? (
            <button type="button" className="secondary" ref={cancelRef} onClick={props.onClose}>
              {props.cancelLabel ?? "Volver"}
            </button>
          ) : null}
          <button
            type="button"
            className={props.tone === "danger" ? "danger" : "primary"}
            ref={props.onConfirm ? undefined : cancelRef}
            onClick={props.onConfirm ?? props.onClose}
          >
            {props.confirmLabel ?? "Entendido"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
